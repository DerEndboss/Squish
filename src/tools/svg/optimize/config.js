// The Optimize switches and how they turn into an svgo configuration. Pure; the worker only runs the result.
import { msg } from "../../../i18n/core.js";

/** Each toggle lists the svgo plugins it switches. All are part of svgo's default preset unless noted. */
export const TOGGLES = [
  { id: "comments", label: msg("Remove comments and doctype"), plugins: ["removeDoctype", "removeXMLProcInst", "removeComments"], on: true },
  { id: "metadata", label: msg("Remove metadata"), plugins: ["removeMetadata"], on: true },
  { id: "editor", label: msg("Remove editor data"), hint: msg("Inkscape, Illustrator, Sketch and similar leftovers"), plugins: ["removeEditorsNSData", "removeUnusedNS", "cleanupEnableBackground"], on: true },
  { id: "title", label: msg("Remove title and description"), hint: msg("Screen readers use them, keep them for accessible images"), plugins: ["removeDesc"], extra: ["removeTitle"], on: false },
  { id: "ids", label: msg("Shorten ids"), hint: msg("Turn this off if other files refer to ids in this SVG"), plugins: ["cleanupIds"], on: true },
  { id: "merge", label: msg("Merge paths"), plugins: ["mergePaths"], on: true },
  { id: "shapes", label: msg("Convert shapes to paths"), plugins: ["convertShapeToPath", "convertEllipseToCircle"], on: true },
  { id: "groups", label: msg("Collapse groups"), plugins: ["collapseGroups", "removeEmptyContainers", "moveElemsAttrsToGroup", "moveGroupAttrsToElems"], on: true },
  { id: "styles", label: msg("Minify styles and colors"), plugins: ["mergeStyles", "inlineStyles", "minifyStyles", "convertColors"], on: true },
  { id: "unused", label: msg("Remove hidden and unused elements"), plugins: ["removeUselessDefs", "removeHiddenElems", "removeEmptyText", "removeEmptyAttrs", "removeUselessStrokeAndFill", "removeUnknownsAndDefaults", "removeNonInheritableGroupAttrs", "removeDeprecatedAttrs"], on: true },
];

/** How the inspector groups the switches: every toggle id appears in exactly one group (tested). */
export const OPTION_GROUPS = [
  { id: "cleanup", title: msg("Clean up"), ids: ["comments", "metadata", "editor", "title", "unused"] },
  { id: "structure", title: msg("Structure"), ids: ["ids", "merge", "shapes", "groups", "styles"] },
];

export const DEFAULT_OPTIONS = {
  ...Object.fromEntries(TOGGLES.map((t) => [t.id, t.on])),
  round: true,
  precision: 3,
  keepViewBox: true,
  dimensions: false,
  multipass: true,
  pretty: false,
};

const PRECISION_PLUGINS = ["convertPathData", "cleanupNumericValues", "convertTransform"];

/** The svgo config for an options object. */
export function buildConfig(options) {
  const overrides = {};
  const extra = [];
  for (const t of TOGGLES) {
    if (!options[t.id]) for (const name of t.plugins) overrides[name] = false;
    else if (t.extra) extra.push(...t.extra);
  }
  // removeDesc is off in the toggle list by default: "off" means keep, so the override above already covers it.
  for (const name of PRECISION_PLUGINS) {
    if (!options.round) overrides[name] = false;
    else overrides[name] = { floatPrecision: Math.min(8, Math.max(0, Math.round(options.precision))) };
  }
  const plugins = [{ name: "preset-default", params: { overrides } }, ...extra.map((name) => ({ name }))];
  if (!options.keepViewBox) plugins.push({ name: "removeViewBox" });
  if (options.dimensions) plugins.push({ name: "removeDimensions" });
  return { multipass: Boolean(options.multipass), js2svg: { pretty: Boolean(options.pretty), indent: 2 }, plugins };
}
