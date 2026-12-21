// Tool id -> implementation. Shapes and text are the same module (they share their pending objects).
import * as adjust from "./adjust.js";
import * as annotate from "./annotate.js";
import * as blur from "./blur.js";
import * as crop from "./crop.js";
import * as draw from "./draw.js";
import * as exportTool from "./export.js";
import * as filters from "./filters.js";
import * as move from "./move.js";
import * as picker from "./picker.js";
import * as redact from "./redact.js";
import * as resize from "./resize.js";

export const TOOL_MODULES = {
  move,
  crop,
  resize,
  adjust,
  filters,
  blur,
  redact,
  draw,
  shapes: annotate,
  text: annotate,
  picker,
  export: exportTool,
};
