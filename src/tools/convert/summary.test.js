import { describe, expect, it } from "vitest";
import { summaryModel } from "./summary.js";

const done = (id, size, out, extra = {}) => ({ id, status: "done", size, vector: false, result: { size: out }, ...extra });
const busy = (id) => ({ id, status: "working", size: 1000, vector: false, result: null });
const failed = (id) => ({ id, status: "error", size: 1000, vector: false, result: null });

describe("summaryModel", () => {
  it("compares the sizes of the files that have a result and is ready to download once nothing runs", () => {
    const m = summaryModel([done(1, 40_000, 10_000), done(2, 60_000, 20_000)]);
    expect(m.compare).toEqual({ before: 100_000, after: 30_000 });
    expect(m.canDownload).toBe(true);
    expect(m.single).toBe(false);
    expect(m.grew).toBe(false);
  });

  it("is not ready while a file is still running, and counts the finished ones", () => {
    const m = summaryModel([done(1, 40_000, 10_000), busy(2)]);
    expect(m.idle).toBe(false);
    expect(m.canDownload).toBe(false);
    expect(m.finished).toBe(1);
  });

  it("downloads one file as it is when one was converted and the others failed", () => {
    const m = summaryModel([done(1, 40_000, 10_000), failed(2)]);
    expect(m.single).toBe(true);
    expect(m.canDownload).toBe(true);
  });

  it("reports nothing converted when every file failed", () => {
    const m = summaryModel([failed(1), failed(2)]);
    expect(m.nothing).toBe(true);
    expect(m.canDownload).toBe(false);
    expect(m.compare).toBeNull();
  });

  it("leaves vector files out of the comparison and notes when the batch grew", () => {
    expect(summaryModel([done(1, 3000, 90_000, { vector: true })]).compare).toBeNull();
    expect(summaryModel([done(1, 10_000, 12_000)]).grew).toBe(true);
  });
});
