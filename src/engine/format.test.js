import { describe, expect, it } from "vitest";
import { formatBytes, formatDimensions, formatPercent, formatTarget, savedPercent } from "./format.js";

describe("formatBytes", () => {
  it("uses decimal units with sensible digits", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(999)).toBe("999 B");
    expect(formatBytes(1536)).toBe("1.54 kB");
    expect(formatBytes(48_300)).toBe("48.3 kB");
    expect(formatBytes(512_000)).toBe("512 kB");
    expect(formatBytes(12_400_000)).toBe("12.4 MB");
    expect(formatBytes(3_100_000_000)).toBe("3.10 GB");
  });

  it("does not choke on bad input", () => {
    expect(formatBytes(NaN)).toBe("-");
    expect(formatBytes(-1)).toBe("-");
  });
});

describe("savedPercent", () => {
  it("is positive when smaller and negative when the file grew", () => {
    expect(savedPercent(1000, 250)).toBe(75);
    expect(savedPercent(1000, 1000)).toBe(0);
    expect(savedPercent(1000, 1100)).toBe(-10);
    expect(savedPercent(0, 10)).toBe(0);
  });
});

describe("formatDimensions", () => {
  it("joins width and height", () => {
    expect(formatDimensions(1920, 1080)).toBe("1920 × 1080");
  });
});

describe("formatTarget", () => {
  it("echoes round targets the way they were typed", () => {
    expect(formatTarget(2000)).toBe("2 kB");
    expect(formatTarget(200_000)).toBe("200 kB");
    expect(formatTarget(1_000_000)).toBe("1 MB");
    expect(formatTarget(1_500_000)).toBe("1.5 MB");
    expect(formatTarget(1234)).toBe("1.23 kB");
  });
});

describe("formatPercent", () => {
  it("writes a whole percent the English way", () => {
    expect(formatPercent(58)).toBe("58%");
    expect(formatPercent(0)).toBe("0%");
  });
});
