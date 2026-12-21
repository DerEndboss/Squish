import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { registerCommands } from "../../../app/commands.js";
import { StatusInfo, ToolTitle, TopbarActions, TopbarPrimary, Workspace } from "../../../app/slots.jsx";
import { formatBytes, formatPercent, savedPercent } from "../../../engine/format.js";
import { msg, tr, trn } from "../../../i18n/core.js";
import { useLang } from "../../../i18n/index.js";
import Button from "../../../ui/Button.jsx";
import Segmented from "../../../ui/Segmented.jsx";
import { handOff, subscribe } from "../bus.js";
import { Ico } from "../icons.jsx";
import Compare from "../shared/Compare.jsx";
import { optimizeCommands } from "../shared/commands.js";
import { baseName, svgUrl, treeSize } from "../shared/media.js";
import { pickFile } from "../shared/pick.js";
import { guardSvg, sanitizeSvg, wasStripped } from "../shared/sanitize.js";
import { Intake, Modal, PickFile, Toast, ToolButton } from "../shared/ui.jsx";
import useExport from "../shared/useExport.js";
import { DEFAULT_OPTIONS, buildConfig } from "./config.js";
import OptimizeInspector from "./OptimizeInspector.jsx";
import { createOptimizer } from "./optimizer.js";
import { sampleSvg } from "./sample.js";

const DEBOUNCE_MS = 220;

const VIEWS = [
  { id: "preview", label: msg("Preview") },
  { id: "code", label: msg("Code") },
];
const SENDS = [{ id: "draw", label: msg("Edit in Draw"), icon: "pen" }];

/** Which result to show: the last one made for the same file (it stays up while the next is made), and whether the
 *  current settings have been run yet. */
function pickResult(done, source, key) {
  const mine = done && done.source === source ? done : null;
  const current = mine && mine.key === key ? mine : null;
  return { data: mine?.data ?? null, error: current?.error ?? null, working: Boolean(key) && !current };
}

