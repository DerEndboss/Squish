import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tr, trn } from "../../i18n/core.js";
import { useLang } from "../../i18n/index.js";
import { onPending, takePending } from "../../shared/handoff.js";
import { saveBlob } from "../../shared/download.js";
import { isImageFile, useGlobalIntake } from "../../shared/intake.js";
import { useCommands } from "../../app/commands.js";
import { Inspector, ToolTitle, TopbarActions, TopbarPrimary, Workspace } from "../../app/slots.jsx";
import Button from "../../ui/Button.jsx";
import CompareDialog from "./CompareDialog.jsx";
import ConvertInspector from "./ConvertInspector.jsx";
import DownloadButton from "./DownloadButton.jsx";
import Empty from "./Empty.jsx";
import FileTable from "./FileTable.jsx";
import Summary from "./Summary.jsx";
import Toolbar from "./Toolbar.jsx";
import { convertCommands } from "./commands.js";
import { compareData, downloadAll, downloadRow, release, sendRow } from "./actions.js";
import { displayName } from "./labels.js";
import { engineOptions, loadSettings, saveSettings } from "./settings.js";
import useConvertShortcuts from "./shortcuts.js";
import { sharedStore, useConvertState } from "./store.js";
import { summaryModel } from "./summary.js";
import "./convert.css";

const ACCEPT = "image/*,.heic,.heif,.avif,.tif,.tiff,.ico,.svg";
const APPLY_DELAY = 300;

function useSettings(store) {
  const [settings, setSettings] = useState(loadSettings);
  const set = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);
  useEffect(() => saveSettings(settings), [settings]);
  const options = useMemo(() => engineOptions(settings), [settings]);
  useEffect(() => {
    // the first options start the work at once; later changes wait a moment so a dragged slider does not queue every step
    if (!store.getState().options) {
      store.setOptions(options);
      return undefined;
    }
    const timer = setTimeout(() => store.setOptions(options), APPLY_DELAY);
    return () => clearTimeout(timer);
  }, [store, options]);
  return [settings, set];
}

function useIncoming(store) {
  const add = useCallback((files) => store.addFiles(files), [store]);
  const [dragging, setDragging] = useState(false);
  useGlobalIntake({ onFiles: add, onDragChange: setDragging });
  useEffect(() => {
    const waiting = takePending("convert");
    if (waiting.length) add(waiting);
    return onPending("convert", add);
  }, [add]);
  return [add, dragging];
}

/** The file picker: one hidden input for the whole tool (toolbar, empty state and Ctrl+O all open it). */
function usePicker(add) {
  const input = useRef(null);
  const choose = useCallback(() => input.current?.click(), []);
  const onPick = (e) => {
    add([...e.target.files].filter(isImageFile));
    e.target.value = "";
  };
  const element = <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={onPick} data-testid="file-input" />;
  return [choose, element];
}

/** Over a list the whole window says "drop here"; an empty page is itself the drop zone and reacts on its own. */
function DropOverlay({ active }) {
  if (!active) return null;
  return (
    <div className="cv-drop" aria-hidden="true">
      <p>{tr("Drop images or folders to add them")}</p>
    </div>
  );
}

/** What the top bar names next to "Convert": the file, or the count when there are several (never "No file open" over a list). */
const titleOf = (rows) => (rows.length <= 1 ? (rows[0] ? displayName(rows[0]) : null) : trn(rows.length, "{n} image", "{n} images", { n: rows.length }));

function Slots({ rows, model, settings, set, onDownload, onCompare }) {
  const only = rows.length === 1 && rows[0].status === "done" ? rows[0] : null;
  return (
    <>
      <ToolTitle file={titleOf(rows)} />
      <TopbarActions>
        {only ? (
          <Button size="sm" variant="ghost" icon="compare" onClick={() => onCompare(only)}>
            {tr("Compare")}
          </Button>
        ) : null}
      </TopbarActions>
      <TopbarPrimary>{rows.length ? <DownloadButton single={model.single} ready={model.canDownload} onDownload={onDownload} /> : null}</TopbarPrimary>
      <Inspector>
        <ConvertInspector settings={settings} set={set} rows={rows} />
      </Inspector>
    </>
  );
}

export default function Tool({ store: injected }) {
  const store = injected || sharedStore();
  const { rows } = useConvertState(store);
  const [settings, set] = useSettings(store);
  const [add, dragging] = useIncoming(store);
  const [choose, picker] = usePicker(add);
  const [compare, setCompare] = useState(null);
  const model = summaryModel(rows);
  const download = useCallback(() => downloadAll(rows), [rows]);
  useConvertShortcuts({ enabled: !compare, canDownload: model.canDownload, onOpen: choose, onDownload: download });
  const lang = useLang();
  const palette = useMemo(
    () => convertCommands({ choose, download, clear: store.clear, hasRows: rows.length > 0, canDownload: model.canDownload, single: model.single, lang }),
    [choose, download, store, rows.length, model.canDownload, model.single, lang],
  );
  useCommands("convert", palette);
  const openCompare = useCallback((row) => setCompare(compareData(row)), []);
  const closeCompare = () => {
    release(compare);
    setCompare(null);
  };
  const actions = useMemo(() => ({ onCompare: openCompare, onDownload: downloadRow, onSend: sendRow, onRemove: store.remove }), [openCompare, store]);
  return (
    <>
      <Workspace className="cv-workspace" aria-busy={model.idle ? undefined : true}>
        {rows.length === 0 ? (
          <Empty onChoose={choose} dragging={dragging} />
        ) : (
          <>
            <div className="cv-bar">
              <Toolbar onAdd={choose} onClear={store.clear} />
              <Summary rows={rows} />
            </div>
            <FileTable rows={rows} actions={actions} />
          </>
        )}
      </Workspace>
      <Slots rows={rows} model={model} settings={settings} set={set} onDownload={download} onCompare={openCompare} />
      {picker}
      <DropOverlay active={dragging && rows.length > 0} />
      {compare ? <CompareDialog data={compare} onClose={closeCompare} onDownload={() => saveBlob(compare.blob, compare.name)} /> : null}
    </>
  );
}
