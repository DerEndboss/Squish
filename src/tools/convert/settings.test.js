import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_KEY, engineOptions, loadSettings, maxSideOf, sanitizeSettings, saveSettings, targetInvalid } from "./settings.js";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

describe("sanitizeSettings", () => {
  it("returns the defaults for junk", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("x")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ format: "gif", quality: "abc", size: "99", background: "red" })).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back to the default for an empty or tiny custom side", () => {
    expect(sanitizeSettings({ customSide: "" }).customSide).toBe(DEFAULT_SETTINGS.customSide);
    expect(sanitizeSettings({ customSide: 3 }).customSide).toBe(DEFAULT_SETTINGS.customSide);
    expect(sanitizeSettings({ customSide: 800 }).customSide).toBe(800);
  });

  it("keeps valid values and clamps numbers", () => {
    const s = sanitizeSettings({
      format: "webp",
      quality: 500,
      colors: 1,
      size: "1280",
      customSide: 5,
      targetOn: true,
      targetUnit: "MB",
      background: "#AABBCC",
    });
    expect(s).toMatchObject({ format: "webp", quality: 100, colors: 2, size: "1280", customSide: 1600, targetOn: true, targetUnit: "MB", background: "#aabbcc" });
  });
});

describe("persistence", () => {
  it("round-trips through storage", () => {
    const storage = memory();
    saveSettings({ ...DEFAULT_SETTINGS, format: "avif", quality: 42 }, storage);
    expect(storage.getItem(SETTINGS_KEY)).toContain("avif");
    expect(loadSettings(storage)).toMatchObject({ format: "avif", quality: 42 });
  });

  it("survives broken storage", () => {
    expect(loadSettings({ getItem: () => "{not json" })).toEqual(DEFAULT_SETTINGS);
    expect(
      loadSettings({
        getItem: () => {
          throw new Error("denied");
        },
      }),
    ).toEqual(DEFAULT_SETTINGS);
    expect(() =>
      saveSettings(DEFAULT_SETTINGS, {
        setItem: () => {
          throw new Error("full");
        },
      }),
    ).not.toThrow();
  });
});

describe("engineOptions", () => {
  it("maps the UI model to worker options", () => {
    expect(engineOptions(DEFAULT_SETTINGS)).toMatchObject({ format: "keep", maxSide: 0, targetBytes: 0 });
    const s = { ...DEFAULT_SETTINGS, size: "custom", customSide: 1111, targetOn: true, targetValue: "1.5", targetUnit: "MB" };
    expect(engineOptions(s)).toMatchObject({ maxSide: 1111, targetBytes: 1_500_000 });
    expect(maxSideOf({ ...DEFAULT_SETTINGS, size: "800" })).toBe(800);
    expect(maxSideOf({ ...DEFAULT_SETTINGS, size: "custom", customSide: "" })).toBe(0);
    expect(maxSideOf({ ...DEFAULT_SETTINGS, size: "custom", customSide: 99999 })).toBe(16384);
  });

  it("turns an unusable target number into no target and flags it", () => {
    const s = { ...DEFAULT_SETTINGS, targetOn: true, targetValue: "" };
    expect(engineOptions(s).targetBytes).toBe(0);
    expect(targetInvalid(s)).toBe(true);
    expect(targetInvalid({ ...s, targetValue: "300" })).toBe(false);
    expect(targetInvalid(DEFAULT_SETTINGS)).toBe(false);
  });
});
