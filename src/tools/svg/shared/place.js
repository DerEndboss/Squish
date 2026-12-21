/** Where a panel of `width` goes under a trigger: right edge aligned, kept inside the window. */
export function placePanel(rect, viewportWidth, width = 352) {
  const w = Math.min(width, viewportWidth - 16);
  const left = Math.min(Math.max(8, rect.right - w), viewportWidth - w - 8);
  return { top: Math.round(rect.bottom + 6), left: Math.round(left), width: w };
}
