import { useCallback, useEffect, useRef } from "react";
import { tr } from "../../../i18n/core.js";
import { attachGestures } from "../core/gestures.js";
import { useEditor } from "../core/useEditor.js";
import { LINE_HEIGHT, fontStack } from "../lib/annotate.js";
import { measureText } from "../lib/paint.js";
import { setText } from "../tools/annotate.js";

function TextEditor({ ed }) {
  const s = ed.s;
  const o = s?.objects?.find((x) => x.id === s.editing);
  const id = o?.id;
  const ref = useRef(null);

  useEffect(() => {
    if (!id) return undefined;
    const t = setTimeout(() => ref.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [id]);

  if (!o) return null;
  const z = ed.view.zoom;
  const lines = String(o.text).split("\n");
  const font = `${o.italic ? "italic " : ""}${o.bold ? 700 : 400} ${o.size}px ${fontStack(o.font)}`;
  const width = Math.max(o.size * 2, ...lines.map((l) => measureText(font, l))) + o.size * 0.6;
  return (
    <textarea
      ref={ref}
      className="ed-text-input"
      aria-label={tr("Text")}
      value={o.text}
      spellCheck="false"
      onChange={(e) => setText(ed, e.target.value)}
      style={{
        left: ed.view.x + o.x * z,
        top: ed.view.y + o.y * z,
        width: width * z,
        height: lines.length * o.size * LINE_HEIGHT * z,
        color: o.color,
        fontFamily: fontStack(o.font),
        fontSize: o.size * z,
        fontWeight: o.bold ? 700 : 400,
        fontStyle: o.italic ? "italic" : "normal",
        lineHeight: LINE_HEIGHT,
      }}
    />
  );
}

/** The canvas area: draws the document, takes pointer input, and hosts the in-place text editor. */
export default function Viewport({ ed, label }) {
  const snap = useEditor(ed);
  const wrap = useRef(null);
  const canvas = useRef(null);

  const measure = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    ed.setViewport(Math.round(r.width), Math.round(r.height), window.devicePixelRatio || 1);
  }, [ed]);

  useEffect(() => {
    const el = wrap.current;
    ed.attach(canvas.current);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    const theme = new MutationObserver(() => ed.renderSoon());
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const detach = attachGestures(ed, el);
    return () => {
      ro.disconnect();
      theme.disconnect();
      detach();
    };
  }, [ed, measure]);

  return (
    <div className="ed-viewport" ref={wrap} data-tool={snap.tool} data-busy={snap.busy ? "true" : undefined}>
      <canvas ref={canvas} className="ed-canvas" role="img" aria-label={label} aria-describedby="ed-status" />
      <TextEditor ed={ed} />
      {snap.busy ? (
        <div className="ed-busy" role="status">
          <span className="ed-spinner" aria-hidden="true" />
          {typeof snap.busy === "string" ? snap.busy : tr("Working…")}
        </div>
      ) : null}
    </div>
  );
}
