import { describe, expect, it } from "vitest";
import { kindOf, metadataFound, stripMetadata, tiffOrientation } from "./metadata.js";

const enc = (text) => [...text].map((c) => c.charCodeAt(0));
const u16 = (n) => [(n >> 8) & 255, n & 255];

/** Little-endian TIFF with an orientation tag and a GPS IFD that carries a recognisable string. */
function tiff(orientation) {
  const gpsText = enc("SECRET-LOCATION-42\0");
  const ifd0 = 8;
  const entries = 2;
  const gpsIfd = ifd0 + 2 + entries * 12 + 4;
  const le16 = (n) => [n & 255, (n >> 8) & 255];
  const le32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
  return [
    0x49, 0x49, 42, 0, ...le32(ifd0),
    ...le16(entries),
    ...le16(0x0112), ...le16(3), ...le32(1), ...le16(orientation), 0, 0,
    ...le16(0x8825), ...le16(4), ...le32(1), ...le32(gpsIfd),
    ...le32(0),
    ...le16(1), ...le16(0x0001), ...le16(2), ...le32(gpsText.length), ...le32(gpsIfd + 18),
    ...le32(0),
    ...gpsText,
  ];
}

function segment(marker, payload) {
  return [0xff, marker, ...u16(payload.length + 2), ...payload];
}

function jpeg({ orientation = 1, extra = [], tail = [] } = {}) {
  return new Uint8Array([
    0xff, 0xd8,
    ...segment(0xe0, enc("JFIF\0\x01\x01\0\0\x01\0\x01\0\0")),
    ...segment(0xe1, [...enc("Exif\0\0"), ...tiff(orientation)]),
    ...segment(0xe1, enc("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>")),
    ...segment(0xed, enc("Photoshop 3.0\0IPTC-SECRET")),
    ...segment(0xfe, enc("shot at home")),
    ...segment(0xe2, [...enc("ICC_PROFILE\0"), 1, 1, 9, 9, 9]),
    ...extra,
    ...segment(0xdb, [0, 1, 2, 3]),
    0xff, 0xda, 0, 4, 1, 2, 0x10, 0x20, 0xff, 0x00, 0x33, 0xff, 0xd9,
    ...tail,
  ]);
}

const text = (bytes) => String.fromCharCode(...bytes);

describe("jpeg metadata", () => {
  it("finds exif, xmp, iptc and comments", () => {
    expect(metadataFound(jpeg())).toEqual(["exif", "xmp", "iptc", "comment"]);
  });

  it("removes the GPS block and every other personal segment, keeps the profile and the image data", () => {
    const input = jpeg();
    expect(text(input)).toContain("SECRET-LOCATION-42");
    const out = stripMetadata(input);
    const output = text(out.bytes);
    expect(output).not.toContain("SECRET-LOCATION-42");
    expect(output).not.toContain("Exif");
    expect(output).not.toContain("IPTC-SECRET");
    expect(output).not.toContain("shot at home");
    expect(output).toContain("ICC_PROFILE");
    expect(output).toContain("JFIF");
    expect(metadataFound(out.bytes)).toEqual([]);
    expect(out.bytes.length).toBe(input.length - out.removed);
    expect([...out.bytes.slice(-15)]).toEqual([...input.slice(-15)]);
  });

  it("reports the orientation the original declared", () => {
    expect(stripMetadata(jpeg({ orientation: 6 })).orientation).toBe(6);
    expect(stripMetadata(jpeg({ orientation: 1 })).orientation).toBe(1);
  });

  it("drops maker segments that are not a colour profile", () => {
    const input = jpeg({ extra: segment(0xe2, enc("MPF\0junk")) });
    expect(text(stripMetadata(input).bytes)).not.toContain("MPF");
  });

  it("returns null for a damaged file instead of guessing", () => {
    const input = jpeg();
    expect(stripMetadata(input.slice(0, 30))).toBeNull();
    expect(stripMetadata(input.slice(0, -2))).toBeNull(); // image data that never ends
  });

  it("cuts everything after the end of the image: motion-photo videos, edited-out originals", () => {
    const trailer = enc("SECRET-TRAILER-AFTER-EOI".repeat(5));
    const input = jpeg({ tail: trailer });
    expect(metadataFound(input)).toContain("trailer");
    const out = stripMetadata(input);
    expect(text(out.bytes)).not.toContain("SECRET-TRAILER");
    expect([...out.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(out.bytes.length).toBe(input.length - out.removed);
    expect(metadataFound(out.bytes)).toEqual([]);
  });

  it("drops an embedded thumbnail, in a JFXX segment and in the JFIF header", () => {
    const jfxx = segment(0xe0, [...enc("JFXX\0"), 0x10, ...enc("SECRET-THUMBNAIL-BYTES")]);
    const withThumb = segment(0xe0, [...enc("JFIF\0\x01\x01\0\0\x01\0\x01"), 1, 1, ...enc("SECRET-RGB-THUMB")]);
    const out = text(stripMetadata(jpeg({ extra: [...jfxx, ...withThumb] })).bytes);
    expect(out).not.toContain("SECRET-THUMBNAIL-BYTES");
    expect(out).not.toContain("SECRET-RGB-THUMB");
    expect(out).toContain("JFIF"); // the plain header of the original stays
  });

  it("keeps the Adobe colour-transform segment but no other APP14", () => {
    const out = text(stripMetadata(jpeg({ extra: [...segment(0xee, enc("Adobe\0\x64\0\0\0\0\x01")), ...segment(0xee, enc("OtherVendor-SECRET"))] })).bytes);
    expect(out).toContain("Adobe");
    expect(out).not.toContain("OtherVendor-SECRET");
  });

  it("walks a progressive file: several scans with restart markers and stuffed bytes, then cuts after the last EOI", () => {
    const scan = [0xff, 0xda, 0, 4, 1, 2, 0x11, 0xff, 0x00, 0xff, 0xd0, 0x22];
    const input = new Uint8Array([0xff, 0xd8, ...segment(0xdb, [1, 2]), ...scan, ...segment(0xc4, [3, 4]), ...scan, 0xff, 0xd9, ...enc("TRAILING")]);
    const out = stripMetadata(input);
    expect(out.bytes.length).toBe(input.length - 8);
    expect(text(out.bytes)).not.toContain("TRAILING");
  });
});

function chunk(type, data) {
  const length = data.length;
  return [(length >>> 24) & 255, (length >> 16) & 255, (length >> 8) & 255, length & 255, ...enc(type), ...data, 0, 0, 0, 0];
}

function png() {
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]),
    ...chunk("iCCP", enc("icc\0\0data")),
    ...chunk("tEXt", enc("Location\0Berlin")),
    ...chunk("eXIf", tiff(8)),
    ...chunk("tIME", [7, 234, 12, 20, 1, 2, 3]),
    ...chunk("IDAT", [1, 2, 3]),
    ...chunk("IEND", []),
  ]);
}

