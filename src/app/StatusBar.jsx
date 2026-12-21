import { version } from "../../package.json";
import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import Icon from "../ui/Icon.jsx";
import { useSlotRef } from "./slotsContext.js";

/** 28px bar (hidden below 60rem): the privacy promise on the left, what the tool reports in the middle (slot), the
 *  version and the licenses on the right. */
export default function StatusBar({ onAbout }) {
  useLang();
  const centre = useSlotRef("status");
  return (
    <footer className="statusbar">
      <span className="status-privacy">
        <Icon name="lock" size={14} />
        {tr("Nothing leaves your device")}
      </span>
      <div className="status-centre" ref={centre} />
      <span className="status-end">
        <button type="button" className="status-link" onClick={onAbout}>
          {`v${version}`}
        </button>
        <a className="status-link" href="./third-party-notices.txt" target="_blank" rel="noopener">
          {tr("Licenses")}
        </a>
      </span>
    </footer>
  );
}
