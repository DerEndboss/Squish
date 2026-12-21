import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { GROUPS, TOOLS } from "../tools/registry.js";
import Icon from "../ui/Icon.jsx";
import InstallButton from "./InstallButton.jsx";
import LangSelect from "./LangSelect.jsx";
import Mark from "./Mark.jsx";
import { formatKeys } from "./shortcuts.js";
import ThemeToggle from "./ThemeToggle.jsx";

/** Language, theme, install and About as sidebar rows. The same rows fill the phone menu in the top bar. */
export function ShellControls({ onAbout }) {
  return (
    <>
      <LangSelect />
      <ThemeToggle />
      <InstallButton />
      <button type="button" className="nav-item" onClick={onAbout} data-tip={tr("About")} data-tip-pos="right">
        <Icon name="about" size={18} />
        <span className="nav-label">{tr("About")}</span>
      </button>
    </>
  );
}

/** The one navigation: a labelled list on desktop (narrower from 60rem to 75rem), the fixed bottom bar below 60rem (CSS
 *  only, so there is a single list of links). */
export default function Sidebar({ entry, onAbout, onSearch }) {
  useLang();
  return (
    <div className="sidebar">
      <a className="brand" href={TOOLS[0].hash} aria-label="Squish">
        <Mark />
        <span className="brand-text">Squish</span>
      </a>
      <button type="button" className="sidebar-search" onClick={onSearch} aria-keyshortcuts="Control+K Meta+K" data-tip={tr("Search")} data-key={formatKeys("Mod+K")} data-tip-pos="right">
        <Icon name="search" size={16} />
        <span className="nav-label">{tr("Search")}</span>
        <kbd className="search-keys">{formatKeys("Mod+K")}</kbd>
      </button>
      <nav className="nav" aria-label={tr("Tools")}>
        {GROUPS.map((g) => (
          <div className="nav-group" key={g.id}>
            <p className="nav-group-title" id={`nav-${g.id}`}>
              {tr(g.label)}
            </p>
            <ul className="nav-list" aria-labelledby={`nav-${g.id}`}>
              {TOOLS.filter((t) => t.group === g.id).map((t) => (
                <li key={t.id}>
                  <a href={t.hash} className="nav-item" aria-current={t.id === entry.id ? "page" : undefined} data-tip={tr(t.label)} data-tip-pos="right">
                    <Icon name={t.icon} size={18} />
                    <span className="nav-label">{tr(t.label)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <ShellControls onAbout={onAbout} />
      </div>
    </div>
  );
}
