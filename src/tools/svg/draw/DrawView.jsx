import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { formatDimensions } from "../../../engine/format.js";
import { msg, tr } from "../../../i18n/core.js";
import { useLang } from "../../../i18n/index.js";
import { registerCommands } from "../../../app/commands.js";
import { Inspector, StatusInfo, ToolTitle, Workspace } from "../../../app/slots.jsx";
import { InspectorTabs } from "../../../ui/InspectorSection.jsx";
import { handOff, subscribe } from "../bus.js";
import { parseSvg } from "../doc/parse.js";
import { docToSvg } from "../doc/serialize.js";
import { emptyDoc, setTextMeasure } from "../doc/shapes.js";
import { Ico } from "../icons.jsx";
import { looksLikeSvg } from "../files.js";
import { drawCommands } from "../shared/commands.js";
import { baseName } from "../shared/media.js";
import { pickFile } from "../shared/pick.js";
import { Toast, ToolButton } from "../shared/ui.jsx";
import useExport from "../shared/useExport.js";
import Canvas from "./Canvas.jsx";
import { makeCommands } from "./commands.js";
import DrawBar from "./DrawBar.jsx";
import Properties from "./Inspector.jsx";
import Layers from "./Layers.jsx";
import NewDialog from "./NewDialog.jsx";
import { importNotices } from "./notices.js";
import Rail from "./Rail.jsx";
import { isOwnCopy } from "./clipboard.js";
import { controlOwnsKey, handleKey, isTyping } from "./shortcuts.js";
import { loadDoc, saveDoc } from "./storage.js";
import { docOf, effectiveView, gridFor, initialState, reducer } from "./store.js";
import { finishPen } from "./gestures.js";
import "./draw.css";

function useTextMeasure() {
  useEffect(() => {
    const ctx = document.createElement("canvas").getContext?.("2d");
    if (!ctx) return;
    setTextMeasure((line, node) => {
      ctx.font = `${node.weight} ${node.size}px ${node.font}`;
      return ctx.measureText(line).width;
    });
  }, []);
}

function useAutosave(doc) {
  useEffect(() => {
    const t = setTimeout(() => saveDoc(doc), 500);
    return () => clearTimeout(t);
  }, [doc]);
}

function readSvg(text) {
  try {
    return parseSvg(text);
  } catch {
    return { ok: false, error: "parse" };
  }
}

/** Opens SVG code or files handed in from the drop zone, the other modes or the file picker. */
function useImport(dispatch, setNotice) {
  const importText = useCallback(
    (text, name) => {
      const r = readSvg(text);
      if (!r.ok) {
        setNotice({ tone: "error", title: tr("That SVG could not be opened."), lines: [tr("Check that the code starts with an svg element and that every tag is closed.")] });
        return;
      }
      dispatch({ type: "commit", doc: r.doc, sel: [] });
      dispatch({ type: "grid", patch: { size: gridFor(r.doc.width, r.doc.height) } });
      dispatch({ type: "fit" });
      const lines = importNotices(r.notes, r.report);
      setNotice({ tone: lines.length ? "warn" : "ok", title: tr("Opened {name}. You can undo this.", { name: baseName(name, "drawing") }), lines });
    },
    [dispatch, setNotice],
  );
  const importFile = useCallback(async (file) => importText(await file.text(), file.name), [importText]);
  useEffect(
    () =>
      subscribe("draw", (payload) => {
        if (payload.kind === "svg") importText(payload.text, payload.name);
        else if (payload.files?.[0]) importFile(payload.files[0]);
      }),
    [importText, importFile],
  );
  return { importFile, importText };
}

function useKeys(active, ref) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || isTyping(e.target) || controlOwnsKey(e) || e.target?.closest?.("[role=dialog]")) return;
      const { cmds, extra } = ref.current;
      if (handleKey(e, cmds, extra)) e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [active, ref]);
}

function usePaste(active, ref) {
  useEffect(() => {
    if (!active) return undefined;
    const onPaste = (e) => {
      if (isTyping(e.target)) return;
      const text = e.clipboardData?.getData("text/plain") || "";
      if (looksLikeSvg(text) && !isOwnCopy(text)) {
        e.preventDefault();
        ref.current.importText(text, "pasted.svg");
      } else if (ref.current.cmds.paste()) e.preventDefault();
    };
    addEventListener("paste", onPaste);
    return () => removeEventListener("paste", onPaste);
  }, [active, ref]);
}

function useTextFocus(state) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const area = document.querySelector("[data-text-content]");
    area?.focus();
    area?.select();
  }, [state.focusText]);
}

