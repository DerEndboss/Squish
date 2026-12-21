import { useEffect } from "react";

/** True when the key press belongs to a text field, where "?" is a character and not a command. */
export function isTypingTarget(target) {
  if (!target?.tagName) return false;
  if (target.isContentEditable) return true;
  return /^(textarea|select)$/i.test(target.tagName) || (/^input$/i.test(target.tagName) && !/^(range|checkbox|radio|button|color|file)$/i.test(target.type || ""));
}

const plain = (e) => !e.ctrlKey && !e.metaKey && !e.altKey;

/** The shell's own keys: Ctrl/Cmd+K opens the palette (the browser would focus its search bar), "?" opens the shortcut sheet.
 *  The tools keep their keys. A tool that gives "?" a meaning of its own (Edit shows its key help) calls preventDefault in its
 *  handler: the sheet waits one task and stays closed when somebody else claimed the key. */
export default function useShellKeys({ onPalette, onShortcuts }) {
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onPalette();
        return;
      }
      if (e.key !== "?" || !plain(e) || isTypingTarget(e.target) || document.querySelector("dialog[open]")) return;
      setTimeout(() => {
        if (!e.defaultPrevented) onShortcuts();
      }, 0);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onPalette, onShortcuts]);
}
