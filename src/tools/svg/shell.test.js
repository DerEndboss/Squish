import { describe, expect, it, vi } from "vitest";
import { handOff, send, subscribe } from "./bus.js";
import { looksLikeSvg, splitFiles, targetFor } from "./files.js";
import { importNotices } from "./draw/notices.js";
import { clearDoc, loadDoc, saveDoc, validDoc } from "./draw/storage.js";
import { parseSvg } from "./doc/parse.js";
import { emptyDoc, createRect } from "./doc/shapes.js";

describe("bus", () => {
  it("delivers to a subscriber", () => {
    const got = [];
    const off = subscribe("t1", (p) => got.push(p));
    send("t1", { n: 1 });
    off();
    expect(got).toEqual([{ n: 1 }]);
  });

  it("holds a payload until the mode mounts, even across a remount in between", async () => {
    send("t2", { n: 2 });
    const got = [];
    const first = subscribe("t2", (p) => got.push(["first", p.n]));
    first(); // strict-mode style cleanup before the microtask runs
    const second = subscribe("t2", (p) => got.push(["second", p.n]));
    await Promise.resolve();
    second();
    expect(got).toEqual([["second", 2]]);
  });
});

describe("hand-off", () => {
  it("delivers the work and switches the mode in the hash", () => {
    const got = [];
    const off = subscribe("optimize", (p) => got.push(p));
    handOff("optimize", { kind: "svg", text: "<svg/>", name: "a.svg" });
    expect(location.hash).toBe("#/svg/optimize");
    handOff("trace", { kind: "files", files: [] });
    expect(location.hash).toBe("#/svg");
    off();
    expect(got).toHaveLength(1);
  });
});

describe("file routing", () => {
  const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
  const png = new File(["x"], "a.png", { type: "image/png" });
  it("splits svg from pictures and picks a target", () => {
    expect(splitFiles([svg, png])).toEqual({ svg: [svg], raster: [png] });
    expect(targetFor("svg", "draw")).toBe("draw");
    expect(targetFor("svg", "trace")).toBe("optimize");
    expect(targetFor("raster", "draw")).toBe("trace");
    expect(looksLikeSvg("hello <svg viewBox='0 0 1 1'>")).toBe(true);
    expect(looksLikeSvg("plain text")).toBe(false);
  });
});

function fakeStorage(limit = Infinity) {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > limit) throw new Error("quota");
      data.set(k, v);
    },
    removeItem: (k) => data.delete(k),
  };
}

describe("autosave", () => {
  it("round trips a document", () => {
    const store = fakeStorage();
    const doc = { ...emptyDoc(64, 32), nodes: [createRect(1, 2, 10, 20)] };
    expect(saveDoc(doc, store)).toBe(true);
    expect(loadDoc(store)).toEqual(doc);
    clearDoc(store);
    expect(loadDoc(store)).toBeNull();
  });

  it("survives a full or missing store and rejects broken data", () => {
    expect(saveDoc(emptyDoc(10, 10), fakeStorage(5))).toBe(false);
    expect(saveDoc(emptyDoc(10, 10), null)).toBe(false);
    const store = fakeStorage();
    store.setItem("squish.svg.draw.v1", "{nope");
    expect(loadDoc(store)).toBeNull();
    expect(validDoc({ width: 0, height: 5, nodes: [] })).toBe(false);
    expect(validDoc({ width: 5, height: 5, nodes: [{ type: "rect" }] })).toBe(false);
    expect(validDoc({ width: 5, height: 5, nodes: [] })).toBe(true);
  });
});

describe("import notices", () => {
  it("is quiet for plain shapes and loud about what was dropped", () => {
    const clean = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="5" height="5"/></svg>');
    expect(importNotices(clean.notes, clean.report)).toEqual([]);
    const dirty = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>x()</script><rect width="5" height="5" onclick="y()"/><image href="https://e.test/a.png"/></svg>');
    const lines = importNotices(dirty.notes, dirty.report).join(" ");
    expect(lines).toMatch(/Removed for safety/);
    expect(lines).toMatch(/scripts/);
    expect(lines).toMatch(/event handlers/);
  });
});

describe("keyboard", () => {
  it("is exercised through the real handler", async () => {
    const { handleKey } = await import("./draw/shortcuts.js");
    const cmds = Object.fromEntries(["undo", "redo", "copy", "cut", "duplicate", "selectAll", "group", "ungroup", "order", "flip", "zoom", "fit", "actualSize", "remove", "nudge", "setTool", "paste"].map((k) => [k, vi.fn()]));
    const extra = { escape: vi.fn(), enter: vi.fn(), download: vi.fn() };
    const key = (init) => handleKey({ key: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...init }, cmds, extra);
    expect(key({ key: "z", ctrlKey: true })).toBe(true);
    expect(cmds.undo).toHaveBeenCalled();
    key({ key: "z", ctrlKey: true, shiftKey: true });
    expect(cmds.redo).toHaveBeenCalled();
    key({ key: "ArrowRight", shiftKey: true });
    expect(cmds.nudge).toHaveBeenCalledWith(10, 0);
    key({ key: "r" });
    expect(cmds.setTool).toHaveBeenCalledWith("rect");
    key({ key: "]", ctrlKey: true });
    expect(cmds.order).toHaveBeenCalledWith("front");
    expect(key({ key: "q" })).toBe(false);
    expect(key({ key: "r", altKey: true })).toBe(false);
    key({ key: "s", ctrlKey: true });
    expect(extra.download).toHaveBeenCalled();
    expect(key({ key: "v", ctrlKey: true })).toBe(false);
  });
});
