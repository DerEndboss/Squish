import { describe, expect, it } from "vitest";
import { fitSize, outputName, parseHex, resolveFormat, targetBytesFrom, uniqueNames, usesQuality, DEFAULT_OPTIONS } from "./options.js";

const file = (type) => ({ type });

describe("resolveFormat", () => {
  it("keeps writable formats and falls back to PNG", () => {
    expect(resolveFormat(file("image/jpeg"), DEFAULT_OPTIONS)).toBe("jpeg");
    expect(resolveFormat(file("image/webp"), DEFAULT_OPTIONS)).toBe("webp");
    expect(resolveFormat(file("image/gif"), DEFAULT_OPTIONS)).toBe("png");
    expect(resolveFormat(file(""), DEFAULT_OPTIONS)).toBe("png");
  });

  it("honours an explicit choice and the per-file keep format", () => {
    expect(resolveFormat(file("image/png"), { ...DEFAULT_OPTIONS, format: "avif" })).toBe("avif");
    expect(resolveFormat(file("image/png"), { ...DEFAULT_OPTIONS, keepFormat: "jpeg" })).toBe("jpeg");
    expect(resolveFormat(file("image/png"), { ...DEFAULT_OPTIONS, format: "webp", keepFormat: "jpeg" })).toBe("webp");
  });
});

describe("fitSize", () => {
  it("scales the longest side, keeps the ratio and never enlarges", () => {
    expect(fitSize(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 });
    expect(fitSize(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 });
    expect(fitSize(800, 600, 1000)).toEqual({ width: 800, height: 600 });
    expect(fitSize(800, 600, 0)).toEqual({ width: 800, height: 600 });
    expect(fitSize(10000, 1, 100)).toEqual({ width: 100, height: 1 });
  });
});

describe("names", () => {
  it("swaps the extension", () => {
    expect(outputName("holiday photo.HEIC", "webp")).toBe("holiday photo.webp");
    expect(outputName("noext", "jpeg")).toBe("noext.jpg");
    expect(outputName(".hidden", "png")).toBe(".hidden.png");
  });

  it("makes names unique for a zip", () => {
    expect(uniqueNames(["a.png", "a.png", "b.png", "a.png"])).toEqual(["a.png", "a (2).png", "b.png", "a (3).png"]);
  });
});

describe("target size", () => {
  it("converts to bytes and rejects nonsense", () => {
    expect(targetBytesFrom("200", "kB")).toBe(200_000);
    expect(targetBytesFrom("1.5", "MB")).toBe(1_500_000);
    expect(targetBytesFrom("", "kB")).toBe(0);
    expect(targetBytesFrom("-3", "MB")).toBe(0);
    expect(targetBytesFrom("0.2", "kB")).toBe(0);
    expect(targetBytesFrom("abc", "kB")).toBe(0);
  });
});

describe("colours and quality", () => {
  it("parses hex colours", () => {
    expect(parseHex("#ff8000")).toEqual([255, 128, 0]);
    expect(parseHex("#0f8")).toEqual([0, 255, 136]);
    expect(parseHex("nope")).toEqual([255, 255, 255]);
  });

  it("knows which formats take a quality", () => {
    expect(usesQuality("jpeg")).toBe(true);
    expect(usesQuality("png")).toBe(false);
  });
});
