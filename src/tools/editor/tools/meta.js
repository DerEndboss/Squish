// What the toolbar shows for each tool. Labels are marked with msg() and translated where they are rendered.
import { msg } from "../../../i18n/core.js";

export const TOOL_LIST = [
  { id: "move", icon: "move", label: msg("Move"), key: "v", group: 0 },
  { id: "crop", icon: "crop", label: msg("Crop and rotate"), key: "c", group: 1 },
  { id: "resize", icon: "resize", label: msg("Resize"), key: "r", group: 1 },
  { id: "adjust", icon: "adjust", label: msg("Adjust"), key: "a", group: 2 },
  { id: "filters", icon: "filters", label: msg("Filters"), key: "f", group: 2 },
  { id: "blur", icon: "blur", label: msg("Blur and sharpen"), key: "s", group: 2 },
  { id: "redact", icon: "redact", label: msg("Hide a region"), key: "x", group: 2 },
  { id: "draw", icon: "brush", label: msg("Draw"), key: "b", group: 3 },
  { id: "shapes", icon: "shapes", label: msg("Shapes"), key: "u", group: 3 },
  { id: "text", icon: "text", label: msg("Text"), key: "t", group: 3 },
  { id: "picker", icon: "picker", label: msg("Color picker"), key: "i", group: 3 },
];

export const EXPORT_ID = "export";
