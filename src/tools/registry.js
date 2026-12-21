// The tools of the app. A tool module (src/tools/<module>/) is lazily loaded and default-exports a React component; it
// owns its folder and its dictionaries (src/i18n/dict/<module>/). The sidebar lists ENTRIES: one per place the visitor can
// go. Three of them (Trace, Optimize, Draw) are modes of the one "svg" module, which stays mounted while the visitor moves
// between them so each mode keeps its work.
import { msg } from "../i18n/core.js";
import { currentMode, currentTool } from "../shared/route.js";

export const MODULES = {
  convert: { load: () => import("./convert/index.jsx") },
  edit: { load: () => import("./editor/index.jsx") },
  svg: { load: () => import("./svg/index.jsx") },
};

export const GROUPS = [
  { id: "images", label: msg("Images") },
  { id: "vector", label: msg("Vector") },
];

/** id: unique and stable (sidebar key, page meta). module: the lazy tool that renders. mode: only for svg entries.
 *  hash: where the entry lives. description: the meta description of the page. */
export const TOOLS = [
  { id: "convert", group: "images", icon: "convert", label: msg("Convert"), hash: "#/convert", module: "convert", description: msg("Convert JPEG, PNG, WebP, AVIF and HEIC, shrink files to a target size, edit and trace to SVG. Free, private, nothing is uploaded.") },
  { id: "edit", group: "images", icon: "edit", label: msg("Edit"), hash: "#/edit", module: "edit", description: msg("Crop, resize, adjust, filter, blur and annotate photos in your browser. Free, private, nothing is uploaded.") },
  { id: "trace", group: "vector", icon: "trace", label: msg("Trace"), hash: "#/svg", module: "svg", mode: "trace", description: msg("Trace a photo or a logo into a clean SVG in your browser. Free, private, nothing is uploaded.") },
  { id: "optimize", group: "vector", icon: "optimize", label: msg("Optimize"), hash: "#/svg/optimize", module: "svg", mode: "optimize", description: msg("Make any SVG file smaller without changing how it looks. Free, private, nothing is uploaded.") },
  { id: "draw", group: "vector", icon: "draw", label: msg("Draw"), hash: "#/svg/draw", module: "svg", mode: "draw", description: msg("Draw and edit vector graphics and export them as SVG in your browser. Free, private, nothing is uploaded.") },
];

/** The entry for a tool module and svg mode; unknown tools fall back to the first entry (Convert). */
export function findTool(tool, mode = null) {
  return TOOLS.find((t) => t.module === tool && (t.module !== "svg" || t.mode === (mode || "trace"))) || TOOLS[0];
}

/** The entry a hash points at. */
export function entryForHash(hash) {
  return findTool(currentTool(hash), currentMode(hash));
}
