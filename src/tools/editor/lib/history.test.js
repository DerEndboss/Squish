import { describe, expect, it } from "vitest";
import { History } from "./history.js";

describe("History", () => {
  it("starts with one entry and nothing to undo", () => {
    const h = new History();
    h.reset("a", 10, "open");
    expect(h.current.state).toBe("a");
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
    expect(h.dirty).toBe(false);
  });

  it("undoes and redoes", () => {
    const h = new History();
    h.reset("a", 1);
    h.push("b", 1, "crop");
    h.push("c", 1, "blur");
    expect(h.depth).toBe(2);
    expect(h.undo().state).toBe("b");
    expect(h.undo().state).toBe("a");
    expect(h.undo()).toBeNull();
    expect(h.redo().state).toBe("b");
    expect(h.canRedo).toBe(true);
  });

  it("drops the redo branch when a new step is pushed", () => {
    const dropped = [];
    const h = new History({ onDrop: (s) => dropped.push(s) });
    h.reset("a", 1);
    h.push("b", 1);
    h.push("c", 1);
    h.undo();
    h.undo();
    h.push("x", 1);
    expect(dropped).toEqual(["b", "c"]);
    expect(h.canRedo).toBe(false);
    expect(h.current.state).toBe("x");
  });

  it("evicts the oldest entries over the budget but keeps the current one", () => {
    const dropped = [];
    const h = new History({ budget: 25, onDrop: (s) => dropped.push(s) });
    h.reset("a", 10);
    h.push("b", 10);
    h.push("c", 10);
    expect(dropped).toEqual(["a"]);
    expect(h.depth).toBe(1);
    h.push("huge", 100);
    expect(h.current.state).toBe("huge");
    expect(h.entries).toHaveLength(1);
    expect(h.canUndo).toBe(false);
  });

  it("tracks unsaved changes", () => {
    const h = new History();
    h.reset("a", 1);
    h.push("b", 1);
    expect(h.dirty).toBe(true);
    h.markSaved();
    expect(h.dirty).toBe(false);
    h.undo();
    expect(h.dirty).toBe(true);
    h.redo();
    expect(h.dirty).toBe(false);
  });

  it("frees everything on clear", () => {
    const dropped = [];
    const h = new History({ onDrop: (s) => dropped.push(s) });
    h.reset("a", 1);
    h.push("b", 1);
    h.clear();
    expect(dropped).toEqual(["a", "b"]);
    expect(h.current).toBeNull();
  });
});
