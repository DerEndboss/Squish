import { msg, tr } from "../../../../i18n/core.js";
import Button from "../../../../ui/Button.jsx";
import Slider from "../../../../ui/Slider.jsx";
import { FONTS } from "../../lib/annotate.js";
import { addAtCenter, apply, remove, selectedObject, setColor, setText, setTextStyle, startEdit } from "../../tools/annotate.js";
import ColorField from "../ColorField.jsx";
import ToolIcon from "../icons.jsx";
import PanelShell, { ApplyBar } from "./PanelShell.jsx";

const FONT_NAMES = { sans: msg("Sans"), display: msg("Display"), serif: msg("Serif"), mono: msg("Mono") };

function Style({ ed, t }) {
  return (
    <div className="ed-row" role="group" aria-label={tr("Text style")}>
      <button type="button" className="btn btn-secondary btn-icon ed-bold" aria-pressed={t.bold} aria-label={tr("Bold")} title={tr("Bold")} onClick={() => setTextStyle(ed, { bold: !t.bold })}>
        <ToolIcon name="bold" size={18} />
      </button>
      <button type="button" className="btn btn-secondary btn-icon" aria-pressed={t.italic} aria-label={tr("Italic")} title={tr("Italic")} onClick={() => setTextStyle(ed, { italic: !t.italic })}>
        <ToolIcon name="italic" size={18} />
      </button>
    </div>
  );
}

export default function TextPanel({ ed, snap }) {
  const t = ed.prefs.text;
  const s = ed.s;
  const sel = selectedObject(ed);
  const text = sel?.kind === "text" ? sel : null;
  const maxSize = Math.max(200, Math.round(Math.max(snap.width, snap.height) / 4));
  return (
    <PanelShell
      title={tr("Text")}
      hint={tr("Click the image to add text, then type. Drag it to move it, or the corner to resize.")}
      actions={
        <>
          <ApplyBar canApply={s.objects.length > 0} onApply={() => apply(ed)} />
          <Button variant="ghost" icon="trash" disabled={!sel} onClick={() => remove(ed)}>
            {tr("Delete")}
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="ed-text-value">
          {tr("Text")}
        </label>
        <textarea
          id="ed-text-value"
          className="input ed-textarea"
          rows={2}
          value={text ? text.text : ""}
          disabled={!text}
          placeholder={tr("Select a text to edit it here")}
          onFocus={() => text && startEdit(ed, text.id)}
          onChange={(e) => setText(ed, e.target.value)}
        />
        <Button variant="secondary" className="ed-self-start" icon="plus" onClick={() => addAtCenter(ed)}>
          {tr("Add text")}
        </Button>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="ed-font">
          {tr("Font")}
        </label>
        <select id="ed-font" className="input" value={t.font} onChange={(e) => setTextStyle(ed, { font: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {tr(FONT_NAMES[f.id])}
            </option>
          ))}
        </select>
      </div>
      <Slider label={tr("Size")} value={Math.min(t.size, maxSize)} min={8} max={maxSize} format={(v) => `${v} px`} onChange={(size) => setTextStyle(ed, { size })} />
      <Style ed={ed} t={t} />
      <ColorField label={tr("Color")} value={ed.prefs.color} onChange={(c) => setColor(ed, c)} />
    </PanelShell>
  );
}
