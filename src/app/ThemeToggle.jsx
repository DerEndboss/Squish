import { tr } from "../i18n/core.js";
import { cycleThemeMode, useThemeMode } from "../shared/theme.js";
import Icon from "../ui/Icon.jsx";

const ICON = { auto: "auto", light: "sun", dark: "moon" };

/** A sidebar row that cycles automatic, light and dark. */
export default function ThemeToggle() {
  const mode = useThemeMode();
  const names = { auto: tr("Theme: automatic"), light: tr("Theme: light"), dark: tr("Theme: dark") };
  return (
    <button type="button" className="nav-item" onClick={cycleThemeMode} data-tip={names[mode]} data-tip-pos="right">
      <Icon name={ICON[mode]} size={18} />
      <span className="nav-label">{names[mode]}</span>
    </button>
  );
}
