import { formatPercent, savedPercent } from "../../../engine/format.js";
import { tr } from "../../../i18n/core.js";

/** What the persistent status line says once a result is in: the saved share, or that there is none. */
export function savedText(before, after) {
  const saved = savedPercent(before, after);
  return saved > 0 ? `−${formatPercent(saved)} ${tr("smaller")}` : `${formatPercent(0)} ${tr("no gain")}`;
}
