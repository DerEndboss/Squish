import { useSyncExternalStore } from "react";

/** The editor's current snapshot; re-renders the caller whenever the editor emits. */
export function useEditor(ed) {
  return useSyncExternalStore(ed.subscribe, ed.getSnapshot);
}
