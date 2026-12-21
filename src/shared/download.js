// Saving results: one file, or many as a zip. Blob URLs are revoked after the click.
import { zipSync } from "fflate";

const MAX_NAME = 120;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
// control characters, bidi overrides and isolates, zero-width characters and the byte-order mark
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;

/** A file name that is safe on every system: no path, no control or bidi characters, no Windows-reserved name, at most 120 characters. */
export function safeFileName(name, fallback = "image") {
  const last = String(name).split(/[\\/]/).filter(Boolean).pop() || "";
  let clean = last.replace(INVISIBLE, "").replace(/[<>:"|?*]/g, "_").replace(/^[.\-\s]+/, "").replace(/[.\s]+$/, "");
  const dot = clean.lastIndexOf(".");
  const hasExt = dot > 0 && clean.length - dot <= 12;
  const stem = hasExt ? clean.slice(0, dot) : clean;
  const ext = hasExt ? clean.slice(dot) : "";
  const room = MAX_NAME - ext.length;
  // cut by code point, so an emoji at the cut is never split in half
  const short = Array.from(stem).length > room ? Array.from(stem).slice(0, room).join("") : stem;
  clean = RESERVED.test(short) ? `_${short}${ext}` : `${short}${ext}`;
  return clean || fallback;
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeFileName(filename);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Unique names inside one archive: "a.png", "a (2).png". Compared case-insensitively, because Windows and macOS extract "Dup.PNG" and "dup.png" onto one file. */
export function uniqueEntryNames(names) {
  const taken = new Set();
  const counts = new Map();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    const key = name.toLowerCase();
    let next = name;
    while (taken.has(next.toLowerCase())) {
      const count = (counts.get(key) || 1) + 1;
      counts.set(key, count);
      next = `${stem} (${count})${ext}`;
    }
    taken.add(next.toLowerCase());
    return next;
  });
}

/** entries: [{ name, bytes: Uint8Array }]. Stored without compression: images are compressed already. */
export function zipEntries(entries) {
  const names = uniqueEntryNames(entries.map((e) => safeFileName(e.name)));
  const files = {};
  entries.forEach((e, i) => {
    files[names[i]] = [e.bytes, { level: 0 }];
  });
  return new Blob([zipSync(files)], { type: "application/zip" });
}
