import { tr } from "../../../i18n/core.js";
import { ToolButton } from "../shared/ui.jsx";
import { TOOLS_LIST } from "./toollist.js";
import useScrollCue from "./useScrollCue.js";

// A thin rule after these tools groups the rail: selection, shapes, drawing, then the hand.
const GAP_AFTER = new Set(["node", "polygon", "text"]);

/** The tool rail at the left edge of the canvas: a column of icon buttons sized to the tools, with the name and key in a
 *  tooltip. On phones it lies down into a scrolling strip and fades at the edge that has more. */
export default function Rail({ tool, onTool }) {
  const ref = useScrollCue();
  return (
    <div className="draw-rail" ref={ref} role="toolbar" aria-label={tr("Drawing tools")} aria-orientation="vertical">
      {TOOLS_LIST.map((t) => (
        <span key={t.id} className="draw-rail-item" data-gap={GAP_AFTER.has(t.id) ? "true" : undefined}>
          <ToolButton className="draw-tool" icon={t.icon} size={20} label={tr(t.label)} shortcut={t.key} tipPos="right" pressed={tool === t.id} aria-keyshortcuts={t.key} onClick={() => onTool(t.id)} />
        </span>
      ))}
    </div>
  );
}
