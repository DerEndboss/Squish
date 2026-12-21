// Zoom and pan maths for a content box that is laid out to fill its container at zoom 1.
// view = { z, x, y }: the content is drawn with translate(x, y) scale(z) from the container's top left corner.
export const FIT = { z: 1, x: 0, y: 0 };
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 32;

export function clampView(view, w, h, min = MIN_ZOOM, max = MAX_ZOOM) {
  const z = Math.min(max, Math.max(min, view.z));
  if (z <= 1) return { z, x: 0, y: 0 };
  return { z, x: Math.min(0, Math.max(w - w * z, view.x)), y: Math.min(0, Math.max(h - h * z, view.y)) };
}

/** Zoom by `factor`, keeping the container point (cx, cy) fixed on screen. */
export function zoomAt(view, factor, cx, cy, w, h) {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.z * factor));
  const ratio = z / view.z;
  return clampView({ z, x: cx - (cx - view.x) * ratio, y: cy - (cy - view.y) * ratio }, w, h);
}

export function panBy(view, dx, dy, w, h) {
  return clampView({ ...view, x: view.x + dx, y: view.y + dy }, w, h);
}

export function viewTransform(view) {
  return `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
}
