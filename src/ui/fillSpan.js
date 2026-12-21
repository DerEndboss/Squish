const at = (v, min, max) => ((v - min) / (max - min)) * 100;

/** The painted span of the track as percentages: from the left edge, or from zero when the range crosses it (a bipolar slider). */
export function fillSpan(value, min, max) {
  const origin = min < 0 && max > 0 ? at(0, min, max) : 0;
  const pos = at(value, min, max);
  return { from: Math.min(origin, pos), to: Math.max(origin, pos) };
}
