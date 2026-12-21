// Byte-level metadata handling for JPEG and PNG. Pure functions, no DOM, safe in a worker and in tests.
//
// Squish re-encodes through a canvas, which drops EXIF, GPS, XMP and friends by itself. The one path that does not
// re-encode is "the original is already smaller": there the original bytes are kept, but only after stripMetadata()
// has removed everything personal. Colour profiles (JPEG APP2 ICC, PNG iCCP) stay, because dropping them shifts colours.
//
// Both formats are filtered by allowlist, not denylist: a JPEG keeps its image segments, a JFIF header (without a
// thumbnail) and the ICC profile, and ends at the first EOI; a PNG keeps the chunks that draw the picture and ends at
// IEND. Anything unknown (C2PA manifests, vendor chunks, motion-photo trailers, edited-out original data) is dropped.

const APP1 = 0xe1;
const APP2 = 0xe2;
const APP0 = 0xe0;
const APP14 = 0xee;
const SOS = 0xda;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const EOI = 0xd9;
const PNG_KEEP = new Set([
  "IHDR", "PLTE", "IDAT", "IEND", "tRNS", // the picture
  "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "cICP", "mDCV", "cLLI", // how it is displayed
  "bKGD", "hIST", "pHYs", // background, histogram, pixel density
  "acTL", "fcTL", "fdAT", // animation
]);
const PNG_NAMED = { eXIf: "exif", tIME: "time", tEXt: "text", zTXt: "text", iTXt: "text" };
const JFIF_LENGTH = 16; // a JFIF header with no embedded thumbnail
const ICC_ID = "ICC_PROFILE\0";
const JFIF_ID = "JFIF\0";
const ADOBE_ID = "Adobe";
const EXIF_ID = "Exif\0\0";
const XMP_ID = "http://ns.adobe.com/xap/1.0/\0";

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

export function kindOf(bytes) {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "jpeg";
  if (bytes.length > 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return "png";
  return null;
}

/** EXIF orientation (1 to 8) from a TIFF block, 1 when absent or unreadable. */
export function tiffOrientation(bytes, start) {
  if (start + 8 > bytes.length) return 1;
  const little = bytes[start] === 0x49;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at) => view.getUint16(at, little);
  const u32 = (at) => view.getUint32(at, little);
  if (u16(start + 2) !== 42) return 1;
  const ifd = start + u32(start + 4);
  if (ifd + 2 > bytes.length) return 1;
  const count = u16(ifd);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > bytes.length) return 1;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

/** The index of the next marker prefix inside entropy-coded data: 0xFF followed by something other than 0x00/0xFF/RSTn. */
function nextMarker(bytes, from) {
  for (let at = from; at + 1 < bytes.length; at += 1) {
    if (bytes[at] !== 0xff) continue;
    const next = bytes[at + 1];
    if (next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) return at;
  }
  return -1;
}

/** The segment that starts at `at` (a 0xFF prefix), or null when it is cut off or its length is nonsense. */
function segmentAt(bytes, at) {
  const marker = bytes[at + 1];
  if (marker === EOI || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) return { marker, start: at, end: at + 2 };
  if (at + 4 > bytes.length) return null;
  const length = (bytes[at + 2] << 8) | bytes[at + 3];
  if (length < 2 || at + 2 + length > bytes.length) return null;
  const header = at + 2 + length;
  const end = marker === SOS ? nextMarker(bytes, header) : header;
  return end < 0 ? null : { marker, start: at, end };
}

/**
 * Walks a JPEG from SOI to the first EOI: [{ marker, start, end }], `end` exclusive. A scan segment covers its header
 * and its entropy-coded data. Bytes after EOI are not part of the list. Null if malformed or if there is no EOI.
 */
function jpegSegments(bytes) {
  const out = [];
  let at = 2;
  while (at + 2 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    if (bytes[at + 1] === 0xff) {
      at += 1; // fill byte
      continue;
    }
    const seg = segmentAt(bytes, at);
    if (!seg) return null;
    out.push(seg);
    if (seg.marker === EOI) return out;
    at = seg.end;
  }
  return null;
}

function segmentIs(bytes, seg, id) {
  return ascii(bytes, seg.start + 4, id.length) === id;
}

