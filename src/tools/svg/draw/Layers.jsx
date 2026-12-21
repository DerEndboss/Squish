import { useRef, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { Ico } from "../icons.jsx";
import { ToolButton } from "../shared/ui.jsx";
import { LABELS } from "../doc/shapes.js";
import { moveNode } from "../doc/ops.js";
import { dropWhere, layerRows } from "./layerlogic.js";
import { docOf } from "./store.js";

const TYPE_ICON = { rect: "rect", ellipse: "ellipse", path: "pen", text: "text", group: "group", raw: "image" };

function RowName({ node, editing, onDone }) {
  const [text, setText] = useState(node.name || "");
  if (!editing) return <span className="draw-layer-name">{node.name || tr(LABELS[node.type])}</span>;
  return (
    <input
      className="input draw-layer-input"
      value={text}
      autoFocus
      aria-label={tr("Layer name")}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onDone(text.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter") onDone(text.trim());
        if (e.key === "Escape") onDone(null);
      }}
    />
  );
}

function Chevron({ node, collapsed, onToggle }) {
  if (node.type !== "group") return <span className="draw-chev-gap" />;
  return (
    <button type="button" className="draw-chev" aria-label={collapsed ? tr("Expand group") : tr("Collapse group")} aria-expanded={!collapsed} data-collapsed={collapsed ? "true" : undefined} onClick={() => onToggle(node.id)}>
      <Ico name="down" size={16} />
    </button>
  );
}

function Toggle({ on, onLabel, offLabel, onIcon, offIcon, onClick }) {
  return <ToolButton tip={false} className="draw-mini" icon={on ? onIcon : offIcon} label={on ? onLabel : offLabel} pressed={Boolean(on)} onClick={onClick} />;
}

function LayerRow({ node, depth, mark, state, collapsed, editing, dragging, cmds, onSelect, onToggleGroup, onEdit, grip }) {
  const selected = state.sel.includes(node.id);
  return (
    <li
      className="draw-layer"
      data-layer={node.id}
      data-group={node.type === "group" ? "1" : undefined}
      data-selected={selected ? "true" : undefined}
      data-dim={node.hidden ? "true" : undefined}
      data-drop={mark || undefined}
      data-dragging={dragging ? "true" : undefined}
      style={{ paddingLeft: `${depth * 16}px` }}
    >
      <button type="button" className="draw-grip" aria-label={tr("Drag to reorder")} onPointerDown={(e) => grip.down(e, node.id)} onPointerMove={grip.move} onPointerUp={grip.up} onPointerCancel={grip.cancel}>
        <Ico name="grip" size={16} />
      </button>
      <Chevron node={node} collapsed={collapsed} onToggle={onToggleGroup} />
      <button type="button" className="draw-layer-main" onClick={(e) => onSelect(e, node.id)} onDoubleClick={() => onEdit(node.id)} aria-pressed={selected}>
        <Ico name={TYPE_ICON[node.type] || "rect"} size={18} />
        <RowName
          node={node}
          editing={editing}
          onDone={(name) => {
            onEdit(null);
            if (name !== null && name !== node.name) cmds.rename(node.id, name);
          }}
        />
      </button>
      <Toggle on={node.hidden} onLabel={tr("Show layer")} offLabel={tr("Hide layer")} onIcon="eyeoff" offIcon="eye" onClick={() => cmds.toggle([node.id], "hidden")} />
      <Toggle on={node.locked} onLabel={tr("Unlock layer")} offLabel={tr("Lock layer")} onIcon="lock" offIcon="unlock" onClick={() => cmds.toggle([node.id], "locked")} />
    </li>
  );
}

export default function Layers({ state, dispatch, cmds }) {
  const doc = docOf(state);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [drag, setDrag] = useState(null);
  const list = useRef(null);
  const rows = layerRows(doc.nodes, collapsed);

  const select = (e, id) => {
    const sel = state.sel;
    const ids = e.shiftKey || e.ctrlKey || e.metaKey ? (sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]) : [id];
    dispatch({ type: "select", ids });
  };
  const toggleGroup = (id) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const targetAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-layer]");
    if (!el || !list.current?.contains(el)) return null;
    const id = el.getAttribute("data-layer");
    return { id, where: dropWhere(e.clientY, el.getBoundingClientRect(), el.getAttribute("data-group") === "1") };
  };
  const onGripDown = (e, id) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id, target: null });
  };
  const onGripMove = (e) => {
    if (drag) setDrag({ ...drag, target: targetAt(e) });
  };
  const onGripUp = (e) => {
    const t = drag?.target || targetAt(e);
    if (drag && t && t.id !== drag.id) dispatch({ type: "commit", doc: { ...doc, nodes: moveNode(doc.nodes, drag.id, t.id, t.where) } });
    setDrag(null);
  };

  if (!rows.length) return <p className="draw-empty-note">{tr("Nothing here yet. Draw a shape and it shows up as a layer.")}</p>;
  return (
    <ul className="draw-layers" ref={list} aria-label={tr("Layers")}>
      {rows.map(({ node, depth }) => {
        const mark = drag?.target?.id === node.id ? drag.target.where : null;
        return (
          <LayerRow
            key={node.id}
            node={node}
            depth={depth}
            mark={mark}
            state={state}
            collapsed={collapsed.has(node.id)}
            editing={editing === node.id}
            dragging={drag?.id === node.id}
            cmds={cmds}
            onSelect={select}
            onToggleGroup={toggleGroup}
            onEdit={setEditing}
            grip={{ down: onGripDown, move: onGripMove, up: onGripUp, cancel: () => setDrag(null) }}
          />
        );
      })}
    </ul>
  );
}
