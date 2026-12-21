// Geometry of the before/after viewer, kept pure so it can be tested without a browser.

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * The picture frame and the window it is seen through.
 * Fit: the frame is scaled to sit inside the box and the window is exactly the frame.
 * Zoomed (100%): the frame is the picture's own size, the window is as much of it as fits the box, and it can be panned.
 */
export function frameGeometry({ imgW, imgH, boxW, boxH, zoomed }) {
  if (!imgW || !imgH || !boxW || !boxH) return { frameW: 0, frameH: 0, viewW: 0, viewH: 0, canPan: false };
  if (!zoomed) {
    const k = Math.min(boxW / imgW, boxH / imgH);
    const w = Math.max(1, Math.floor(imgW * k));
    const h = Math.max(1, Math.floor(imgH * k));
    return { frameW: w, frameH: h, viewW: w, viewH: h, canPan: false };
  }
  const viewW = Math.min(imgW, boxW);
  const viewH = Math.min(imgH, boxH);
  return { frameW: imgW, frameH: imgH, viewW, viewH, canPan: imgW > viewW || imgH > viewH };
}

/** Where the frame's top-left corner sits inside the window, from a pan centre (0 to 1 on each axis). */
export function frameOffset(geo, pan) {
  return {
    x: -clamp(pan.x, 0, 1) * (geo.frameW - geo.viewW),
    y: -clamp(pan.y, 0, 1) * (geo.frameH - geo.viewH),
  };
}

/** Dragging the picture by (dx, dy) screen pixels moves the pan centre the opposite way. */
export function panBy(pan, dx, dy, geo) {
  const spanX = geo.frameW - geo.viewW;
  const spanY = geo.frameH - geo.viewH;
  return {
    x: spanX > 0 ? clamp(pan.x - dx / spanX, 0, 1) : pan.x,
    y: spanY > 0 ? clamp(pan.y - dy / spanY, 0, 1) : pan.y,
  };
}

/** Divider position (0 to 100) for a pointer at clientX over a window starting at `left` and `width` wide. */
export function positionFromPointer(clientX, left, width) {
  return width > 0 ? clamp(((clientX - left) / width) * 100, 0, 100) : 50;
}

/** New divider position for a key, or null when the key is not one the slider handles. */
export function positionForKey(pos, key, shift = false) {
  const step = shift ? 10 : 2;
  const moves = { ArrowLeft: pos - step, ArrowDown: pos - step, ArrowRight: pos + step, ArrowUp: pos + step, PageDown: pos - 10, PageUp: pos + 10, Home: 0, End: 100 };
  return Object.hasOwn(moves, key) ? clamp(moves[key], 0, 100) : null;
}
