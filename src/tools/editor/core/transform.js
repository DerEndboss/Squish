// Whole-image transforms that are one draw in the worker: rotate by 90 degrees and flip.
import { flipMatrix, quarterTurnMatrix } from "../lib/geometry.js";

export async function rotate90(ed, dir) {
  if (!ed.doc) return;
  await ed.flushTool();
  const { width, height } = ed.doc;
  await ed.compose({ width: height, height: width, matrix: quarterTurnMatrix(width, height, dir) }, "Rotate");
}

export async function flip(ed, axis) {
  if (!ed.doc) return;
  await ed.flushTool();
  const { width, height } = ed.doc;
  await ed.compose({ width, height, matrix: flipMatrix(width, height, axis) }, "Flip");
}
