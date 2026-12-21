// The palette's built-in commands: go to a tool, open files, theme, language, inspector, install, shortcuts, About. The
// tool's own commands (commands.js) come first; a tool command with the same id as a built-in replaces it.
import { LANGS, tr } from "../i18n/core.js";
import { chooseLang, useLang } from "../i18n/index.js";
import { goTo } from "../shared/route.js";
import { cycleThemeMode, useThemeMode } from "../shared/theme.js";
import { promptInstall, usePwa } from "../shared/pwa.js";
import { GROUPS, TOOLS } from "../tools/registry.js";
import { useRegisteredCommands } from "./commands.js";
import { useSlots } from "./slotsContext.js";

// Hidden search words per entry (English), so "heic", "svgo" or "pixelate" find the right tool.
const KEYWORDS = {
  convert: "jpeg jpg png webp avif heic heif gif bmp compress shrink resize quality metadata zip batch target size",
  edit: "photo crop rotate flip resize adjust filter blur pixelate redact draw text shapes annotate",
  trace: "vectorize vectorise svg bitmap raster logo outline",
  optimize: "svg svgo minify smaller clean compress",
  draw: "vector pen shapes path nodes svg editor",
};
const THEME_ICON = { auto: "auto", light: "sun", dark: "moon" };
const THEME_NAME = { auto: "Theme: automatic", light: "Theme: light", dark: "Theme: dark" };

/** The first file input in the page content or the top bar that is on screen, which is what "Open files" falls back to when a
 *  tool registered nothing (Trace and Optimize keep their "open another" picker in the top bar). The svg module keeps modes
 *  it left mounted but hidden: their inputs do not count. (The input itself is `hidden` in the empty state, so the check
 *  starts at its parent.) */
function pageFileInput() {
  if (typeof document === "undefined") return null;
  return [...document.querySelectorAll('#main input[type="file"], .topbar input[type="file"]')].find((el) => !el.parentElement?.closest("[hidden]")) || null;
}

function toolCommands(entry) {
  const group = tr("Go to");
  return TOOLS.filter((t) => t.id !== entry.id).map((t) => ({
    id: `go-${t.id}`,
    label: tr("Go to {tool}", { tool: tr(t.label) }),
    hint: tr(GROUPS.find((g) => g.id === t.group).label),
    icon: t.icon,
    group,
    keywords: ["go to", t.label, KEYWORDS[t.id]],
    run: () => goTo(t.module, t.mode),
  }));
}

function openCommand() {
  const input = pageFileInput();
  if (!input) return null;
  return { id: "open", label: tr("Open files"), icon: "upload", group: tr("Actions"), keywords: ["open", "add", "import", "upload", "image", "file"], run: () => input.click() };
}

function appCommands({ onAbout, onShortcuts, mode, lang, slots, pwa }) {
  const group = tr("App");
  const list = [
    { id: "theme", label: tr("Change theme"), hint: tr(THEME_NAME[mode]), icon: THEME_ICON[mode], keywords: ["theme", "dark", "light", "mode", "appearance"], run: cycleThemeMode },
    ...LANGS.filter((l) => l.id !== lang).map((l) => ({ id: `lang-${l.id}`, label: tr("Language: {name}", { name: l.label }), icon: "globe", keywords: ["language", l.id], run: () => chooseLang(l.id) })),
  ];
  if (slots?.hasInspector && matchMedia("(min-width: 60rem)").matches) {
    list.push({ id: "inspector", label: slots.inspectorHidden ? tr("Show inspector") : tr("Hide inspector"), icon: "inspector", keywords: ["panel", "settings", "options", "sidebar"], run: slots.toggleInspector });
  }
  if (pwa.canInstall) list.push({ id: "install", label: tr("Install app"), icon: "install", keywords: ["pwa", "desktop"], run: promptInstall });
  list.push({ id: "shortcuts", label: tr("Keyboard shortcuts"), icon: "keyboard", keywords: ["keys", "hotkeys", "help"], run: onShortcuts }, { id: "about", label: tr("About"), icon: "about", keywords: ["version", "license", "help", "what is squish"], run: onAbout });
  return list.map((c) => ({ group, ...c }));
}

/** Everything the palette can run right now: the tool's commands, then the built-ins that apply. */
export default function useShellCommands({ entry, onAbout, onShortcuts }) {
  const lang = useLang();
  const mode = useThemeMode();
  const slots = useSlots();
  const pwa = usePwa();
  const own = useRegisteredCommands(entry.id).map((c) => ({ group: tr("Actions"), ...c }));
  const builtIns = [openCommand(), ...toolCommands(entry), ...appCommands({ onAbout, onShortcuts, mode, lang, slots, pwa })].filter(Boolean);
  const taken = new Set(own.map((c) => c.id));
  return [...own, ...builtIns.filter((c) => !taken.has(c.id))].filter((c) => !c.disabled);
}
