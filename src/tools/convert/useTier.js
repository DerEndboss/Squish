import { useLayoutEffect, useState } from "react";

const WIDE = 720; // px of table width: the full table with every column
const MID = 480; // a single line per file, without the Format, Original and Result columns

/** "wide", "mid" or "compact" for a table width in pixels. No width (not laid out, as in tests) is "wide". */
export function tierFor(width) {
  if (!width || width >= WIDE) return "wide";
  return width >= MID ? "mid" : "compact";
}

/** The layout tier of the element `ref` points at, from its own width (not the window's: the inspector takes 320px of it). */
export default function useTier(ref) {
  const [tier, setTier] = useState("wide");
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setTier(tierFor(el.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return tier;
}
