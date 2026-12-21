// The command registry behind the palette. The shell adds its own commands (go to a tool, theme, language ...); a tool adds
// the actions of the screen it renders, so they show up in the palette while that tool is open:
//
//   useCommands("convert", commands, active)      // in the tool component, `commands` memoised (useMemo on the language too)
//   const off = registerCommands("convert", list) // the plain form; returns the unregister function
//
// A command is { id, label, hint?, keys?, group?, icon?, keywords?, disabled?, run }. `label` is already translated (call
// tr() where you build the list); `keywords` are extra search words, English ones are welcome; `keys` is a display string
// such as "Mod+S" ("Mod" shows as Ctrl or the Command key); `group` is a translated heading (default "Actions").
// Commands are keyed by registry entry id (convert, edit, trace, optimize, draw), never by module, so Trace and Draw do not
// see each other's actions. A tool command with the id "open" replaces the shell's built-in "Open files".
import { useEffect, useSyncExternalStore } from "react";
import { matchScore } from "./fuzzy.js";

const registrations = new Map();
const listeners = new Set();
let version = 0;

function changed() {
  version += 1;
  listeners.forEach((fn) => fn());
}

/** Adds commands for a registry entry. Returns the function that removes them again. */
export function registerCommands(entryId, list) {
  const registration = { list: Array.isArray(list) ? list : [] };
  if (!registrations.has(entryId)) registrations.set(entryId, new Set());
  registrations.get(entryId).add(registration);
  changed();
  return () => {
    registrations.get(entryId)?.delete(registration);
    changed();
  };
}

/** The commands currently registered for an entry. */
export function commandsFor(entryId) {
  return [...(registrations.get(entryId) || [])].flatMap((r) => r.list);
}

/** Registers `list` while the calling component is mounted and `active` is true (an svg mode that stays mounted while hidden passes false). */
export function useCommands(entryId, list, active = true) {
  useEffect(() => (active && list?.length ? registerCommands(entryId, list) : undefined), [entryId, list, active]);
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The commands of an entry, re-read whenever a tool registers or removes some. */
export function useRegisteredCommands(entryId) {
  useSyncExternalStore(subscribe, () => version);
  return commandsFor(entryId);
}

/** The commands that match `query`, best first. An empty query keeps the given order (which is grouped). */
export function rankCommands(commands, query) {
  if (!query.trim()) return commands;
  return commands
    .map((c, order) => ({ c, order, score: matchScore(query, [c.label, c.hint, ...(c.keywords || [])]) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((r) => r.c);
}
