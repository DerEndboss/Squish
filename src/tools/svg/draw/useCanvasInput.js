// Pointer, wheel and keyboard (space) input of the canvas: routes to the active tool, pans, pinches and zooms.
import { useCallback, useEffect, useRef } from "react";
import { TOOLS, finishPen } from "./gestures.js";
import { zoomAround } from "./viewmath.js";

/** Keeps the pointer on the canvas while dragging. Not every pointer can be captured (stylus hover, synthetic events). */
function capture(el, id) {
  try {
    el?.setPointerCapture?.(id);
  } catch {
    // dragging still works, it just stops at the canvas edge
  }
}

const typing = (t) => /^(input|textarea|select)$/i.test(t?.tagName || "") || Boolean(t?.isContentEditable);

export default function useCanvasInput({ host, svgRef, dispatch, active, latest }) {
  const drag = useRef({ current: null });
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const space = useRef(false);

  const toDoc = useCallback(
    (e) => {
      const r = svgRef.current.getBoundingClientRect();
      const { view } = latest.current;
      return { x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z };
    },
    [svgRef, latest],
  );

  const makeCtx = useCallback(() => {
    const { state, doc, view } = latest.current;
    return { state, doc, zoom: view.z, dispatch, drag: drag.current };
  }, [dispatch, latest]);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const { view } = latest.current;
      const r = el.getBoundingClientRect();
      if (e.shiftKey && !e.ctrlKey) return dispatch({ type: "view", view: { ...view, x: view.x - (e.deltaY || e.deltaX) } });
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
      return dispatch({ type: "view", view: zoomAround(view, factor, e.clientX - r.left, e.clientY - r.top) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [dispatch, host, latest]);

  useEffect(() => {
    if (!active) return undefined;
    const down = (e) => {
      if (e.code !== "Space" || typing(e.target)) return;
      space.current = true;
      host.current?.setAttribute("data-space", "1");
      e.preventDefault();
    };
    const up = (e) => {
      if (e.code !== "Space") return;
      space.current = false;
      host.current?.removeAttribute("data-space");
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, [active, host]);

  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, view: latest.current.view, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  const movePinch = () => {
    const [a, b] = [...pointers.current.values()];
    const p = pinch.current;
    const r = host.current.getBoundingClientRect();
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const zoomed = zoomAround(p.view, (Math.hypot(a.x - b.x, a.y - b.y) || 1) / p.dist, p.mid.x - r.left, p.mid.y - r.top);
    dispatch({ type: "view", view: { ...zoomed, x: zoomed.x + mid.x - p.mid.x, y: zoomed.y + mid.y - p.mid.y } });
  };

  const onPointerDown = (e) => {
    if (e.button === 2) return;
    capture(svgRef.current, e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      dispatch({ type: "cancel" });
      drag.current.current = null;
      startPinch();
      return;
    }
    if (pointers.current.size > 2) return;
    const { tool } = latest.current.state;
    if (space.current || e.button === 1 || tool === "hand") {
      drag.current.current = { kind: "pan", last: { x: e.clientX, y: e.clientY } };
      return;
    }
    TOOLS[tool].down(makeCtx(), e, toDoc(e));
  };

  const panBy = (d, e) => {
    const { view } = latest.current;
    dispatch({ type: "view", view: { ...view, x: view.x + e.clientX - d.last.x, y: view.y + e.clientY - d.last.y } });
    d.last = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) return movePinch();
    if (pointers.current.size > 1) return undefined;
    const d = drag.current.current;
    if (d?.kind === "pan") return panBy(d, e);
    const { tool } = latest.current.state;
    if (d || tool === "pen") TOOLS[tool].move(makeCtx(), e, toDoc(e));
    return undefined;
  };

  const onPointerUp = (e) => {
    const had = pointers.current.delete(e.pointerId);
    if (pinch.current) {
      if (pointers.current.size < 2) pinch.current = null;
      return;
    }
    const d = drag.current.current;
    if (d?.kind === "pan") {
      drag.current.current = null;
      return;
    }
    if (!had) return;
    TOOLS[latest.current.state.tool].up(makeCtx(), e, toDoc(e));
    drag.current.current = null;
  };

  const onDoubleClick = (e) => {
    const { tool, draft } = latest.current.state;
    if (tool !== "pen") {
      TOOLS[tool].dbl?.(makeCtx(), e, toDoc(e));
      return;
    }
    // the two clicks of a double click each added a point at the same place: drop the extra one, then finish the path
    const nodes = draft?.nodes?.slice(0, -1) || [];
    finishPen({ ...makeCtx(), state: { ...latest.current.state, draft: { ...draft, nodes } } });
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onDoubleClick, onContextMenu: (e) => e.preventDefault() };
}
