import { tr } from "../../../../i18n/core.js";
import Segmented from "../../../../ui/Segmented.jsx";
import Slider from "../../../../ui/Slider.jsx";
import ColorField from "../ColorField.jsx";
import PanelShell from "./PanelShell.jsx";

export default function DrawPanel({ ed, snap }) {
  const d = ed.prefs.draw;
  const maxSize = Math.max(100, Math.round(Math.max(snap.width, snap.height) / 6));
  const set = (patch) => ed.setPref("draw", patch);
  return (
    <PanelShell title={tr("Draw")} hint={tr("Paint on the image. Each stroke is one undo step. Alt-click picks a color from the image.")}>
      <Segmented
        fill
        label={tr("Brush or eraser")}
        options={[
          { id: "brush", label: tr("Brush") },
          { id: "eraser", label: tr("Eraser") },
        ]}
        value={d.erase ? "eraser" : "brush"}
        onChange={(id) => set({ erase: id === "eraser" })}
      />
      <Slider label={tr("Size")} value={Math.min(d.size, maxSize)} min={1} max={maxSize} format={(v) => `${v} px`} onChange={(size) => set({ size })} />
      <Slider label={tr("Opacity")} value={Math.round(d.opacity * 100)} min={5} max={100} format={(v) => `${v}%`} onChange={(v) => set({ opacity: v / 100 })} />
      {d.erase ? (
        <p className="ed-hint">{tr("The eraser makes pixels transparent.")}</p>
      ) : (
        <ColorField label={tr("Color")} value={ed.prefs.color} onChange={(c) => ed.setColor(c)} />
      )}
    </PanelShell>
  );
}