/** Runs svgo in a worker for the sanitised input. Results carry the key they were made for. */
function useOptimized(clean, options) {
  const [optimizer] = useState(createOptimizer);
  const [done, setDone] = useState(null);
  const config = useMemo(() => buildConfig(options), [options]);
  const source = clean?.ok ? `${clean.svg.length}:${clean.svg.slice(0, 64)}` : "";
  const key = source ? `${source}|${JSON.stringify(config)}` : "";

  useEffect(() => () => optimizer.dispose(), [optimizer]);
  useEffect(() => {
    if (!clean?.ok) return undefined;
    const timer = setTimeout(() => {
      optimizer
        .run(clean.svg, config)
        .then(guardSvg)
        .then(
          (data) => setDone({ key, source, data }),
          (error) => setDone({ key, source, error: error.message }),
        );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [clean, config, key, source, optimizer]);

  return pickResult(done, source, key);
}

function SafetyNote({ report }) {
  if (!wasStripped(report)) return null;
  const parts = [];
  if (report.scripts) parts.push(trn(report.scripts, "{n} script", "{n} scripts", { n: report.scripts }));
  if (report.handlers) parts.push(trn(report.handlers, "{n} event handler", "{n} event handlers", { n: report.handlers }));
  if (report.foreignObject) parts.push(trn(report.foreignObject, "{n} embedded web page", "{n} embedded web pages", { n: report.foreignObject }));
  if (report.external) parts.push(trn(report.external, "{n} outside link", "{n} outside links", { n: report.external }));
  if (report.unknown) parts.push(trn(report.unknown, "{n} unknown element", "{n} unknown elements", { n: report.unknown }));
  return (
    <div className="svg-safety" role="note">
      <Ico name="lock" size={16} />
      <p>
        <strong>{tr("Made safe.")}</strong> {tr("Removed from this file: {list}. SVG files can carry code, so it is stripped before anything is shown or saved.", { list: parts.join(", ") })}
      </p>
    </div>
  );
}

function Problem({ title, text, onRestart }) {
  return (
    <div className="svg-error" role="alert">
      <Ico name="alert" size={24} className="svg-error-icon" />
      <h2>{title}</h2>
      <p>{text}</p>
      {onRestart ? (
        <Button icon="upload" onClick={onRestart}>
          {tr("Start again")}
        </Button>
      ) : null}
    </div>
  );
}

function PasteDialog({ onText, onClose }) {
  const [text, setText] = useState("");
  return (
    <Modal title={tr("Paste SVG code")} onClose={onClose}>
      <textarea className="input svg-paste-box" value={text} placeholder="<svg …>" spellCheck="false" autoFocus aria-label={tr("SVG code")} onChange={(e) => setText(e.target.value)} />
      <div className="svg-modal-actions">
        <Button onClick={onClose}>{tr("Cancel")}</Button>
        <Button variant="primary" icon="code" disabled={!text.trim()} onClick={() => onText(text)}>
          {tr("Optimize this code")}
        </Button>
      </div>
    </Modal>
  );
}

function EmptyView({ onFile, onSample, onText }) {
  const [pasting, setPasting] = useState(false);
  return (
    <>
      <Intake
        title={tr("Make any SVG smaller")}
        text={tr("Takes comments, editor data, hidden elements and extra precision out of an SVG without changing how it looks. Scripts and other unsafe parts are removed.")}
        openLabel={tr("Choose an SVG")}
        accept=".svg,image/svg+xml"
        onFile={onFile}
        hints={[tr("Drop an SVG file anywhere on the page"), tr("Paste SVG code from the clipboard")]}
      >
        <Button variant="ghost" size="lg" icon="code" onClick={() => setPasting(true)}>
          {tr("Paste code")}
        </Button>
        <Button variant="ghost" size="lg" icon="sparkle" onClick={onSample}>
          {tr("Try a sample")}
        </Button>
      </Intake>
      {pasting ? (
        <PasteDialog
          onClose={() => setPasting(false)}
          onText={(text) => {
            setPasting(false);
            onText(text);
          }}
        />
      ) : null}
    </>
  );
}

function Body({ clean, data, error, view, backdrop, onRestart }) {
  const size = useMemo(() => (clean.ok ? treeSize(clean.tree) : { w: 1, h: 1 }), [clean]);
  if (!clean.ok) return <Problem title={tr("This is not a valid SVG")} text={tr("The code could not be read. Check that it starts with an svg element and that every tag is closed.")} onRestart={onRestart} />;
  if (error) return <Problem title={tr("The optimizer stopped")} text={tr("Something in this file confused the optimizer. Try turning off some switches.")} />;
  return (
    <>
      <SafetyNote report={clean.report} />
      {view === "code" ? (
        <textarea className="input svg-code" readOnly spellCheck="false" wrap="off" value={data || ""} aria-label={tr("Optimized SVG code")} onFocus={(e) => e.target.select()} />
      ) : (
        <Compare
          before={svgUrl(clean.svg)}
          after={data ? svgUrl(data) : null}
          backdrop={backdrop}
          working={!data}
          width={size.w}
          height={size.h}
          labels={[tr("Before"), tr("After")]}
          names={[tr("Before"), tr("After")]}
          handleLabel={tr("Compare before and after")}
          workingLabel={tr("Optimizing…")}
        />
      )}
    </>
  );
}

function Actions({ active, ready, view, setView, exp, onFile }) {
  return (
    <>
      <TopbarActions active={active}>
        <Segmented className="svg-top-seg" label={tr("View")} options={VIEWS.map((v) => ({ id: v.id, label: tr(v.label) }))} value={view} onChange={setView} />
        <ToolButton icon="copy" label={tr("Copy SVG code")} text={tr("Copy")} disabled={!ready} onClick={exp.copy} />
        <PickFile iconOnly text={tr("Open")} accept=".svg,image/svg+xml" onFile={onFile} label={tr("Open another SVG")} />
      </TopbarActions>
      <TopbarPrimary active={active}>
        <Button variant="primary" icon="download" disabled={!ready} onClick={exp.download}>
          {tr("Download SVG")}
        </Button>
      </TopbarPrimary>
    </>
  );
}

function Status({ active, before, after }) {
  const saved = savedPercent(before, after);
  return (
    <StatusInfo active={active && Number.isFinite(after)}>
      <span>{tr("{before} to {after}", { before: formatBytes(before), after: formatBytes(after) })}</span>
      <span>{saved > 0 ? `−${formatPercent(saved)}` : formatPercent(0)}</span>
    </StatusInfo>
  );
}

/** The numbers the slots need: the optimized size, whether a finished result is up and whether the file is a readable SVG. */
function factsOf(input, clean, { data, error, working }) {
  return { after: data ? new Blob([data]).size : NaN, ready: Boolean(data) && !working && !error, valid: Boolean(input) && Boolean(clean?.ok) };
}

/** The file in the tool, and the ways one arrives: a picked file, pasted code, a hand-off from another mode. */
function useInput() {
  const [input, setInput] = useState(null);
  const load = useCallback((text, name) => setInput({ text, name: baseName(name, "optimized"), bytes: new Blob([text]).size }), []);
  const loadFile = useCallback(async (file) => load(await file.text(), file.name), [load]);
  useEffect(
    () =>
      subscribe("optimize", (payload) => {
        if (payload.kind === "svg") load(payload.text, payload.name);
        else if (payload.files?.[0]) loadFile(payload.files[0]);
      }),
    [load, loadFile],
  );
  return { input, setInput, load, loadFile };
}

/** Everything Optimize puts into the shell: title, top bar, status bar and inspector. */
function Slots({ active, input, facts, result, view, setView, backdrop, setBackdrop, options, set, exp, onFile, onSend }) {
  const { after, ready, valid } = facts;
  const { error, working } = result;
  return (
    <>
      <ToolTitle file={input ? `${input.name}.svg` : null} active={active} />
      <Actions active={active && valid} ready={ready} view={view} setView={setView} exp={exp} onFile={onFile} />
      <Status active={active && valid} before={input?.bytes} after={after} />
      <OptimizeInspector active={active && (valid || !input) && !error} empty={!input} showPreview={view === "preview"} backdrop={backdrop} onBackdrop={setBackdrop} before={input?.bytes} after={after} working={working} options={options} set={set} exp={exp} sends={SENDS.map((s) => ({ ...s, label: tr(s.label) }))} onSend={onSend} />
    </>
  );
}

/** The palette entries of Optimize: open, sample, preview or code, export and the hand-off, for the state the tool is in. */
function usePalette({ active, hasInput, ready, view, setView, loadFile, sample, exp, send }) {
  const lang = useLang();
  const live = useRef({});
  useEffect(() => {
    live.current = { exp, send };
  });
  useEffect(() => {
    if (!active) return undefined;
    return registerCommands("optimize", optimizeCommands({
      choose: () => pickFile(".svg,image/svg+xml", loadFile),
      sample,
      hasInput,
      ready,
      exp: { download: () => live.current.exp.download(), copy: () => live.current.exp.copy(), png: (n) => live.current.exp.png(n) },
      view,
      setView,
      send: (target) => live.current.send(target),
      lang,
    }));
  }, [active, hasInput, ready, view, setView, loadFile, sample, lang]);
}

export default function OptimizeView({ active = true }) {
  const { input, setInput, load, loadFile } = useInput();
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [view, setView] = useState("preview");
  const [backdrop, setBackdrop] = useState("light");
  const clean = useMemo(() => (input ? sanitizeSvg(input.text, { keepForeign: true }) : null), [input]);
  const result = useOptimized(clean, options);
  const exp = useExport(result.data || "", `${input?.name || "optimized"}.min`);
  const set = (patch) => setOptions((o) => ({ ...o, ...patch }));
  const send = (target) => handOff(target, { kind: "svg", text: result.data, name: `${input.name}.svg` });
  const sample = useCallback(() => load(sampleSvg(), "sample.svg"), [load]);
  const facts = factsOf(input, clean, result);
  usePalette({ active, hasInput: Boolean(input), ready: facts.ready, view, setView, loadFile, sample, exp, send });

  return (
    <>
      <Slots active={active} input={input} facts={facts} result={result} view={view} setView={setView} backdrop={backdrop} setBackdrop={setBackdrop} options={options} set={set} exp={exp} onFile={loadFile} onSend={send} />
      <Workspace scroll="none">
        {input ? (
          <Body clean={clean} data={result.data} error={result.error} view={view} backdrop={backdrop} onRestart={() => setInput(null)} />
        ) : (
          <EmptyView onFile={loadFile} onSample={sample} onText={(t) => load(t, "pasted.svg")} />
        )}
      </Workspace>
      <Toast note={exp.note} />
    </>
  );
}
