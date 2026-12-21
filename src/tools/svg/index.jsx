import { Suspense, lazy, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { tr } from "../../i18n/core.js";
import { useLang } from "../../i18n/index.js";
import { onPending, takePending } from "../../shared/handoff.js";
import { useGlobalIntake } from "../../shared/intake.js";
import { send } from "./bus.js";
import { clearDoc } from "./draw/storage.js";
import ErrorBoundary from "./ErrorBoundary.jsx";
import { releaseUrls } from "./shared/media.js";
import { looksLikeSvg, splitFiles, targetFor } from "./files.js";
import "./svg.css";

const Trace = lazy(() => import("./trace/TraceView.jsx"));
const Optimize = lazy(() => import("./optimize/OptimizeView.jsx"));
const Draw = lazy(() => import("./draw/DrawView.jsx"));
const VIEWS = { trace: Trace, optimize: Optimize, draw: Draw };
const IDS = Object.keys(VIEWS);

// The mode lives in the URL (#/svg, #/svg/optimize, #/svg/draw). Modes the visitor opened stay mounted, so switching
// back finds the work as it was.
let store = { mode: modeFromHash(), visited: [modeFromHash()] };

function modeFromHash(hash = typeof location === "undefined" ? "" : location.hash) {
  const part = hash.replace(/^#\/?/, "").split(/[/?]/)[1];
  return IDS.includes(part) ? part : "trace";
}

function syncStore() {
  const mode = modeFromHash();
  if (mode !== store.mode || !store.visited.includes(mode)) {
    store = { mode, visited: store.visited.includes(mode) ? store.visited : [...store.visited, mode] };
  }
  return store;
}

function subscribeMode(fn) {
  addEventListener("hashchange", fn);
  return () => removeEventListener("hashchange", fn);
}

function setMode(mode) {
  location.hash = mode === "trace" ? "#/svg" : `#/svg/${mode}`;
}

function useModeStore() {
  return useSyncExternalStore(subscribeMode, syncStore);
}

function routeFiles(files, mode) {
  const { raster, svg } = splitFiles(files);
  if (raster.length) {
    setMode("trace");
    send("trace", { kind: "files", files: raster });
  }
  if (svg.length) {
    const target = targetFor("svg", mode);
    setMode(target);
    send(target, { kind: "files", files: svg });
  }
}

function routeText(text, mode) {
  const target = targetFor("svg", mode);
  setMode(target);
  send(target, { kind: "svg", text, name: "pasted.svg" });
}

function inField(target) {
  return /^(input|textarea)$/i.test(target?.tagName || "") || Boolean(target?.isContentEditable);
}

function svgFromPaste(e) {
  if (inField(e.target) || e.clipboardData?.files?.length) return null;
  const text = e.clipboardData?.getData("text/plain") || "";
  return looksLikeSvg(text) ? text : null;
}

function useIntake(mode) {
  const [dragging, setDragging] = useState(false);
  const onFiles = useCallback((files) => routeFiles(files, mode), [mode]);
  useGlobalIntake({ onFiles, onDragChange: setDragging });
  useEffect(() => {
    const onPaste = (e) => {
      if (mode === "draw") return; // the editor owns paste: its own copies are shapes, foreign SVG code opens as a document
      const text = svgFromPaste(e);
      if (text) {
        e.preventDefault();
        routeText(text, mode);
      }
    };
    addEventListener("paste", onPaste);
    return () => removeEventListener("paste", onPaste);
  }, [mode]);
  useEffect(() => {
    const early = takePending("svg");
    if (early.length) queueMicrotask(() => routeFiles(early, mode));
    return onPending("svg", (files) => routeFiles(files, mode));
  }, [mode]);
  return dragging;
}

export default function SvgTool() {
  useLang();
  useEffect(() => releaseUrls, []);
  const { mode, visited } = useModeStore();
  const dragging = useIntake(mode);
  return (
    <section className="svg-tool" data-mode={mode}>
      {visited.map((id) => {
        const View = VIEWS[id];
        return (
          <div key={id} className="svg-pane" hidden={id !== mode}>
            <ErrorBoundary onDiscard={id === "draw" ? clearDoc : undefined}>
              <Suspense fallback={<p className="loading" role="status">{tr("Loading…")}</p>}>
                <View active={id === mode} />
              </Suspense>
            </ErrorBoundary>
          </div>
        );
      })}
      {dragging ? (
        <div className="svg-dropveil" aria-hidden="true">
          <p>{mode === "draw" ? tr("Drop an SVG to edit it") : tr("Drop it here")}</p>
        </div>
      ) : null}
    </section>
  );
}
