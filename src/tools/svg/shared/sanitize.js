// SVG sanitiser. Untrusted markup is parsed with DOMParser (which runs nothing), then rebuilt as a plain tree
// ({ t: tag, a: attributes, c: children }) from an allowlist of elements. Scripts, event handlers, javascript: and external
// references, foreignObject and anything unknown never make it into the tree. The result is shown through
// <img src="blob:..."> or React elements, never injected as raw markup.
// DOMParser is not available in Web Workers: call this on the main thread.

const SVG_NS = "http://www.w3.org/2000/svg";

const ELEMENTS = new Set(
  (
    "svg g defs symbol use switch title desc metadata path rect circle ellipse line polyline polygon text tspan textPath " +
    "image clipPath mask pattern marker linearGradient radialGradient stop filter style view a " +
    "feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap " +
    "feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode " +
    "feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence " +
    "animate animateTransform animateMotion set mpath"
  ).split(" "),
);

const SAFE_DATA = /^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i;
const DATA_ELEMENTS = new Set(["image", "feImage"]);
const ATTR_NAME = /^[a-zA-Z_][\w.-]*(?::[a-zA-Z_][\w.-]*)?$/;
const KEPT_PREFIXES = new Set(["xlink", "xml", "xmlns"]);
const XLINK_NS = "http://www.w3.org/1999/xlink";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const XMLNS_NS = "http://www.w3.org/2000/xmlns/";
const MAX_DEPTH = 200;
// Names a UI framework treats as its own props, never SVG attributes.
const RESERVED_PROPS = new Set(["children", "ref", "key", "is"]);

// The only attribute names with capitals that SVG has. Anything else with capitals is not SVG: it is dropped, so it can never
// reach a framework that gives such names a meaning of their own (dangerouslySetInnerHTML, xlinkHref, ...).
const CAMEL_ATTRS = new Set(
  (
    "viewBox preserveAspectRatio gradientUnits gradientTransform spreadMethod patternUnits patternContentUnits patternTransform " +
    "clipPathUnits maskUnits maskContentUnits markerUnits markerWidth markerHeight refX refY filterUnits primitiveUnits " +
    "stdDeviation baseFrequency numOctaves stitchTiles tableValues kernelMatrix kernelUnitLength targetX targetY edgeMode " +
    "preserveAlpha specularConstant specularExponent surfaceScale diffuseConstant limitingConeAngle pointsAtX pointsAtY pointsAtZ " +
    "xChannelSelector yChannelSelector attributeName attributeType repeatCount repeatDur keyTimes keySplines keyPoints calcMode " +
    "textLength lengthAdjust startOffset requiredFeatures requiredExtensions systemLanguage zoomAndPan pathLength baseProfile " +
    "contentScriptType contentStyleType externalResourcesRequired filterRes"
  ).split(" "),
);

export function emptyReport() {
  return { scripts: 0, handlers: 0, foreignObject: 0, external: 0, unknown: 0 };
}

/** True when the report says something was removed. */
export function wasStripped(report) {
  return Object.values(report).some((n) => n > 0);
}

function isHrefName(name) {
  return /^(?:xlink:)?href$/i.test(name);
}

function safeRef(value, allowData) {
  const v = value.trim();
  return v.startsWith("#") || (allowData && SAFE_DATA.test(v));
}

// ---------- CSS ----------