describe("png metadata", () => {
  it("removes text, time and exif chunks, keeps colour and image chunks", () => {
    const input = png();
    expect(metadataFound(input)).toEqual(["text", "exif", "time"]);
    const out = stripMetadata(input);
    const output = text(out.bytes);
    expect(output).not.toContain("Berlin");
    expect(output).not.toContain("SECRET-LOCATION-42");
    expect(output).toContain("iCCP");
    expect(output).toContain("IDAT");
    expect(output.endsWith("IEND\0\0\0\0")).toBe(true);
    expect(out.orientation).toBe(8);
    expect(metadataFound(out.bytes)).toEqual([]);
  });

  it("drops chunks it does not know: C2PA manifests, previews, vendor chunks", () => {
    const base = [...png()];
    const iend = base.length - 12;
    const input = new Uint8Array([...base.slice(0, iend), ...chunk("caBX", enc("SECRET-C2PA")), ...chunk("prVW", enc("SECRET-PREVIEW")), ...base.slice(iend)]);
    expect(metadataFound(input)).toEqual(["text", "exif", "time", "other", "other"]);
    const output = text(stripMetadata(input).bytes);
    expect(output).not.toContain("SECRET-C2PA");
    expect(output).not.toContain("SECRET-PREVIEW");
    expect(output).toContain("IDAT");
  });

  it("cuts everything after IEND", () => {
    const input = new Uint8Array([...png(), ...enc("SECRET-TRAILER-AFTER-IEND")]);
    expect(metadataFound(input)).toContain("trailer");
    const out = stripMetadata(input);
    expect(text(out.bytes)).not.toContain("SECRET-TRAILER");
    expect(text(out.bytes).endsWith("IEND\0\0\0\0")).toBe(true);
  });

  it("keeps animation chunks and the pixel density", () => {
    const base = [...png()];
    const iend = base.length - 12;
    const input = new Uint8Array([...base.slice(0, iend), ...chunk("acTL", [0, 0, 0, 2, 0, 0, 0, 0]), ...chunk("pHYs", [0, 0, 11, 19, 0, 0, 11, 19, 1]), ...base.slice(iend)]);
    const output = text(stripMetadata(input).bytes);
    expect(output).toContain("acTL");
    expect(output).toContain("pHYs");
  });

  it("refuses a truncated file", () => {
    expect(stripMetadata(png().slice(0, 40))).toBeNull();
  });
});

describe("helpers", () => {
  it("recognises the formats it can handle", () => {
    expect(kindOf(jpeg())).toBe("jpeg");
    expect(kindOf(png())).toBe("png");
    expect(kindOf(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBeNull();
    expect(stripMetadata(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBeNull();
  });

  it("reads big-endian orientation too", () => {
    const be = new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 3, 0, 0, 0, 0, 0]);
    expect(tiffOrientation(be, 0)).toBe(3);
    expect(tiffOrientation(new Uint8Array(4), 0)).toBe(1);
  });
});
