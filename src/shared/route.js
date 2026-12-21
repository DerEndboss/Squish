// Hash routing: #/convert, #/edit, #/svg, #/svg/optimize, #/svg/draw. The hash never reaches the server, so the deploy
// needs no fallback rules. A route has two parts: the tool module that renders (convert, edit, svg) and, for the svg
// module, the mode (trace, optimize, draw). The shell lists five entries (src/tools/registry.js) on top of that.
import { useSyncExternalStore } from "react";

export const DEFAULT_TOOL = "convert";
export const SVG_MODES = ["trace", "optimize", "draw"];
const nowHash = () => (typeof location === "undefined" ? "" : location.hash);

function parts(hash) {
  return hash.replace(/^#\/?/, "").split(/[/?]/);
}

/** The tool module of a hash: "convert", "edit" or "svg" (anything else is passed through; the registry falls back). */
export function currentTool(hash = nowHash()) {
  return parts(hash)[0] || DEFAULT_TOOL;
}

/** The svg mode of a hash ("trace" for #/svg and for unknown modes), or null for every other tool. */
export function currentMode(hash = nowHash()) {
  if (currentTool(hash) !== "svg") return null;
  const mode = parts(hash)[1];
  return SVG_MODES.includes(mode) ? mode : "trace";
}

/** Both parts at once: { tool, mode }. */
export function currentRoute(hash = nowHash()) {
  return { tool: currentTool(hash), mode: currentMode(hash) };
}

/** The hash that opens a tool module, optionally in an svg mode: hashFor("svg", "optimize") is "#/svg/optimize". */
export function hashFor(tool, mode) {
  return mode && mode !== "trace" ? `#/${tool}/${mode}` : `#/${tool}`;
}

export function goTo(toolId, mode) {
  location.hash = hashFor(toolId, mode);
}

function subscribe(fn) {
  addEventListener("hashchange", fn);
  return () => removeEventListener("hashchange", fn);
}

const getHash = () => nowHash();

/** Re-renders on every hash change and returns { tool, mode }. */
export function useRoute() {
  const hash = useSyncExternalStore(subscribe, getHash, () => "");
  return currentRoute(hash);
}

/** The tool module only (kept for callers that do not care about the svg mode). */
export function useTool() {
  return useRoute().tool;
}
