import { useRef, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { Ico } from "../icons.jsx";
import { clampSplit, splitForKey } from "./split.js";
import { ToolButton } from "./ui.jsx";
import useViewGestures from "./useViewGestures.js";
import { viewTransform } from "./view.js";


function Layer({ src, alt, style }) {
  return <img className="svg-layer" src={src} alt={alt} draggable="false" style={style} />;
}

function Zoom({ view, zoomBy, reset }) {
  return (
    <div className="svg-zoom" role="group" aria-label={tr("Zoom")}>
      <ToolButton icon="zoomout" label={tr("Zoom out")} tipPos="above" disabled={view.z <= 1} onClick={() => zoomBy(1 / 1.5)} />
      <ToolButton icon="fit" label={tr("Fit to view")} tipPos="above" onClick={reset} />
      <ToolButton icon="zoomin" label={tr("Zoom in")} tipPos="above" onClick={() => zoomBy(1.5)} />
    </div>
  );
}

/**
 * Two versions of one picture with a draggable divider: `before` on the left, `after` on the right (null while it is
 * still being made). Zoom and pan apply to both. `labels` = [left, right] name the sides; `names` are the image alts.
 */
export default function Compare({ before, after, backdrop, working, width, height, labels, names, handleLabel, workingLabel }) {
  const [split, setSplit] = useState(50);
  const box = useRef(null);
  const { view, zoomBy, reset, bind } = useViewGestures(box);
  const transform = { transform: viewTransform(view) };

  const moveSplit = (e) => {
    const r = box.current.getBoundingClientRect();
    setSplit(clampSplit(((e.clientX - r.left) / r.width) * 100));
  };
  const onHandleDown = (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    moveSplit(e);
  };
  const onHandleMove = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) moveSplit(e);
  };
  const onHandleKey = (e) => {
    const next = splitForKey(e.key, split, e.shiftKey);
    if (next === undefined) return;
    e.preventDefault();
    setSplit(next);
  };

  return (
    <div className="svg-stage">
      <div className="svg-frame" style={{ "--ratio": width / height }}>
        <div className="svg-compare" ref={box} data-zoomed={view.z > 1 ? "true" : undefined} data-backdrop={backdrop} {...bind}>
          {after ? <Layer src={after} alt={names[1]} style={transform} /> : null}
          <div className="svg-clip" style={{ clipPath: after ? `inset(0 ${100 - split}% 0 0)` : undefined }}>
            <Layer src={before} alt={names[0]} style={transform} />
          </div>
          <span className="svg-chip" data-side="start">{labels[0]}</span>
          {after ? <span className="svg-chip" data-side="end">{labels[1]}</span> : null}
          {after ? (
            <div
              className="svg-handle"
              style={{ left: `${split}%` }}
              role="slider"
              tabIndex={0}
              aria-label={handleLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(split)}
              onPointerDown={onHandleDown}
              onPointerMove={onHandleMove}
              onKeyDown={onHandleKey}
            >
              <span className="svg-handle-knob" aria-hidden="true">
                <Ico name="compare" size={16} />
              </span>
            </div>
          ) : null}
          {working ? (
            <div className="svg-working" role="status" aria-label={workingLabel}>
              <span />
            </div>
          ) : null}
        </div>
      </div>
      <Zoom view={view} zoomBy={zoomBy} reset={reset} />
    </div>
  );
}
