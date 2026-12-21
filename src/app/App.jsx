import { Suspense, lazy, useEffect, useRef } from "react";
import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { useRoute } from "../shared/route.js";
import { MODULES, findTool } from "../tools/registry.js";
import AppFrame from "./AppFrame.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import { usePageMeta } from "./pageMeta.js";
import { SlotsProvider } from "./slots.jsx";

const SCREENS = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [id, lazy(m.load)]));

/** Moves focus to the page content after a switch between sidebar entries (not on first load), so keyboard and screen-reader users land in the new tool. */
function useFocusOnSwitch(entryId, ref) {
  const shown = useRef(entryId);
  useEffect(() => {
    if (shown.current === entryId) return;
    shown.current = entryId;
    ref.current?.focus({ preventScroll: true });
  }, [entryId, ref]);
}

export default function App() {
  useLang();
  const { tool, mode } = useRoute();
  const entry = findTool(tool, mode);
  const Tool = SCREENS[entry.module];
  const main = useRef(null);
  usePageMeta(entry.id);
  useFocusOnSwitch(entry.id, main);
  // The tool lives in the hash ("#/edit"), so the skip link cannot be a plain "#main" anchor.
  const skip = (e) => {
    e.preventDefault();
    main.current?.focus();
  };
  return (
    <SlotsProvider>
      <a className="skip-link" href={entry.hash} onClick={skip}>
        {tr("Skip to content")}
      </a>
      <AppFrame entry={entry} mainRef={main}>
        {/* keyed on the module, so moving between Trace, Optimize and Draw keeps the one svg tool (and its work) mounted */}
        <ErrorBoundary resetKey={entry.module}>
          <Suspense fallback={<p className="loading" role="status">{tr("Loading…")}</p>}>
            <Tool mode={entry.mode} />
          </Suspense>
        </ErrorBoundary>
      </AppFrame>
    </SlotsProvider>
  );
}
