import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { registerCommands } from "../../../app/commands.js";
import { Workspace, StatusInfo, ToolTitle, TopbarActions, TopbarPrimary } from "../../../app/slots.jsx";
import { formatBytes, formatDimensions } from "../../../engine/format.js";
import { msg, tr } from "../../../i18n/core.js";
import { useLang } from "../../../i18n/index.js";
import Button from "../../../ui/Button.jsx";
import { handOff, subscribe } from "../bus.js";
import { Ico } from "../icons.jsx";
import Compare from "../shared/Compare.jsx";
import { traceCommands } from "../shared/commands.js";
import { svgUrl } from "../shared/media.js";
import { pickFile } from "../shared/pick.js";
import { Intake, PickFile, ToolButton, Toast } from "../shared/ui.jsx";
import useExport from "../shared/useExport.js";
import { DEFAULT_PRESET, presetParams } from "./params.js";
import { makeSample } from "./sample.js";
import TraceInspector from "./TraceInspector.jsx";
import { makeSource, useTrace } from "./useTrace.js";

const SENDS = [
  { id: "optimize", label: msg("Send to Optimize"), icon: "sparkle" },
  { id: "draw", label: msg("Send to Draw"), icon: "pen" },
];

function Failure({ onOpen }) {
  return (
    <div className="svg-error" role="alert">
      <Ico name="alert" size={24} className="svg-error-icon" />
      <h2>{tr("This image could not be traced")}</h2>
      <p>{tr("The file may be damaged or in a format this browser cannot open. Try a PNG or JPEG.")}</p>
      <PickFile accept="image/*" onFile={onOpen} label={tr("Choose another image")} />
    </div>
  );
}

function Waiting() {
  return (
    <div className="svg-stage svg-stage-wait" role="status">
      <div className="svg-skel" aria-hidden="true" />
      <p className="svg-wait-tag">
        <span className="svg-spinner" aria-hidden="true" />
        {tr("Tracing your image…")}
      </p>
    </div>
  );
}

function Preview({ source, shown, working, failure, backdrop, onOpen }) {
  if (failure) return <Failure onOpen={onOpen} />;
  if (!shown) return <Waiting />;
  return (
    <Compare
      before={source.url}
      after={svgUrl(shown.svg)}
      backdrop={backdrop}
      working={working}
      width={shown.width}
      height={shown.height}
      labels={[tr("Original"), tr("SVG")]}
      names={[tr("Your original image"), tr("The traced SVG")]}
      handleLabel={tr("Compare original and SVG")}
      workingLabel={tr("Tracing")}
    />
  );
}

function Actions({ active, exp, ready, onOpen }) {
  return (
    <>
      <TopbarActions active={active}>
        <ToolButton icon="copy" label={tr("Copy SVG code")} text={tr("Copy")} disabled={!ready} onClick={exp.copy} />
        <PickFile iconOnly text={tr("Open")} accept="image/*" onFile={onOpen} label={tr("Open another image")} />
      </TopbarActions>
      <TopbarPrimary active={active}>
        <Button variant="primary" icon="download" disabled={!ready} onClick={exp.download}>
          {tr("Download SVG")}
        </Button>
      </TopbarPrimary>
    </>
  );
}

function Status({ active, shown, svgBytes }) {
  return (
    <StatusInfo active={active && Boolean(shown)}>
      {shown ? <span>{formatDimensions(shown.width, shown.height)} px</span> : null}
      <span>{formatBytes(svgBytes)} SVG</span>
    </StatusInfo>
  );
}

function Welcome({ onFile, onSample, loading }) {
  return (
    <Intake
      title={tr("Turn any picture into a clean SVG")}
      text={tr("Works with PNG, JPEG, WebP, AVIF, GIF and BMP. Start from a preset for logos, illustrations, photos or line art.")}
      openLabel={tr("Choose an image")}
      accept="image/*"
      onFile={onFile}
      hints={[tr("Drop an image anywhere on the page"), tr("Paste one from the clipboard")]}
    >
      <Button variant="ghost" size="lg" icon="sparkle" onClick={onSample} disabled={loading}>
        {tr("Try a sample")}
      </Button>
    </Intake>
  );
}

/** The picture being traced, and the ways one arrives: a picked file, a hand-off from Convert, the sample. */
function useSource() {
  const [source, setSource] = useState(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const open = useCallback((file) => setSource(makeSource(file)), []);
  useEffect(
    () =>
      subscribe("trace", (payload) => {
        if (payload.kind === "files" && payload.files[0]) open(payload.files[0]);
      }),
    [open],
  );
  const sample = async () => {
    setLoadingSample(true);
    try {
      open(await makeSample());
    } finally {
      setLoadingSample(false);
    }
  };
  return { source, open, sample, loadingSample };
}

/** What the exports and the bars need to know about the current trace. */
function factsOf(source, shown, working) {
  return { name: source ? source.name : "traced", svg: shown ? shown.svg : "", bytes: shown ? new Blob([shown.svg]).size : 0, ready: Boolean(shown) && !working };
}

/** The palette entries of Trace: open, sample, the styles, export and hand-offs for the state the tool is in. */
function usePalette({ active, source, ready, open, sample, setParams, exp, send }) {
  const lang = useLang();
  const live = useRef({});
  useEffect(() => {
    live.current = { exp, send, sample };
  });
  const hasSource = Boolean(source);
  useEffect(() => {
    if (!active) return undefined;
    return registerCommands("trace", traceCommands({
      choose: () => pickFile("image/*", open),
      sample: () => live.current.sample(),
      hasSource,
      ready,
      exp: { download: () => live.current.exp.download(), copy: () => live.current.exp.copy(), png: (n) => live.current.exp.png(n) },
      setPreset: (id) => setParams(presetParams(id)),
      send: (target) => live.current.send(target),
      lang,
    }));
  }, [active, hasSource, ready, open, setParams, lang]);
}

export default function TraceView({ active = true }) {
  const { source, open, sample, loadingSample } = useSource();
  const [params, setParams] = useState(() => presetParams(DEFAULT_PRESET));
  const [backdrop, setBackdrop] = useState("light");
  const trace = useTrace(source, params);
  const shown = trace.result;
  const facts = useMemo(() => factsOf(source, shown, trace.working), [source, shown, trace.working]);
  const exp = useExport(facts.svg, facts.name);
  const send = (target) => handOff(target, { kind: "svg", text: facts.svg, name: `${facts.name}.svg` });
  const here = active && Boolean(source);
  usePalette({ active, source, ready: facts.ready, open, sample, setParams, exp, send });

  return (
    <>
      <ToolTitle file={source?.file.name} active={active} />
      <Actions active={here} exp={exp} ready={facts.ready} onOpen={open} />
      <Status active={here} shown={shown} svgBytes={facts.bytes} />
      <TraceInspector active={active} source={source} params={params} setParams={setParams} trace={trace} exp={exp} svgBytes={facts.bytes} backdrop={backdrop} onBackdrop={setBackdrop} sends={SENDS.map((s) => ({ ...s, label: tr(s.label) }))} onSend={send} />
      <Workspace scroll="none">
        {source ? <Preview source={source} shown={shown} working={trace.working} failure={trace.failure} backdrop={backdrop} onOpen={open} /> : <Welcome onFile={open} onSample={sample} loading={loadingSample} />}
      </Workspace>
      <Toast note={exp.note} />
    </>
  );
}
