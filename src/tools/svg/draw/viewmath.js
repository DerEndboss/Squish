// Zoom and pan maths of the drawing canvas. view = { z, x, y }: artboard point p is drawn at (x + z * p.x, y + z * p.y).
export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 64;
const PAD = 40;

const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** The view that centres the artboard in a w x h box with some air around it. */
export function fitView(doc, w, h, pad = PAD) {
  const z = clampZoom(Math.min((w - pad * 2) / doc.width, (h - pad * 2) / doc.height));
  return { z, x: (w - doc.width * z) / 2, y: (h - doc.height * z) / 2 };
}

/** Zooms by `factor` keeping the screen point (cx, cy) still. */
export function zoomAround(view, factor, cx, cy) {
  const z = clampZoom(view.z * factor);
  const k = z / view.z;
  return { z, x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k };
}

/** A view at an exact zoom, centred on the artboard. */
export function viewAtZoom(doc, w, h, z) {
  const zoom = clampZoom(z);
  return { z: zoom, x: (w - doc.width * zoom) / 2, y: (h - doc.height * zoom) / 2 };
}
