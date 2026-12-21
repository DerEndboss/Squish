// Is this file an animation? The decoder (createImageBitmap) only ever gives the first frame, so the pipeline asks
// before it throws the other frames away and the row can say so. Pure functions on bytes, safe in a worker and in tests.

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP_ANIMATION_FLAG = 0x02;
export const SNIFF_BYTES = 1 << 16; // enough for the header chunks of a PNG or WebP; a GIF needs the whole file

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
const startsWith = (bytes, signature) => bytes.length >= signature.length && signature.every((b, i) => bytes[i] === b);

/** WebP: the VP8X header chunk has an animation flag. */
function webpAnimated(bytes) {
  if (bytes.length < 21 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return false;
  return ascii(bytes, 12, 4) === "VP8X" && (bytes[20] & WEBP_ANIMATION_FLAG) !== 0;
}

/** APNG: an acTL chunk comes before the first IDAT. */
function pngAnimated(bytes) {
  if (!startsWith(bytes, PNG_SIGNATURE)) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  while (at + 12 <= bytes.length) {
    const type = ascii(bytes, at + 4, 4);
    if (type === "acTL") return true;
    if (type === "IDAT" || type === "IEND") return false;
    at += 12 + view.getUint32(at);
  }
  return false;
}

/** Skips a run of data sub-blocks (length byte, data, ... , 0) starting at `at`; returns the index after the 0. */
function skipSubBlocks(bytes, at) {
  let next = at;
  while (next < bytes.length && bytes[next] !== 0) next += bytes[next] + 1;
  return next + 1;
}

const colorTableSize = (packed) => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0);

/** GIF: more than one image descriptor. */
function gifAnimated(bytes) {
  const head = ascii(bytes, 0, 6);
  if (head !== "GIF87a" && head !== "GIF89a") return false;
  let at = 13 + colorTableSize(bytes[10]);
  let images = 0;
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === 0x21) {
      at = skipSubBlocks(bytes, at + 2);
    } else if (block === 0x2c) {
      images += 1;
      if (images > 1) return true;
      at = skipSubBlocks(bytes, at + 10 + colorTableSize(bytes[at + 9]) + 1);
    } else {
      return false;
    }
  }
  return false;
}

/** Which animated format the bytes are ("gif", "webp", "png"), or null for a still image or an unknown format. */
export function animationKind(bytes) {
  if (gifAnimated(bytes)) return "gif";
  if (webpAnimated(bytes)) return "webp";
  if (pngAnimated(bytes)) return "png";
  return null;
}

/** Reads just enough of a file to tell whether it is an animation: the head, or the whole file for a GIF. */
export async function animationOf(file) {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  if (head[0] === 0x47 && head.length === SNIFF_BYTES && file.size > SNIFF_BYTES) return animationKind(new Uint8Array(await file.arrayBuffer()));
  return animationKind(head);
}
