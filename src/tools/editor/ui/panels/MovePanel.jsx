import { num, tr } from "../../../../i18n/core.js";
import Button from "../../../../ui/Button.jsx";
import PanelShell from "./PanelShell.jsx";

export default function MovePanel({ ed, snap }) {
  const mp = (snap.width * snap.height) / 1e6;
  return (
    <PanelShell title={tr("Move")} hint={tr("Drag to move around. Scroll, pinch or use + and - to zoom.")}>
      <dl className="ed-facts">
        <div>
          <dt>{tr("Size")}</dt>
          <dd className="num">{tr("{w} × {h} px", { w: num(snap.width), h: num(snap.height) })}</dd>
        </div>
        <div>
          <dt>{tr("Megapixels")}</dt>
          <dd className="num">{num(mp, { maximumFractionDigits: 1 })}</dd>
        </div>
        <div>
          <dt>{tr("Undo steps")}</dt>
          <dd className="num">{num(ed.history.depth)}</dd>
        </div>
      </dl>
      <div className="ed-grid">
        <Button variant="secondary" onClick={() => ed.fit()}>
          {tr("Fit to screen")}
        </Button>
        <Button variant="secondary" onClick={() => ed.zoomTo(1)}>
          {tr("Actual size")}
        </Button>
      </div>
      <p className="ed-hint">{tr("Pick a tool in the rail to start.")}</p>
    </PanelShell>
  );
}
