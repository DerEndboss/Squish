// Slots: how a tool puts content into regions the shell owns, without prop drilling.
//
// The shell (AppFrame) renders empty DOM nodes for the top bar actions, the top bar primary action, the inspector and the
// centre of the status bar. A tool renders <TopbarActions>, <TopbarPrimary>, <Inspector> and <StatusInfo> anywhere in its
// tree and their children are portalled into those nodes, so they keep the tool's React state and context. The tool's
// canvas goes into <Workspace>. <ToolTitle file="photo.jpg" /> tells the top bar which file is open.
//
// Outside a provider (a tool rendered alone in a test) every slot component renders its children in place.
// A mode that stays mounted while hidden (the SVG modes) must pass `active={false}` while hidden, or its slot content
// would stack up with the visible mode's content.
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SLOT_NAMES, SlotsContext, useToolTitle } from "./slotsContext.js";

const KEY = "squish:inspector";

function readHidden() {
  try {
    return localStorage.getItem(KEY) === "hidden";
  } catch {
    return false;
  }
}

function useInspectorVisibility() {
  const [hidden, setHidden] = useState(readHidden);
  const toggle = useCallback(() => {
    setHidden((was) => {
      try {
        localStorage.setItem(KEY, was ? "shown" : "hidden");
      } catch {
        // private mode: the choice just does not persist
      }
      return !was;
    });
  }, []);
  return [hidden, toggle];
}

export function SlotsProvider({ children }) {
  const [nodes, setNodes] = useState({});
  const [file, setFile] = useState(null);
  const [claims, setClaims] = useState(0);
  const [hidden, toggleInspector] = useInspectorVisibility();
  // One stable ref callback per slot: the shell puts it on the DOM node, so the node lands in state once it exists
  // and the portals (which render null until then) re-render with it.
  const refs = useMemo(() => Object.fromEntries(SLOT_NAMES.map((name) => [name, (node) => setNodes((s) => (s[name] === node ? s : { ...s, [name]: node }))])), []);
  const claimInspector = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const value = useMemo(
    () => ({ nodes, refs, file, setFile, hasInspector: claims > 0, claimInspector, inspectorHidden: hidden, toggleInspector }),
    [nodes, refs, file, claims, claimInspector, hidden, toggleInspector],
  );
  return <SlotsContext.Provider value={value}>{children}</SlotsContext.Provider>;
}

function usePortal(name, children, active) {
  const ctx = useContext(SlotsContext);
  if (!active) return null;
  if (!ctx) return children;
  const node = ctx.nodes[name];
  return node ? createPortal(children, node) : null;
}

/** Tool buttons that follow the title in the top bar (undo, redo, zoom, compare, open). */
export function TopbarActions({ children, active = true }) {
  return usePortal("topbarActions", children, active);
}

/** The one accent action of the screen, right in the top bar (Export, Download, Download all). */
export function TopbarPrimary({ children, active = true }) {
  return usePortal("topbarPrimary", children, active);
}

/** The tool's settings, in the right panel (stacked under the workspace on phones). Compose it from InspectorSection. */
export function Inspector({ children, active = true }) {
  const ctx = useContext(SlotsContext);
  const claim = ctx?.claimInspector;
  useEffect(() => (active && claim ? claim() : undefined), [active, claim]);
  return usePortal("inspector", children, active);
}

/** What the tool reports in the middle of the status bar (dimensions, size, saved percent, zoom). Plain text and spans. */
export function StatusInfo({ children, active = true }) {
  return usePortal("status", children, active);
}

/** Component form of useToolTitle: <ToolTitle file="photo.jpg" />. Renders nothing. */
export function ToolTitle({ file, active = true }) {
  useToolTitle(file, active);
  return null;
}

/** The canvas area a tool fills. From 60rem it scrolls inside itself (scroll="none" for a tool that manages its own
 *  scrolling and panning, like the editor canvas); below 60rem the page scrolls instead. `padded` adds 16px. */
export function Workspace({ children, padded = false, scroll = "auto", className = "", ...rest }) {
  return (
    <div className={`workspace ${className}`.trim()} data-padded={padded ? "" : undefined} data-scroll={scroll} {...rest}>
      {children}
    </div>
  );
}
