// The context behind slots.jsx and the hooks the shell and the tools read it with (kept apart from the components so
// fast refresh works on slots.jsx).
import { createContext, useContext, useEffect } from "react";

export const SlotsContext = createContext(null);
export const SLOT_NAMES = ["topbarActions", "topbarPrimary", "inspector", "status"];

/** The slot state for shell components; null outside a provider. */
export function useSlots() {
  return useContext(SlotsContext);
}

/** The ref callback for a slot's DOM node ("topbarActions", "topbarPrimary", "inspector", "status"); the shell puts it on the element. */
export function useSlotRef(name) {
  return useContext(SlotsContext)?.refs[name];
}

/** Hook form of <ToolTitle>: tells the top bar which file is open. The name clears when the caller unmounts or goes inactive. */
export function useToolTitle(file, active = true) {
  const setFile = useContext(SlotsContext)?.setFile;
  useEffect(() => {
    if (!active || !setFile) return undefined;
    setFile(file || null);
    return () => setFile(null);
  }, [file, active, setFile]);
}
