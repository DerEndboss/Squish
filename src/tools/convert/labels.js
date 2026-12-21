// Text that depends on state: kept apart from the components so they only export components.
import { tr } from "../../i18n/core.js";
import { FORMATS, canKeepFormat, outputName, resolveFormat } from "../../engine/options.js";

const ERRORS = {
  unreadable: () => tr("This file could not be opened. It may be damaged, or this browser cannot read the format."),
  memory: () => tr("This image is too big for the memory available. Try a smaller image."),
  svg: () => tr("This SVG could not be drawn."),
  heic: () => tr("This HEIC file could not be opened."),
  generic: () => tr("Something went wrong while converting this file."),
};

export const errorText = (code) => (ERRORS[code] || ERRORS.generic)();

/** What a row says while it is not done: waiting, or which step it is on. */
export function progressText(row) {
  const p = row.progress;
  if (row.status === "preparing") return tr("Opening…");
  if (row.status === "queued" || !p) return tr("Waiting…");
  if (p.phase === "search") return tr("Finding the best setting, step {step} of {steps}", { step: p.step, steps: p.steps });
  if (p.phase === "resize") return tr("Resizing…");
  if (p.phase === "encode") return tr("Compressing…");
  return tr("Reading…");
}

/** Which output formats the current files will end up in, so only the controls that matter are shown. */
export function activeFormats(settings, rows) {
  if (settings.format !== "keep") return [settings.format];
  if (!rows.length) return ["jpeg", "png"];
  return [...new Set(rows.map((r) => resolveFormat(r.source || r.file, { format: "keep", keepFormat: r.keepFormat })))];
}

/** Under the format choice: why "Keep" does not leave some of the files in their own format. Null when it does. */
export function keepHint(settings, rows) {
  if (settings.format !== "keep" || rows.every((r) => canKeepFormat(r.file))) return null;
  return tr("Files that cannot stay as they are (SVG, GIF, HEIC and a few more) become PNG, or JPEG for HEIC.");
}

const INPUT_NAMES = { "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP", "image/avif": "AVIF", "image/gif": "GIF", "image/bmp": "BMP", "image/svg+xml": "SVG", "image/heic": "HEIC", "image/heif": "HEIC" };
const EXT_NAMES = { jpg: "JPEG", jpeg: "JPEG", png: "PNG", webp: "WebP", avif: "AVIF", gif: "GIF", bmp: "BMP", svg: "SVG", heic: "HEIC", heif: "HEIC" };

/** The format a file arrived in, by its type and then by its extension: "JPEG", "HEIC", ... or "" when unknown. */
export function inputFormat(file) {
  if (INPUT_NAMES[file.type]) return INPUT_NAMES[file.type];
  const ext = /\.([a-z0-9]+)$/i.exec(file.name || "")?.[1]?.toLowerCase();
  return EXT_NAMES[ext] || (ext ? ext.toUpperCase() : "");
}

/** The file name the row shows: the download name once there is a result, the original name before. */
export function displayName(row) {
  return row.result && row.status === "done" ? outputName(row.name, row.result.formatId) : row.name;
}

/** Where a row's picture goes: "JPEG" before the result, "JPEG to WebP" after, as plain text for screen readers. */
export function formatPath(row) {
  const from = inputFormat(row.file);
  const to = row.result ? FORMATS.find((f) => f.id === row.result.formatId)?.label : "";
  return { from, to };
}
