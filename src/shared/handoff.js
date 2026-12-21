// Tools pass images to each other ("Edit this", "Trace this"): sendTo() parks the files for the target tool and
// switches to it. The target tool calls takePending() when it mounts and subscribes for later sends.
import { goTo } from "./route.js";

const pending = new Map();
const listeners = new Set();

/** Park files for a tool and open it. `files` are File objects (or Blobs with a name). `mode` picks the svg mode ("optimize",
 *  "draw"); without it the tool's own default opens. */
export function sendTo(toolId, files, mode) {
  pending.set(toolId, [...(pending.get(toolId) || []), ...files]);
  goTo(toolId, mode);
  listeners.forEach((fn) => fn(toolId));
}

/** Files waiting for this tool; clears them. */
export function takePending(toolId) {
  const files = pending.get(toolId) || [];
  pending.delete(toolId);
  return files;
}

/** Runs fn(files) whenever files arrive for this tool while it is open. Returns the unsubscribe function. */
export function onPending(toolId, fn) {
  const listener = (id) => {
    if (id === toolId) fn(takePending(toolId));
  };
  listeners.add(listener);
  return () => listeners.delete(listener);
}
