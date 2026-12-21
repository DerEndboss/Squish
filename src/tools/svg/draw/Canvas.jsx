import { useEffect, useRef, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { findNode } from "../doc/shapes.js";
import { selectionFrame } from "./geometry.js";
import { Frame, Marquee, NodeEditor, PencilDraft, PenDraft, SubFrames } from "./Overlay.jsx";
import { hitTargets, renderContent } from "./render.jsx";
import { docOf, effectiveView } from "./store.js";
import useCanvasInput from "./useCanvasInput.js";

function useSize(ref, dispatch) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) dispatch({ type: "size", size: { w: r.width, h: r.height } });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, dispatch]);
}

function Grid({ doc, grid, zoom, backdrop }) {
  let step = grid.size;
  while (step * zoom < 7) step *= 2;
  if (!grid.show) return null;
  return (
    <g pointerEvents="none" className="draw-grid" data-backdrop={backdrop}>
      <defs>
        <pattern id="draw-grid-pattern" width={step} height={step} patternUnits="userSpaceOnUse">
          <path d={`M${step} 0H0V${step}`} fill="none" strokeWidth={1.2 / zoom} />
        </pattern>
      </defs>
      <rect x="0" y="0" width={doc.width} height={doc.height} fill="url(#draw-grid-pattern)" />
    </g>
  );
}

function DraftOverlay({ draft, view }) {
  if (draft?.kind === "pen") return <PenDraft draft={draft} zoom={view.z} />;
  if (draft?.kind === "pencil") return <PencilDraft draft={draft} />;
  if (draft?.kind === "marquee") return <Marquee rect={draft.rect} />;
  return null;
}

function SelectionOverlay({ state, doc, view, coarse }) {
  const sel = state.sel.map((id) => findNode(doc.nodes, id)).filter(Boolean);
  if (state.tool === "node") {
    const path = sel.length === 1 && sel[0].type === "path" ? sel[0] : null;
    return path ? <NodeEditor path={path} nodeSel={state.nodeSel} zoom={view.z} coarse={coarse} /> : null;
  }
  const frame = selectionFrame(sel);
  const subFrames = sel.length > 1 ? sel.map((n) => selectionFrame([n])).filter(Boolean) : [];
  return (
    <>
      {subFrames.length ? <SubFrames frames={subFrames} /> : null}
      {frame ? <Frame frame={frame} zoom={view.z} coarse={coarse} /> : null}
    </>
  );
}

/** The drawing surface: renders the document, routes pointer input to the active tool, zooms and pans. */
export default function Canvas({ state, dispatch, active, backdrop }) {
  const host = useRef(null);
  const svgRef = useRef(null);
  const latest = useRef({});
  useSize(host, dispatch);
  const [coarse] = useState(() => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  const doc = docOf(state);
  const view = effectiveView(state);
  useEffect(() => {
    latest.current = { state, doc, view };
  });
  const input = useCanvasInput({ host, svgRef, dispatch, active, latest });

  return (
    <div ref={host} className="draw-canvas" data-tool={state.tool}>
      <svg ref={svgRef} className="draw-svg" role="application" aria-label={tr("Drawing canvas")} {...input}>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
          <rect className="draw-artboard" data-backdrop={backdrop} x="0" y="0" width={doc.width} height={doc.height} />
          {doc.background && doc.background !== "none" ? <rect x="0" y="0" width={doc.width} height={doc.height} fill={doc.background} pointerEvents="none" /> : null}
          <Grid doc={doc} grid={state.grid} zoom={view.z} backdrop={backdrop} />
          <g className="draw-content">{renderContent(doc)}</g>
          <g className="draw-hits">{hitTargets(doc.nodes, view.z)}</g>
          <rect className="draw-artboard-edge" x="0" y="0" width={doc.width} height={doc.height} pointerEvents="none" />
          <SelectionOverlay state={state} doc={doc} view={view} coarse={coarse} />
          <DraftOverlay draft={state.draft} view={view} />
        </g>
      </svg>
    </div>
  );
}
