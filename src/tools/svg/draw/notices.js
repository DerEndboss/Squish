// What to tell the user after an SVG was opened: what could not be edited and what was removed for safety.
import { msg, tr, trn } from "../../../i18n/core.js";
import { notEditable } from "../doc/parse.js";
import { wasStripped } from "../shared/sanitize.js";

const REMOVED = [
  ["scripts", msg("scripts")],
  ["handlers", msg("event handlers")],
  ["foreignObject", msg("embedded web content")],
  ["external", msg("links to other files or sites")],
  ["unknown", msg("unknown elements")],
];

function keptLine({ tag, count }) {
  return trn(count, "{count} {tag} element is kept as it is and cannot be edited.", "{count} {tag} elements are kept as they are and cannot be edited.", { count, tag });
}

function editableLine(item) {
  if (item.kind === "kept") return keptLine(item);
  if (item.kind === "defs") return tr("Gradients, clip paths and other definitions are kept, but they do not follow the shapes when you move them.");
  if (item.kind === "skipped") return trn(item.count, "{count} shape had unusable values and was left out.", "{count} shapes had unusable values and were left out.", { count: item.count });
  return trn(item.count, "{count} transform could not be read and was ignored.", "{count} transforms could not be read and were ignored.", { count: item.count });
}

function removedLine(report) {
  const parts = REMOVED.filter(([key]) => report[key] > 0).map(([, label]) => tr(label));
  return tr("Removed for safety: {list}.", { list: parts.join(", ") });
}

/** Lines for the banner after an import. Empty when everything came in cleanly. */
export function importNotices(notes, report) {
  const lines = notEditable(notes).map(editableLine);
  if (wasStripped(report)) lines.push(removedLine(report));
  return lines;
}
