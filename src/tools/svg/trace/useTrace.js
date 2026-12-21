// The tracing hooks of the Trace mode: the source file, the debounced trace job and the preset previews.
import { useEffect, useState } from "react";
import { baseName, fileUrl } from "../shared/media.js";
import { MAX_TRACE_SIDE, PRESETS, presetParams } from "./params.js";
import { createTracer } from "./tracer.js";

const DEBOUNCE_MS = 260;
const THUMB_SIDE = 200;
let counter = 0;

export function makeSource(file) {
  counter += 1;
  return { file, key: `${file.name}:${file.size}:${file.lastModified}:${counter}`, name: baseName(file.name, "traced"), url: fileUrl(file) };
}

/** Traces the six preset thumbnails one after the other, once the main result is in. */
function useThumbs(source, ready) {
  const [tracer] = useState(createTracer);
  const [thumbs, setThumbs] = useState({ key: "", map: {} });
  useEffect(() => {
    if (!source || !ready) return undefined;
    let stop = false;
    (async () => {
      for (const preset of PRESETS) {
        if (stop) return;
        try {
          const r = await tracer.run(source.file, source.key, presetParams(preset.id), THUMB_SIDE);
          if (!stop) setThumbs((t) => ({ key: source.key, map: { ...(t.key === source.key ? t.map : {}), [preset.id]: r.svg } }));
        } catch {
          return;
        }
      }
    })();
    return () => {
      stop = true;
      tracer.cancel();
    };
  }, [source, ready, tracer]);
  useEffect(() => () => tracer.dispose(), [tracer]);
  return source && thumbs.key === source.key ? thumbs.map : {};
}

/** Starts and cancels the tracing jobs. Results are stored with the key they were made for, so stale ones are ignored. */
export function useTrace(source, params) {
  const [tracer] = useState(createTracer);
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const jobKey = source ? `${source.key}|${JSON.stringify(params)}` : "";

  useEffect(() => () => tracer.dispose(), [tracer]);
  useEffect(() => {
    if (!source) return undefined;
    const timer = setTimeout(() => {
      tracer.run(source.file, source.key, params, MAX_TRACE_SIDE).then(
        (r) => {
          setResult({ key: jobKey, sourceKey: source.key, ...r });
          setFailure(null);
        },
        (e) => {
          if (!e.cancelled) setFailure({ key: jobKey, message: e.message });
        },
      );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [source, params, jobKey, tracer]);

  const ready = Boolean(source && result && result.sourceKey === source.key);
  const thumbs = useThumbs(source, ready);
  const failed = failure && failure.key === jobKey ? failure : null;
  return { result: ready ? result : null, failure: failed, working: Boolean(source) && (!result || result.key !== jobKey) && !failed, thumbs };
}