function keepJpegSegment(bytes, seg) {
  if (seg.marker === APP0) return segmentIs(bytes, seg, JFIF_ID) && seg.end - seg.start === JFIF_LENGTH + 2;
  if (seg.marker === APP14) return segmentIs(bytes, seg, ADOBE_ID);
  if (seg.marker === APP2) return segmentIs(bytes, seg, ICC_ID);
  const isMetadata = seg.marker === 0xfe || (seg.marker >= APP1 && seg.marker <= 0xef);
  return !isMetadata;
}

function jpegOrientation(bytes, segments) {
  for (const seg of segments) {
    if (seg.marker === APP1 && segmentIs(bytes, seg, EXIF_ID)) return tiffOrientation(bytes, seg.start + 10);
  }
  return 1;
}

function stripJpeg(bytes) {
  const segments = jpegSegments(bytes);
  if (!segments) return null;
  const kept = segments.filter((seg) => keepJpegSegment(bytes, seg));
  const size = 2 + kept.reduce((sum, seg) => sum + seg.end - seg.start, 0);
  const out = new Uint8Array(size);
  out.set(bytes.subarray(0, 2), 0);
  let at = 2;
  for (const seg of kept) {
    out.set(bytes.subarray(seg.start, seg.end), at);
    at += seg.end - seg.start;
  }
  return { bytes: out, removed: bytes.length - size, orientation: jpegOrientation(bytes, segments) };
}

function pngChunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = view.getUint32(at);
    const end = at + 12 + length;
    if (end > bytes.length) return null;
    const type = ascii(bytes, at + 4, 4);
    out.push({ type, start: at, end });
    if (type === "IEND") return out; // whatever follows is not part of the image
    at = end;
  }
  return null;
}

function stripPng(bytes) {
  const chunks = pngChunks(bytes);
  if (!chunks) return null;
  const kept = chunks.filter((c) => PNG_KEEP.has(c.type));
  const exif = chunks.find((c) => c.type === "eXIf");
  const size = 8 + kept.reduce((sum, c) => sum + c.end - c.start, 0);
  const out = new Uint8Array(size);
  out.set(bytes.subarray(0, 8), 0);
  let at = 8;
  for (const c of kept) {
    out.set(bytes.subarray(c.start, c.end), at);
    at += c.end - c.start;
  }
  const orientation = exif ? tiffOrientation(bytes, exif.start + 8) : 1;
  return { bytes: out, removed: bytes.length - size, orientation };
}

/**
 * Removes EXIF, GPS, XMP, IPTC, comments and text chunks, keeps the colour profile.
 * Returns { bytes, removed, orientation } or null when the format is not JPEG/PNG or the file is malformed.
 * `orientation` is the one the ORIGINAL declared: stripping it would turn a rotated photo sideways.
 */
export function stripMetadata(bytes) {
  const kind = kindOf(bytes);
  if (kind === "jpeg") return stripJpeg(bytes);
  if (kind === "png") return stripPng(bytes);
  return null;
}

/** Names of the metadata blocks in a JPEG or PNG: "exif", "xmp", "iptc", "comment", "text", "time", "trailer" (bytes after the image ends), "other". Empty = clean. */
export function metadataFound(bytes) {
  const kind = kindOf(bytes);
  if (kind === "jpeg") return jpegFound(bytes);
  if (kind === "png") return pngFound(bytes);
  return [];
}

function pngFound(bytes) {
  const chunks = pngChunks(bytes) || [];
  const found = chunks.filter((c) => !PNG_KEEP.has(c.type)).map((c) => PNG_NAMED[c.type] || "other");
  return chunks.at(-1) && chunks.at(-1).end < bytes.length ? [...found, "trailer"] : found;
}

function jpegBlock(bytes, seg) {
  if (seg.marker === APP1 && segmentIs(bytes, seg, EXIF_ID)) return "exif";
  if (seg.marker === APP1 && segmentIs(bytes, seg, XMP_ID)) return "xmp";
  if (seg.marker === 0xed) return "iptc";
  if (seg.marker === 0xfe) return "comment";
  return keepJpegSegment(bytes, seg) ? null : "other";
}

function jpegFound(bytes) {
  const segments = jpegSegments(bytes) || [];
  const found = segments.map((seg) => jpegBlock(bytes, seg)).filter(Boolean);
  if (segments.length && segments.at(-1).end < bytes.length) found.push("trailer");
  return found;
}
