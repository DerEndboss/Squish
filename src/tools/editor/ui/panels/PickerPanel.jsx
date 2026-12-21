import { tr } from "../../../../i18n/core.js";
import Button from "../../../../ui/Button.jsx";
import { readableOn } from "../../lib/colors.js";
import { adoptColor } from "../../tools/picker.js";
import PanelShell from "./PanelShell.jsx";

export default function PickerPanel({ ed }) {
  const s = ed.s;
  const copy = () => navigator.clipboard?.writeText(s.color).catch(() => {});
  return (
    <PanelShell title={tr("Color picker")} hint={tr("Click or tap the image to read the color under the pointer.")}>
      <div className="ed-sample" style={s.color ? { "--sample": s.color, "--on-sample": readableOn(s.color) } : undefined} data-empty={s.color ? undefined : "true"}>
        {s.color ? <span className="num">{s.color}</span> : <span>{tr("No color yet")}</span>}
      </div>
      {s.rgb ? (
        <dl className="ed-facts">
          <div>
            <dt>{tr("RGB")}</dt>
            <dd className="num">{`${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b}`}</dd>
          </div>
          <div>
            <dt>{tr("Position")}</dt>
            <dd className="num">{`${s.at.x}, ${s.at.y}`}</dd>
          </div>
        </dl>
      ) : null}
      <div className="ed-row ed-wrap">
        <Button variant="secondary" icon="check" disabled={!s.color} onClick={() => adoptColor(ed)}>
          {tr("Use for drawing")}
        </Button>
        {navigator.clipboard?.writeText ? (
          <Button variant="ghost" icon="copy" disabled={!s.color} onClick={copy}>
            {tr("Copy hex")}
          </Button>
        ) : null}
      </div>
      <p className="ed-hint">{tr("The color is used by the brush, shapes and text.")}</p>
    </PanelShell>
  );
}
