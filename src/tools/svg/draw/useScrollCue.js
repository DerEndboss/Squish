import { useEffect, useRef } from "react";

/** Where a horizontally scrolling strip still has more to show: "none", "start", "end" or "both". */
export function fadeFor(scrollLeft, clientWidth, scrollWidth) {
  const more = scrollWidth - clientWidth > 2;
  if (!more) return "none";
  const atStart = scrollLeft <= 1;
  const atEnd = scrollLeft + clientWidth >= scrollWidth - 1;
  if (atStart) return "end";
  return atEnd ? "start" : "both";
}

/** Puts data-fade on the element so CSS can hint that a strip scrolls (tools and view buttons on a phone). */
export default function useScrollCue() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => {
      el.dataset.fade = fadeFor(el.scrollLeft, el.clientWidth, el.scrollWidth);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    resize?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      resize?.disconnect();
    };
  }, []);
  return ref;
}