// Functions that take a URL or a string that is fetched, besides url(). They are made invalid, the declaration is lost.
const FETCHING_NAME = "(?<![\\w-])(?:-(?:webkit|moz)-)?(?:image-set|cross-fade|element|image|src|paint|attr)\\s*\\(";
const FETCHING_CALL = new RegExp(`${FETCHING_NAME}(?:[^()]|\\([^()]*\\))*\\)`, "gi");
const FETCHING_OPEN = new RegExp(FETCHING_NAME, "gi");
// url(...) in its three valid spellings, or a bare "url(" that is none of them.
const URL_TOKEN = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*?))\s*\)|url\(/gi;

function countBlocked(text, pattern, report, key) {
  return text.replace(pattern, () => {
    report[key] += 1;
    return "";
  });
}

function neutraliseUrls(css, report) {
  return css.replace(URL_TOKEN, (whole, dq, sq, bare) => {
    const ref = dq ?? sq ?? bare;
    if (ref !== undefined && safeRef(ref, true)) return whole;
    report.external += 1;
    return "none";
  });
}

/**
 * Cleans CSS text (a stylesheet or a style attribute). Comments are removed first and every declaration that uses a CSS
 * escape is dropped: escapes can spell url( or @import in a way no text match sees. Then @import, @font-face, external
 * url() and every other function that fetches something is removed.
 */
export function sanitizeCss(css, report) {
  let out = String(css).replace(/\/\*[\s\S]*?\*\//g, "");
  out = countBlocked(out, /[^;{}]*\\[^;{}]*;?/g, report, "unknown");
  out = countBlocked(out, /@import[^;]*;?|@namespace[^;]*;?|@font-face\s*\{[^}]*\}/gi, report, "external");
  out = neutraliseUrls(out, report);
  out = out.replace(FETCHING_CALL, () => {
    report.external += 1;
    return "none";
  });
  out = out.replace(FETCHING_OPEN, () => {
    report.external += 1;
    return "blocked(";
  });
  return out.replace(/expression\s*\(|javascript\s*:|-moz-binding|behavior\s*:/gi, () => {
    report.scripts += 1;
    return "blocked:";
  });
}

// ---------- attributes ----------

function attrNameOk(name, keepForeign) {
  if (!ATTR_NAME.test(name)) return false;
  const at = name.indexOf(":");
  if (at < 0) return !RESERVED_PROPS.has(name) && (!/[A-Z]/.test(name) || CAMEL_ATTRS.has(name));
  return KEPT_PREFIXES.has(name.slice(0, at)) || keepForeign;
}

function hrefAllowed(tag, value, report) {
  if (/^\s*javascript:/i.test(value)) {
    report.scripts += 1;
    return false;
  }
  if (tag === "a") return false;
  if (safeRef(value, DATA_ELEMENTS.has(tag))) return true;
  report.external += 1;
  return false;
}

function attrValue(name, value, report) {
  if (name === "style") return sanitizeCss(value, report);
  if (/javascript:/i.test(value)) {
    report.scripts += 1;
    return null;
  }
  if (value.includes("\\")) {
    report.unknown += 1;
    return null;
  }
  return /[(@]/.test(value) ? sanitizeCss(value, report) : value;
}

/** The one rule for an attribute: the cleaned value, or null when the attribute must go. `name` is the normalised qualified name. */
function keepAttr(tag, name, value, report, keepForeign) {
  if (/^on/i.test(name)) {
    report.handlers += 1;
    return null;
  }
  if (!attrNameOk(name, keepForeign) || name === "xml:base") return null;
  if (isHrefName(name) && !hrefAllowed(tag, value, report)) return null;
  return attrValue(name, value, report);
}

function animationTargetUnsafe(target, report) {
  if (isHrefName(target) || /^on/i.test(target)) {
    report.handlers += 1;
    return true;
  }
  return false;
}

/** The name an attribute really has: a prefix bound to the xlink or xml namespace counts as xlink: or xml:, whatever it is called. */
function qualifiedName(attr) {
  if (attr.namespaceURI === XLINK_NS) return `xlink:${attr.localName}`;
  if (attr.namespaceURI === XML_NS) return `xml:${attr.localName}`;
  return attr.name;
}

function foreignRef(attr) {
  const ns = attr.namespaceURI;
  return Boolean(ns) && ns !== XLINK_NS && ns !== XML_NS && ns !== XMLNS_NS && /^(?:href|src)$/i.test(attr.localName);
}

function buildAttrs(el, keepForeign, report) {
  const attrs = {};
  for (const attr of [...el.attributes]) {
    if (foreignRef(attr)) {
      report.external += 1;
      continue;
    }
    const name = qualifiedName(attr);
    const value = keepAttr(el.localName, name, attr.value, report, keepForeign);
    if (value !== null) attrs[name] = value;
  }
  return attrs;
}

// ---------- elements ----------

function isSvg(el) {
  return el.namespaceURI === SVG_NS;
}

function foreignDropped(el, keepForeign, report) {
  const keep = keepForeign && el.namespaceURI && !/xhtml|html/i.test(el.namespaceURI) && !/^(script|style|iframe|object|embed)$/i.test(el.localName);
  if (keep) return false;
  report.unknown += 1;
  return true;
}

function svgDropped(el, report) {
  const name = el.localName;
  if (name === "script") report.scripts += 1;
  else if (name === "foreignObject") report.foreignObject += 1;
  else if (!ELEMENTS.has(name)) report.unknown += 1;
  else return /^(animate|set|animateTransform)$/.test(name) && animationTargetUnsafe(el.getAttribute("attributeName") || "", report);
  return true;
}

function isDropped(el, keepForeign, report) {
  return isSvg(el) ? svgDropped(el, report) : foreignDropped(el, keepForeign, report);
}

function textOf(el) {
  return [...el.childNodes].map((n) => n.textContent).join("");
}

class TooDeep extends Error {}

function buildChildren(el, keepForeign, report, depth) {
  const keepText = /^(text|tspan|textPath|title|desc|style)$/.test(el.localName) || !isSvg(el);
  const out = [];
  for (const child of el.childNodes) {
    if (child.nodeType === 1) {
      const built = buildElement(child, keepForeign, report, depth + 1);
      if (built) out.push(built);
    } else if ((child.nodeType === 3 || child.nodeType === 4) && keepText) {
      const text = child.nodeValue;
      if (text.trim() || /^(text|tspan|textPath)$/.test(el.localName)) out.push(text);
    }
  }
  return out;
}

function buildElement(el, keepForeign, report, depth) {
  if (depth > MAX_DEPTH) throw new TooDeep();
  if (isDropped(el, keepForeign, report)) return null;
  const tag = isSvg(el) ? el.localName : el.tagName;
  const node = { t: tag, a: buildAttrs(el, keepForeign, report), c: [] };
  if (tag === "style") {
    const css = sanitizeCss(textOf(el), report);
    node.c = css.trim() ? [css] : [];
    return node;
  }
  node.c = buildChildren(el, keepForeign, report, depth);
  return node;
}

/**
 * Cleans a tree that is about to go into the live page or into a file the app writes: the same attribute rules as the parser,
 * the element allowlist, no <style> (a style element inside inline SVG styles the whole page) and a depth cap. Run it on
 * anything that was stored or built from imported content, not only on fresh imports. Returns a new tree.
 */
export function cleanInlineTree(tree, report = emptyReport(), depth = 0) {
  if (typeof tree === "string") return tree;
  if (!inlineTagOk(tree, depth, report)) return null;
  const kids = Array.isArray(tree.c) ? tree.c : [];
  return { t: tree.t, a: cleanAttrs(tree.t, tree.a, report), c: kids.map((k) => cleanInlineTree(k, report, depth + 1)).filter((k) => k !== null) };
}

function inlineTagOk(tree, depth, report) {
  if (!tree || typeof tree !== "object" || depth > MAX_DEPTH) return false;
  const tag = tree.t;
  if (typeof tag !== "string" || tag === "style" || !ELEMENTS.has(tag)) return false;
  return !(/^(animate|set|animateTransform)$/.test(tag) && animationTargetUnsafe(String(tree.a?.attributeName ?? ""), report));
}

function cleanAttrs(tag, attrs, report) {
  const out = {};
  for (const [name, raw] of Object.entries(attrs || {})) {
    if (typeof raw !== "string" && typeof raw !== "number") continue;
    const value = keepAttr(tag, name, String(raw), report, false);
    if (value !== null) out[name] = value;
  }
  return out;
}

function parseRoot(source) {
  try {
    const doc = new DOMParser().parseFromString(source, "image/svg+xml");
    const root = doc.documentElement;
    const bad = !root || doc.getElementsByTagName("parsererror").length || root.localName !== "svg" || !isSvg(root);
    return bad ? null : root;
  } catch {
    return null;
  }
}

/**
 * Parses and cleans SVG text. Returns { ok: true, tree, svg, report } or { ok: false, error }.
 * `keepForeign` keeps namespaced editor data (Inkscape, Sketch ...) so an optimiser can decide what to do with it.
 */
export function sanitizeSvg(text, { keepForeign = false } = {}) {
  const report = emptyReport();
  const source = String(text || "").trim();
  if (!source) return { ok: false, error: "empty" };
  const root = parseRoot(source);
  if (!root) return { ok: false, error: "parse" };
  let tree;
  try {
    tree = buildElement(root, keepForeign, report, 0);
  } catch (e) {
    if (e instanceof TooDeep) return { ok: false, error: "deep" };
    throw e;
  }
  tree.a.xmlns = SVG_NS;
  if (JSON.stringify(tree.a).includes("xlink:") && !tree.a["xmlns:xlink"]) tree.a["xmlns:xlink"] = "http://www.w3.org/1999/xlink";
  return { ok: true, tree, svg: treeToString(tree), report };
}

/**
 * The last check before optimizer output is shown, copied or saved. A clean result is returned as it is (so the size the
 * optimizer reached stays); anything the sanitiser still has to remove replaces it with the sanitised text.
 */
export function guardSvg(text) {
  const out = sanitizeSvg(text, { keepForeign: true });
  if (!out.ok) throw new Error("The optimized SVG could not be checked.");
  return wasStripped(out.report) ? out.svg : text;
}

// ---------- serialising a tree ----------

const escapeAttr = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const escapeText = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function treeToString(tree) {
  if (typeof tree === "string") return escapeText(tree);
  const attrs = Object.entries(tree.a || {})
    .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
    .join("");
  if (!tree.c?.length) return `<${tree.t}${attrs}/>`;
  return `<${tree.t}${attrs}>${tree.c.map(treeToString).join("")}</${tree.t}>`;
}
