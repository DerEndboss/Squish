// "Make it at most N bytes": a binary search over the encoder setting (quality, or the colour count of a PNG).
// Pure logic with an injected encoder, so it is unit-tested with a fake one. The real encoders live in pipeline.js.

/** How many encodes a search over [lo, hi] needs at most. */
export function stepsFor(lo, hi) {
  return Math.max(1, Math.ceil(Math.log2(hi - lo + 2)));
}

/**
 * Finds the highest setting in [lo, hi] whose output still fits `limit` bytes. Size normally grows with the setting,
 * but real encoders wobble, so the best fitting probe seen is kept, not just the last one.
 *
 * encodeAt(value) -> Promise<Uint8Array>. Returns { value, bytes, fits, steps }. When nothing fits, `bytes` is the
 * smallest output seen and `fits` is false: the closest the encoder can get without resizing.
 * `tolerance` ends the search early once a result is within that share below the limit (0.03 = 3%).
 */
export async function searchTarget({ encodeAt, limit, lo, hi, tolerance = 0.03, onStep, shouldStop }) {
  const total = stepsFor(lo, hi);
  const seen = { best: null, smallest: null };
  let steps = 0;
  let from = lo;
  let to = hi;
  while (from <= to) {
    if (shouldStop?.()) throw new Error("cancelled");
    const value = (from + to) >> 1;
    const bytes = await encodeAt(value);
    steps += 1;
    onStep?.({ step: steps, steps: total });
    const verdict = judge(seen, value, bytes, limit, tolerance);
    if (verdict === "close") break;
    if (verdict === "fits") from = value + 1;
    else to = value - 1;
  }
  return seen.best ? { ...seen.best, fits: true, steps } : { ...seen.smallest, fits: false, steps };
}

/** Records one probe. "close": fits and is within the tolerance (stop). "fits": fits, try higher. "over": too big. */
function judge(seen, value, bytes, limit, tolerance) {
  if (!seen.smallest || bytes.byteLength < seen.smallest.bytes.byteLength) seen.smallest = { value, bytes };
  if (bytes.byteLength > limit) return "over";
  if (!seen.best || value > seen.best.value) seen.best = { value, bytes };
  return bytes.byteLength >= limit * (1 - tolerance) ? "close" : "fits";
}
