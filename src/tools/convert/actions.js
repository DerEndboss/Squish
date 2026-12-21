// What the buttons do. Kept out of the components so they stay small and the logic can be tested.
import { formatDimensions } from "../../engine/format.js";
import { outputName } from "../../engine/options.js";
import { sendTo } from "../../shared/handoff.js";
import { saveBlob, zipEntries } from "../../shared/download.js";

export const fileNameOf = (row) => outputName(row.name, row.result.formatId);

export function downloadRow(row) {
  saveBlob(row.result.blob, fileNameOf(row));
}

/** All finished results in one zip. */
export async function downloadZip(rows) {
  const done = rows.filter((r) => r.status === "done" && r.result);
  const entries = await Promise.all(done.map(async (r) => ({ name: fileNameOf(r), bytes: new Uint8Array(await r.result.blob.arrayBuffer()) })));
  saveBlob(zipEntries(entries), "squish-images.zip");
}

/**
 * Hands the picture to another tool. The decodable source goes, not the converted result: the editor wants full quality.
 * An SVG goes to the SVG tool as the SVG it is, not as the PNG it was drawn to.
 */
export function sendRow(toolId, row) {
  sendTo(toolId, [toolId === "svg" && row.vector ? row.file : row.source || row.file]);
}

/** The data the compare dialog needs, with object URLs the caller must revoke through `release`. */
export function compareData(row, makeUrl = (b) => URL.createObjectURL(b)) {
  const r = row.result;
  const resized = r.outWidth !== r.width || r.outHeight !== r.height;
  const before = formatDimensions(r.width, r.height);
  return {
    name: fileNameOf(row),
    dims: resized ? `${before} → ${formatDimensions(r.outWidth, r.outHeight)}` : before,
    width: r.width,
    height: r.height,
    beforeUrl: makeUrl(row.source || row.file),
    afterUrl: makeUrl(r.blob),
    beforeSize: row.size,
    afterSize: r.size,
    blob: r.blob,
  };
}

export function release(data, revoke = (u) => URL.revokeObjectURL(u)) {
  if (!data) return;
  revoke(data.beforeUrl);
  revoke(data.afterUrl);
}

/** One finished file is downloaded as it is, several as a zip. */
export async function downloadAll(rows) {
  const done = rows.filter((r) => r.status === "done" && r.result);
  if (done.length === 1) downloadRow(done[0]);
  else await downloadZip(done);
}
