// Six sliders with a live preview on a downscaled copy; Apply runs the same maths at full size in the worker.
import { DEFAULT_ADJUST, isNeutralAdjust } from "../lib/pixels.js";

export const paintsHover = false;

export function init() {
  return { params: { ...DEFAULT_ADJUST } };
}

export function enter(ed) {
  ed.ensureFx().catch(() => {});
}

export function steps(ed) {
  return isNeutralAdjust(ed.s.params) ? [] : [{ op: "adjust", params: ed.s.params }];
}

export function isChanged(ed) {
  return Boolean(ed.s) && !isNeutralAdjust(ed.s.params);
}

export function setParam(ed, key, value) {
  ed.s.params = { ...ed.s.params, [key]: value };
  ed.emit();
  ed.requestPreview();
}

export function reset(ed) {
  ed.s.params = { ...DEFAULT_ADJUST };
  ed.requestPreview();
  ed.emit();
}

export async function apply(ed) {
  await ed.applySteps(steps(ed), "Adjust");
}
