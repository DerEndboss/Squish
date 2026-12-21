import { useCallback, useEffect, useRef, useState } from "react";

/** A short message that clears itself ("Copied the SVG code"). Returns [note, flash(text, ms)]. */
export default function useFlash() {
  const [note, setNote] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback((text, ms = 2200) => {
    clearTimeout(timer.current);
    setNote(text);
    timer.current = setTimeout(() => setNote(null), ms);
  }, []);
  return [note, flash];
}
