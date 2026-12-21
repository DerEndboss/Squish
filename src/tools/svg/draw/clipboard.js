// Copy writes the selection to the system clipboard as SVG code too, so it can be pasted into other apps. The text is
// remembered: when the same text comes back on paste it is the user's own copy and pastes as shapes, not as a new document.
let last = "";

export function rememberCopy(text) {
  last = text;
  try {
    navigator.clipboard?.writeText(text)?.catch(() => {});
  } catch {
    // the internal clipboard still works
  }
}

export const isOwnCopy = (text) => text === last;
