// What the summary strip, the top bar and the status bar say about the whole batch, worked out once from the rows.
import { savedPercent } from "../../engine/format.js";
import { totals } from "./rows.js";

/**
 * `single`: whether the download delivers one file as it is (matches what `downloadAll` does) rather than a zip.
 * `compare`: the batch's before and after sizes when there is something to compare (vector files are left out), else null.
 */
export function summaryModel(rows) {
  const t = totals(rows);
  const idle = t.busy === 0;
  const single = rows.length === 1 || (idle && t.done === 1);
  const compare = t.done > 0 && t.before > 0 ? { before: t.before, after: t.after } : null;
  return {
    t,
    idle,
    single,
    compare,
    grew: Boolean(compare) && savedPercent(compare.before, compare.after) < 0,
    nothing: idle && t.done === 0,
    canDownload: idle && t.done > 0,
    finished: t.count - t.busy,
  };
}
