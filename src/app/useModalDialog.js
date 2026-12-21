import { useEffect, useRef } from "react";

/** A modal dialog covers the page, but the window still sees its key presses, and the tools listen there (Delete, arrows, letters
 *  and Escape do things in Edit and Draw). Keys stay inside the dialog; Ctrl/Cmd+K goes on to the shell. */
function guardKeys(e) {
  if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) e.stopPropagation();
}

/** Opens a native <dialog> as a modal when it mounts and focuses it. Returns the ref for the element, a close function and a key guard to put on the dialog as `onKeyDown` (the dialog's
 *  own `close` event is what tells the owner to unmount, and the browser gives the focus back to what opened it). */
export default function useModalDialog() {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    // the dialog itself takes the focus (no ring, no tooltip on the close button); Tab then reaches its controls in order
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }, []);
  const close = () => dialog.current?.close();
  return { dialog, close, onKeyDown: guardKeys };
}
