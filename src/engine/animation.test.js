import { describe, expect, it } from "vitest";
import { animationKind } from "./animation.js";

const enc = (text) => [...text].map((c) => c.charCodeAt(0));

/** A GIF with a 2-colour global table and `frames` 1x1 images, each behind a graphic control extension. */
function gif(frames) {
  const frame = [0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0];
  return new Uint8Array([...enc("GIF89a"), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, ...Array(frames).fill(frame).flat(), 0x3b]);
}

function webp(flags) {
  return new Uint8Array([...enc("RIFF"), 22, 0, 0, 0, ...enc("WEBPVP8X"), 10, 0, 0, 0, flags, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
}

const chunk = (type, data) => [0, 0, 0, data.length, ...enc(type), ...data, 0, 0, 0, 0];
const png = (...chunks) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk("IHDR", Array(13).fill(0)), ...chunks.flat(), ...chunk("IDAT", [1]), ...chunk("IEND", [])]);

describe("animationKind", () => {
  it("tells an animated GIF from a still one", () => {
    expect(animationKind(gif(3))).toBe("gif");
    expect(animationKind(gif(2))).toBe("gif");
    expect(animationKind(gif(1))).toBeNull();
  });

  it("reads the animation flag of a WebP", () => {
    expect(animationKind(webp(0x12))).toBe("webp");
    expect(animationKind(webp(0x10))).toBeNull();
  });

  it("finds the acTL chunk of an APNG before the image data", () => {
    expect(animationKind(png(chunk("acTL", [0, 0, 0, 2, 0, 0, 0, 0])))).toBe("png");
    expect(animationKind(png(chunk("tEXt", enc("a\0b"))))).toBeNull();
  });

  it("ignores everything else, including damaged files", () => {
    expect(animationKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
    expect(animationKind(gif(3).slice(0, 20))).toBeNull();
    expect(animationKind(new Uint8Array(0))).toBeNull();
  });
});
