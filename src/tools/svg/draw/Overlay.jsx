// Selection frame, handles, node editing, pen and pencil drafts, marquee. Drawn in artboard units, sized by 1/zoom so
// they stay the same size on screen. Handles get a bigger invisible hit area for fingers.
import { HANDLES, handleHit } from "./geometry.js";
import { subsToD } from "../doc/path.js";

const CURSORS = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" };

function Handle({ name, at, size, hit }) {
  return (
    <g data-handle={name} style={{ cursor: CURSORS[name] }}>
      <rect x={at.x - hit / 2} y={at.y - hit / 2} width={hit} height={hit} className="ov-hit" data-handle={name} />
      <rect x={at.x - size / 2} y={at.y - size / 2} width={size} height={size} className="ov-handle" data-handle={name} />
    </g>
  );
}

export function Frame({ frame, zoom, coarse }) {
  const k = 1 / zoom;
  const size = (coarse ? 13 : 9) * k;
  const hit = handleHit(frame.box, zoom, coarse) * k;
  const rot = frame.rotateHandle((coarse ? 36 : 26) * k);
  const top = frame.handles.n;
  const points = frame.corners.map((c) => `${c.x},${c.y}`).join(" ");
  return (
    <g className="ov-frame-group">
      <polygon points={points} className="ov-frame" pointerEvents="none" />
      <line x1={top.x} y1={top.y} x2={rot.x} y2={rot.y} className="ov-frame" pointerEvents="none" />
      {HANDLES.map((h) => (
        <Handle key={h} name={h} at={frame.handles[h]} size={size} hit={hit} />
      ))}
      <g data-handle="rot" style={{ cursor: "grab" }}>
        <circle cx={rot.x} cy={rot.y} r={hit / 2} className="ov-hit" data-handle="rot" />
        <circle cx={rot.x} cy={rot.y} r={size * 0.62} className="ov-handle" data-handle="rot" />
      </g>
    </g>
  );
}

export function SubFrames({ frames }) {
  return frames.map((f, i) => <polygon key={i} points={f.corners.map((c) => `${c.x},${c.y}`).join(" ")} className="ov-sub" pointerEvents="none" />);
}

export function NodeEditor({ path, nodeSel, zoom, coarse }) {
  const k = 1 / zoom;
  const size = (coarse ? 12 : 8) * k;
  const hit = (coarse ? 40 : 18) * k;
  const showAll = path.subs.reduce((n, s) => n + s.nodes.length, 0) <= 40;
  return (
    <g className="ov-nodes">
      <path d={subsToD(path.subs, 4)} className="ov-frame" fill="none" pointerEvents="none" />
      {path.subs.map((sub, si) =>
        sub.nodes.map((n, ni) => {
          const key = `${si}:${ni}`;
          const picked = nodeSel.includes(key);
          const ctrls = showAll || picked;
          return (
            <g key={key}>
              {ctrls && n.ix !== null ? <Ctrl n={n} which="in" id={`${key}:in`} size={size} hit={hit} /> : null}
              {ctrls && n.ox !== null ? <Ctrl n={n} which="out" id={`${key}:out`} size={size} hit={hit} /> : null}
              <rect x={n.x - hit / 2} y={n.y - hit / 2} width={hit} height={hit} className="ov-hit" data-node={key} />
              <rect x={n.x - size / 2} y={n.y - size / 2} width={size} height={size} className={picked ? "ov-handle ov-picked" : "ov-handle"} data-node={key} />
            </g>
          );
        }),
      )}
    </g>
  );
}

function Ctrl({ n, which, id, size, hit }) {
  const x = which === "in" ? n.ix : n.ox;
  const y = which === "in" ? n.iy : n.oy;
  return (
    <g>
      <line x1={n.x} y1={n.y} x2={x} y2={y} className="ov-ctrl-line" pointerEvents="none" />
      <circle cx={x} cy={y} r={hit / 2} className="ov-hit" data-ctrl={id} />
      <circle cx={x} cy={y} r={size * 0.55} className="ov-ctrl" data-ctrl={id} />
    </g>
  );
}

export function PenDraft({ draft, zoom }) {
  const k = 1 / zoom;
  const nodes = draft.nodes;
  if (!nodes.length) return null;
  const last = nodes.at(-1);
  const rubber = draft.cursor ? [...nodes, { x: draft.cursor.x, y: draft.cursor.y, ix: null, iy: null, ox: null, oy: null }] : nodes;
  return (
    <g pointerEvents="none">
      <path d={subsToD([{ nodes, closed: false }], 4)} className="ov-draft" fill="none" />
      {draft.cursor ? <path d={subsToD([{ nodes: [last, rubber.at(-1)], closed: false }], 4)} className="ov-draft ov-dash" fill="none" /> : null}
      {nodes.map((n, i) => (
        <g key={i}>
          {n.ox !== null ? <line x1={n.x} y1={n.y} x2={n.ox} y2={n.oy} className="ov-ctrl-line" /> : null}
          {n.ix !== null ? <line x1={n.x} y1={n.y} x2={n.ix} y2={n.iy} className="ov-ctrl-line" /> : null}
          <rect x={n.x - 4 * k} y={n.y - 4 * k} width={8 * k} height={8 * k} className={i === 0 ? "ov-handle ov-picked" : "ov-handle"} />
        </g>
      ))}
    </g>
  );
}

export function PencilDraft({ draft }) {
  return <polyline points={draft.pts.map((p) => `${p.x},${p.y}`).join(" ")} className="ov-draft" fill="none" pointerEvents="none" />;
}

export function Marquee({ rect }) {
  return <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} className="ov-marquee" pointerEvents="none" />;
}
