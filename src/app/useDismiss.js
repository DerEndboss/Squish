import { useEffect } from "react";

/** Closes a popover on Escape or a press outside of `ref`. */
export default function useDismiss(open, close, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close();
    const onPress = (e) => ref.current && !ref.current.contains(e.target) && close();
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onPress);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onPress);
    };
  }, [open, close, ref]);
}
