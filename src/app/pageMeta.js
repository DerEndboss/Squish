// The page title and description follow the language and the open entry (one of the five sidebar entries), so browser
// tabs, history and screen readers all learn about a tool switch. The first entry (the landing page) keeps the full
// marketing title.
import { useEffect } from "react";
import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { TOOLS } from "../tools/registry.js";

export function pageTitle(entryId) {
  const entry = TOOLS.find((t) => t.id === entryId);
  if (!entry || entry === TOOLS[0]) return tr("Squish: convert, compress and edit images in your browser");
  return tr("{tool} - Squish", { tool: tr(entry.label) });
}

export function pageDescription(entryId) {
  return tr((TOOLS.find((t) => t.id === entryId) || TOOLS[0]).description);
}

/** Keeps document.title and the meta description in step with the language and the entry. */
export function usePageMeta(entryId) {
  const lang = useLang();
  useEffect(() => {
    document.title = pageTitle(entryId);
    document.querySelector('meta[name="description"]')?.setAttribute("content", pageDescription(entryId));
  }, [entryId, lang]);
}
