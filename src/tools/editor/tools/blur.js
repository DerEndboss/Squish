// Whole-image blur or sharpen. The amount is relative to the image size so a preview matches the full-size result.
import { blurSigmaFor, sharpenSigmaFor } from "../lib/pixels.js";

export const paintsHover = false;

export function init() {
  return { mode: "blur", amount: 0 };
}

export function enter(ed) {
  ed.ensureFx().catch(() => {});
}

export function steps(ed) {
  const { mode, amount } = ed.s;
  const { width, height } = ed.doc;
  if (amount <= 0) return [];
  if (mode === "blur") return [{ op: "blur", sigma: blurSigmaFor(amount, width, height) }];
  return [{ op: "sharpen", sigma: sharpenSigmaFor(width, height), amount: (amount / 100) * 2.5 }];
}

export function isChanged(ed) {
  return Boolean(ed.s) && ed.s.amount > 0;
}

export function setMode(ed, mode) {
  ed.s.mode = mode;
  ed.emit();
  ed.requestPreview();
}

export function setAmount(ed, amount) {
  ed.s.amount = amount;
  ed.emit();
  ed.requestPreview();
}

export function reset(ed) {
  ed.s.amount = 0;
  ed.requestPreview();
  ed.emit();
}

export async function apply(ed) {
  await ed.applySteps(steps(ed), ed.s.mode === "blur" ? "Blur" : "Sharpen");
}
