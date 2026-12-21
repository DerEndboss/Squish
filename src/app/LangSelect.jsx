import { LANGS, tr } from "../i18n/core.js";
import { chooseLang, useLang } from "../i18n/index.js";
import Icon from "../ui/Icon.jsx";

/** A sidebar row for the language. The native select covers the whole row, so a tap anywhere opens the picker. */
export default function LangSelect() {
  const lang = useLang();
  const current = LANGS.find((l) => l.id === lang) || LANGS[0];
  return (
    <label className="nav-item nav-item--select" data-tip={tr("Language")} data-tip-pos="right">
      <Icon name="globe" size={18} />
      <span className="nav-label" aria-hidden="true">
        {tr("Language")}
      </span>
      <span className="nav-value" aria-hidden="true">
        {current.label}
      </span>
      <select value={lang} onChange={(e) => chooseLang(e.target.value)} aria-label={tr("Language")}>
        {LANGS.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
