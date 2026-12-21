// Theme choice: "auto" follows the system, "light"/"dark" are an explicit pick (stored locally, no cookie).
import { useSyncExternalStore } from "react";

const KEY = "squish:theme";
const MODES = ["auto", "light", "dark"];
const listeners = new Set();
let mode = readStored();

function readStored() {
  try {
    const saved = localStorage.getItem(KEY);
    return MODES.includes(saved) ? saved : "auto";
  } catch {
    return "auto";
  }
}

function systemDark() {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
}

/** The theme actually shown: "light" or "dark". */
export function resolvedTheme(pick = mode) {
  return pick === "auto" ? (systemDark() ? "dark" : "light") : pick;
}

function apply() {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme();
  root.dataset.themeMode = mode;
  syncThemeColor(root);
}

/** The browser chrome (and the window title bar of the installed app) takes the colour of the top bar. The hex comes from
 *  the --color-panel token of the theme just applied, so tokens.css stays the single source; the static values in
 *  index.html only cover the first paint. Every theme-color meta gets it, so an explicit pick that differs from the system
 *  preference is not overruled by the media variants. */
function syncThemeColor(root) {
  const panel = getComputedStyle(root).getPropertyValue("--color-panel").trim();
  if (!panel) return;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", panel);
}

export function initTheme() {
  apply();
  if (typeof matchMedia === "function") {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (mode === "auto") {
        apply();
        listeners.forEach((fn) => fn());
      }
    });
  }
}

export function setThemeMode(next) {
  if (!MODES.includes(next)) return;
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // private mode: the pick just does not persist
  }
  apply();
  listeners.forEach((fn) => fn());
}

export function cycleThemeMode() {
  setThemeMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useThemeMode() {
  return useSyncExternalStore(subscribe, () => mode);
}