function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className="draw-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>
      <Ico name={notice.tone === "ok" ? "check" : "alert"} size={16} />
      <div>
        <strong>{notice.title}</strong>
        {notice.lines.length ? (
          <ul>
            {notice.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <ToolButton tip={false} icon="x" label={tr("Dismiss")} onClick={onClose} />
    </div>
  );
}

const PANEL_TABS = [
  { id: "props", label: msg("Properties") },
  { id: "layers", label: msg("Layers") },
];

function Panel({ active, tab, setTab, children }) {
  return (
    <Inspector active={active}>
      <div className="draw-inspector">
        <InspectorTabs label={tr("Panel")} idPrefix="draw-insp" tabs={PANEL_TABS.map((t) => ({ id: t.id, label: tr(t.label) }))} value={tab} onChange={setTab} />
        <div role="tabpanel" id={`draw-insp-panel-${tab}`} aria-labelledby={`draw-insp-tab-${tab}`}>
          {children}
        </div>
      </div>
    </Inspector>
  );
}

/** The palette entries of Draw (the editing commands run from the live ref, so the list only changes with undo state). */
function usePalette({ active, live, canUndo, canRedo, importFile }) {
  const lang = useLang();
  useEffect(() => {
    if (!active) return undefined;
    return registerCommands("draw", drawCommands({
      choose: () => pickFile(".svg,image/svg+xml", importFile),
      newDoc: () => live.current.askNew(),
      canUndo,
      canRedo,
      cmds: { undo: () => live.current.cmds.undo(), redo: () => live.current.cmds.redo(), fit: () => live.current.cmds.fit() },
      exp: { download: () => live.current.extra.download(), copy: () => live.current.exp.copy(), png: (n) => live.current.exp.png(n) },
      send: () => live.current.toOptimize(),
      lang,
    }));
  }, [active, live, canUndo, canRedo, importFile, lang]);
}

function selectionText(count) {
  return count ? tr("{n} selected", { n: count }) : tr("Nothing selected");
}

export default function DrawView({ active = true }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => initialState(loadDoc() || emptyDoc(512, 512)));
  const [notice, setNotice] = useState(null);
  const [tab, setTab] = useState("props");
  const [backdrop, setBackdrop] = useState("light");
  const [asking, setAsking] = useState(false);
  const [seenFocus, setSeenFocus] = useState(0);
  const doc = docOf(state);
  const cmds = useMemo(() => makeCommands(state, dispatch), [state]);
  const live = useRef({});
  const { importFile, importText } = useImport(dispatch, setNotice);
  const exp = useExport(() => docToSvg(doc), "drawing");
  const toOptimize = () => handOff("optimize", { kind: "svg", text: docToSvg(doc), name: "drawing.svg" });
  useEffect(() => {
    live.current = {
      cmds,
      exp,
      toOptimize,
      askNew: () => setAsking(true),
      importText,
      extra: {
        download: exp.download,
        escape: () => (state.draft ? dispatch({ type: "cancel" }) : state.sel.length ? cmds.deselect() : cmds.setTool("select")),
        enter: () => {
          if (state.draft?.kind !== "pen") return false;
          finishPen({ state, doc, dispatch, zoom: effectiveView(state).z, drag: { current: null } });
          return true;
        },
      },
    };
  });
  usePalette({ active, live, canUndo: state.hist.past.length > 0, canRedo: state.hist.future.length > 0, importFile });
  useTextMeasure();
  useAutosave(doc);
  useKeys(active, live);
  usePaste(active, live);
  useTextFocus(state);

  // a new text box shows the Properties tab, where its content field is (adjusting state while rendering, the documented pattern)
  if (state.focusText !== seenFocus) {
    setSeenFocus(state.focusText);
    setTab("props");
  }

  const create = (w, h) => {
    dispatch({ type: "reset", doc: emptyDoc(w, h) });
    dispatch({ type: "grid", patch: { size: gridFor(w, h) } });
    setAsking(false);
    setNotice(null);
  };
  const empty = doc.nodes.length === 0 && !state.draft;
  const zoom = effectiveView(state).z;
  const onGrid = (patch) => dispatch({ type: "grid", patch });
  const flags = { canUndo: state.hist.past.length > 0, canRedo: state.hist.future.length > 0 };

  return (
    <>
      <ToolTitle file={tr("Untitled drawing")} active={active} />
      <DrawBar
        active={active}
        cmds={cmds}
        canUndo={flags.canUndo}
        canRedo={flags.canRedo}
        zoom={zoom}
        grid={state.grid}
        onGrid={onGrid}
        onOpen={importFile}
        exp={exp}
        onNew={() => setAsking(true)}
        onOptimize={toOptimize}
      />
      <StatusInfo active={active}>
        <span>{selectionText(state.sel.length)}</span>
        <span>{formatDimensions(doc.width, doc.height)} px</span>
        <span>{Math.round(zoom * 100)}%</span>
      </StatusInfo>
      <Panel active={active} tab={tab} setTab={setTab}>
        {tab === "layers" ? <Layers state={state} dispatch={dispatch} cmds={cmds} /> : <Properties state={state} dispatch={dispatch} cmds={cmds} exp={exp} onOptimize={toOptimize} backdrop={backdrop} onBackdrop={setBackdrop} />}
      </Panel>
      <Workspace scroll="none">
        <div className="draw" data-active={active ? "true" : undefined}>
          <Rail tool={state.tool} onTool={cmds.setTool} />
          <div className="draw-stage">
            <Canvas state={state} dispatch={dispatch} active={active} backdrop={backdrop} />
            <Notice notice={notice} onClose={() => setNotice(null)} />
            {empty ? <p className="draw-hint">{tr("Pick a tool and drag on the artboard to draw.")}</p> : null}
          </div>
        </div>
      </Workspace>
      {asking ? <NewDialog hasWork={!empty} onCreate={create} onCancel={() => setAsking(false)} /> : null}
      <Toast note={exp.note} />
    </>
  );
}
