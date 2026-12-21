const GAP = 8;
const MARGIN = 8;

/** Where the bubble goes: beside or above/below the anchor, kept inside the window. Pure, so it can be tested. */
export default function placeTip(anchor, size, view, pos = "below") {
  const centreX = anchor.left + anchor.width / 2 - size.width / 2;
  const centreY = anchor.top + anchor.height / 2 - size.height / 2;
  const spots = {
    below: [centreX, anchor.bottom + GAP],
    above: [centreX, anchor.top - size.height - GAP],
    right: [anchor.right + GAP, centreY],
    left: [anchor.left - size.width - GAP, centreY],
  };
  let [left, top] = spots[pos] || spots.below;
  if (pos === "below" && top + size.height > view.height - MARGIN) top = spots.above[1];
  if (pos === "right" && left + size.width > view.width - MARGIN) left = spots.left[0];
  left = Math.min(Math.max(MARGIN, left), Math.max(MARGIN, view.width - size.width - MARGIN));
  top = Math.min(Math.max(MARGIN, top), Math.max(MARGIN, view.height - size.height - MARGIN));
  return { left: Math.round(left), top: Math.round(top) };
}
