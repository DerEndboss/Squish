import { useState } from "react";
import { TopbarActions, TopbarPrimary } from "../../../app/slots.jsx";
import { tr } from "../../../i18n/core.js";
import Button from "../../../ui/Button.jsx";
import { MenuItem, PickFile, Popover, ToolButton } from "../shared/ui.jsx";
import { SHORTCUT_HELP } from "./shortcuts.js";

function Sep() {
  return <span className="draw-sep draw-opt" aria-hidden="true" />;
}

function HelpList({ onBack }) {
  return (
    <div className="draw-help">
      <MenuItem icon="chevron" onClick={onBack} className="draw-help-back">
        {tr("Back")}
      </MenuItem>
      <p className="field-hint">{tr("Touch: drag to draw, pinch to zoom, two fingers to move around.")}</p>
      {SHORTCUT_HELP.map((g) => (
        <section key={g.group}>
          <h3 className="draw-help-title">{tr(g.group)}</h3>
          <dl>
            {g.items.map(([keys, what]) => (
              <div key={keys + what}>
                <dt>
                  <kbd>{tr(keys)}</kbd>
                </dt>
                <dd>{tr(what)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function MenuList({ close, exp, onNew, onOptimize, onHelp }) {
  const run = (fn) => () => {
    close();
    fn();
  };
  return (
    <div className="draw-menu">
      <MenuItem icon="plus" onClick={run(onNew)}>
        {tr("New document")}
      </MenuItem>
      <div className="svg-menu-rule" />
      <MenuItem icon="copy" onClick={run(exp.copy)}>
        {tr("Copy SVG code")}
      </MenuItem>
      {["1", "2", "4"].map((n) => (
        <MenuItem key={n} icon="image" disabled={exp.busy} onClick={run(() => exp.png(n))}>
          {tr("Download PNG at {n}×", { n })}
        </MenuItem>
      ))}
      <MenuItem icon="zip" onClick={run(onOptimize)}>
        {tr("Shrink in Optimize")}
      </MenuItem>
      <div className="svg-menu-rule" />
      <MenuItem icon="help" onClick={onHelp}>
        {tr("Shortcuts and help")}
      </MenuItem>
    </div>
  );
}

/** The document menu: new document, export extras and the shortcut list (one panel that swaps its content). */
function DocPanel({ close, ...rest }) {
  const [help, setHelp] = useState(false);
  return help ? <HelpList onBack={() => setHelp(false)} /> : <MenuList close={close} {...rest} onHelp={() => setHelp(true)} />;
}

const menuButton = ({ toggle, props }) => <ToolButton icon="more" onClick={toggle} {...props} />;

/** Everything Draw puts into the top bar: undo and redo, zoom, grid, Open SVG, the menu, and Export SVG as the primary. */
export default function DrawBar({ active, cmds, canUndo, canRedo, zoom, grid, onGrid, onOpen, exp, onNew, onOptimize }) {
  return (
    <>
      <TopbarActions active={active}>
        <ToolButton icon="undo" label={tr("Undo")} shortcut="Ctrl+Z" disabled={!canUndo} onClick={cmds.undo} />
        <ToolButton icon="redo" label={tr("Redo")} shortcut="Ctrl+Shift+Z" disabled={!canRedo} onClick={cmds.redo} />
        <Sep />
        <ToolButton className="draw-opt" icon="zoomout" label={tr("Zoom out")} shortcut="-" onClick={() => cmds.zoom(1 / 1.25)} />
        <button type="button" className="draw-zoomval num" data-tip={tr("Actual size")} data-key="Ctrl+1" aria-label={tr("Zoom {percent}%. Click for actual size", { percent: Math.round(zoom * 100) })} onClick={cmds.actualSize}>
          {Math.round(zoom * 100)}%
        </button>
        <ToolButton className="draw-opt" icon="zoomin" label={tr("Zoom in")} shortcut="+" onClick={() => cmds.zoom(1.25)} />
        <ToolButton icon="fit" label={tr("Fit to screen")} shortcut="Ctrl+0" onClick={cmds.fit} />
        <Sep />
        <ToolButton className="draw-opt" icon="grid" label={tr("Show the grid")} pressed={grid.show} onClick={() => onGrid({ show: !grid.show })} />
        <ToolButton className="draw-opt" icon="magnet" label={tr("Snap to the grid")} pressed={grid.snap} onClick={() => onGrid({ snap: !grid.snap })} />
        <Sep />
        <PickFile iconOnly accept=".svg,image/svg+xml" onFile={onOpen} label={tr("Open an SVG file")} />
        <Popover label={tr("Document")} button={menuButton} width={320}>
          {({ close }) => <DocPanel close={close} exp={exp} onNew={onNew} onOptimize={onOptimize} />}
        </Popover>
      </TopbarActions>
      <TopbarPrimary active={active}>
        <Button variant="primary" icon="download" onClick={exp.download}>
          {tr("Export SVG")}
        </Button>
      </TopbarPrimary>
    </>
  );
}
