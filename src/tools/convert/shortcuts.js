import { useEffect } from "react";

/** Ctrl+O (Cmd+O) opens the file picker; Ctrl+S (Cmd+S) downloads when there are results, otherwise the browser keeps its own Save. */
export function shortcutAction(e, { canDownload }) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return null;
  const key = e.key.toLowerCase();
  if (key === "o") return "open";
  if (key === "s" && canDownload) return "download";
  return null;
}

export default function useConvertShortcuts({ enabled = true, canDownload, onOpen, onDownload }) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      const action = shortcutAction(e, { canDownload });
      if (!action) return;
      e.preventDefault();
      if (action === "open") onOpen();
      else onDownload();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [enabled, canDownload, onOpen, onDownload]);
}
