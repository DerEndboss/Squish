export const clampSplit = (v) => Math.min(100, Math.max(0, v));

/** Where the compare divider goes for a key (Shift moves by 10), or undefined when the key does nothing. */
export function splitForKey(key, split, shift) {
  const step = shift ? 10 : 2;
  const next = { ArrowLeft: split - step, ArrowRight: split + step, Home: 0, End: 100 }[key];
  return next === undefined ? undefined : clampSplit(next);
}
