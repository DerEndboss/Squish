// Zoom and pan for a preview box: ctrl/cmd + wheel and trackpad pinch zoom at the pointer, drag pans when zoomed in,
// two fingers pinch and pan, double click toggles zoom. Plain wheel is left alone so the page still scrolls.
import { useCallback, useEffect, useRef, useState } from "react";
import { FIT, clampView, panBy, zoomAt } from "./view.js";

function size(el) {
  const r = el.getBoundingClientRect();
  return { w: r.width, h: r.height, left: r.left, top: r.top };
}

export default function useViewGestures(ref, controlled) {
  const own = useState(FIT);
  const [view, setView] = controlled || own;
  const pointers = useRef(new Map());

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const s = size(el);
      const factor = Math.exp(-e.deltaY * 0.0025);
      setView((v) => zoomAt(v, factor, e.clientX - s.left, e.clientY - s.top, s.w, s.h));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ref, setView]);

  const zoomBy = useCallback((factor) => {
    const el = ref.current;
    if (!el) return;
    const s = size(el);
    setView((v) => zoomAt(v, factor, s.w / 2, s.h / 2, s.w, s.h));
  }, [ref, setView]);

  const reset = useCallback(() => setView(FIT), [setView]);

  const onPointerDown = (e) => {
    if (e.button > 0 && e.pointerType === "mouse") return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    ref.current?.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const map = pointers.current;
    if (!map.has(e.pointerId)) return;
    const prev = map.get(e.pointerId);
    const s = size(ref.current);
    if (map.size === 1) {
      if (view.z > 1) setView((v) => panBy(v, e.clientX - prev.x, e.clientY - prev.y, s.w, s.h));
    } else if (map.size === 2) {
      const [a, b] = [...map.values()];
      const before = Math.hypot(a.x - b.x, a.y - b.y);
      const other = [...map.entries()].find(([id]) => id !== e.pointerId)[1];
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0 && after > 0) {
        const cx = (e.clientX + other.x) / 2 - s.left;
        const cy = (e.clientY + other.y) / 2 - s.top;
        setView((v) => clampView({ ...zoomAt(v, after / before, cx, cy, s.w, s.h) }, s.w, s.h));
      }
    }
    map.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
  };

  const onDoubleClick = (e) => {
    const s = size(ref.current);
    setView((v) => (v.z > 1 ? FIT : zoomAt(v, 3, e.clientX - s.left, e.clientY - s.top, s.w, s.h)));
  };

  return {
    view,
    zoomBy,
    reset,
    bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onDoubleClick },
  };
}
