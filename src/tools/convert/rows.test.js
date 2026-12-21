import { describe, expect, it } from "vitest";
import { createRow, isBusy, rowsReducer, totals } from "./rows.js";

const file = (name, size = 1000) => ({ name, size, type: "image/png" });
const result = (size) => ({ blob: {}, size, formatId: "webp", kept: false });

function ready(...names) {
  let rows = rowsReducer([], { type: "add", rows: names.map((n, i) => createRow(file(n, 1000 * (i + 1)), i + 1)) });
  names.forEach((_, i) => {
    rows = rowsReducer(rows, { type: "prepared", id: i + 1, source: file(names[i]), keepFormat: "" });
  });
  return rows;
}

describe("rowsReducer", () => {
  it("adds rows in the preparing state and marks them queued once prepared", () => {
    const added = rowsReducer([], { type: "add", rows: [createRow(file("a.png"), 1)] });
    expect(added[0]).toMatchObject({ status: "preparing", gen: 0, source: null });
    const prepared = rowsReducer(added, { type: "prepared", id: 1, source: file("a.png"), keepFormat: "jpeg" });
    expect(prepared[0]).toMatchObject({ status: "queued", gen: 1, keepFormat: "jpeg" });
  });

  it("moves through working to done", () => {
    let rows = ready("a.png");
    rows = rowsReducer(rows, { type: "progress", id: 1, gen: 1, progress: { phase: "search", step: 2, steps: 7 } });
    expect(rows[0]).toMatchObject({ status: "working", progress: { step: 2 } });
    rows = rowsReducer(rows, { type: "done", id: 1, gen: 1, result: result(400), thumbUrl: "blob:t" });
    expect(rows[0]).toMatchObject({ status: "done", progress: null, thumbUrl: "blob:t" });
    expect(rows[0].result.size).toBe(400);
  });

  it("drops results and progress that belong to an older generation", () => {
    let rows = ready("a.png");
    rows = rowsReducer(rows, { type: "restart" });
    expect(rows[0]).toMatchObject({ gen: 2, status: "queued" });
    const same = rowsReducer(rows, { type: "done", id: 1, gen: 1, result: result(5) });
    expect(same).toBe(rows);
    expect(rowsReducer(rows, { type: "progress", id: 1, gen: 1, progress: {} })).toBe(rows);
    expect(rowsReducer(rows, { type: "error", id: 1, gen: 1, error: "generic" })).toBe(rows);
  });

  it("keeps the previous result while a restart is running", () => {
    let rows = ready("a.png");
    rows = rowsReducer(rows, { type: "done", id: 1, gen: 1, result: result(400) });
    rows = rowsReducer(rows, { type: "restart" });
    expect(rows[0]).toMatchObject({ status: "queued", result: { size: 400 } });
  });

  it("records an error and keeps a failed row out of restarts that have no source", () => {
    let rows = rowsReducer([], { type: "add", rows: [createRow(file("bad.heic"), 1)] });
    rows = rowsReducer(rows, { type: "failed", id: 1, error: "heic" });
    expect(rows[0]).toMatchObject({ status: "error", error: "heic" });
    expect(rowsReducer(rows, { type: "restart" })[0].status).toBe("error");
  });

  it("removes one row or all", () => {
    const rows = ready("a.png", "b.png");
    expect(rowsReducer(rows, { type: "remove", id: 1 }).map((r) => r.id)).toEqual([2]);
    expect(rowsReducer(rows, { type: "clear" })).toEqual([]);
    expect(rowsReducer(rows, { type: "done", id: 99, gen: 1, result: result(1) })).toBe(rows);
  });
});

describe("totals", () => {
  it("leaves vector files out of the comparison", () => {
    let rows = rowsReducer([], { type: "add", rows: [createRow({ name: "a.svg", size: 200, type: "image/svg+xml" }, 1), createRow(file("b.png", 1000), 2)] });
    rows = rows.map((r) => ({ ...r, source: {}, gen: 1 }));
    rows = rowsReducer(rows, { type: "done", id: 1, gen: 1, result: result(36_000) });
    rows = rowsReducer(rows, { type: "done", id: 2, gen: 1, result: result(400) });
    expect(totals(rows)).toMatchObject({ before: 1000, after: 400, afterAll: 36_400, done: 2 });
  });

  it("sums before and after over the rows with a result", () => {
    let rows = ready("a.png", "b.png", "c.png");
    rows = rowsReducer(rows, { type: "done", id: 1, gen: 1, result: result(500) });
    rows = rowsReducer(rows, { type: "done", id: 2, gen: 1, result: result(1000) });
    rows = rowsReducer(rows, { type: "error", id: 3, gen: 1, error: "unreadable" });
    expect(totals(rows)).toEqual({ count: 3, done: 2, failed: 1, busy: 0, before: 3000, after: 1500, afterAll: 1500 });
    expect(isBusy(rows[0])).toBe(false);
  });
});
