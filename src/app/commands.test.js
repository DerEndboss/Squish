import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { commandsFor, rankCommands, registerCommands, useCommands } from "./commands.js";

const cmd = (id, label, extra = {}) => ({ id, label, run: () => {}, ...extra });

describe("command registry", () => {
  it("registers per entry and removes exactly what the caller added", () => {
    const off = registerCommands("convert", [cmd("a", "Add images")]);
    const other = registerCommands("convert", [cmd("b", "Clear")]);
    expect(commandsFor("convert").map((c) => c.id)).toEqual(["a", "b"]);
    expect(commandsFor("edit")).toEqual([]);
    off();
    expect(commandsFor("convert").map((c) => c.id)).toEqual(["b"]);
    other();
    expect(commandsFor("convert")).toEqual([]);
  });

  it("keeps two registrations of the same list apart (StrictMode mounts effects twice)", () => {
    const list = [cmd("a", "Add images")];
    const first = registerCommands("convert", list);
    const second = registerCommands("convert", list);
    first();
    expect(commandsFor("convert")).toHaveLength(1);
    second();
    expect(commandsFor("convert")).toHaveLength(0);
  });

  it("useCommands registers while mounted and active", () => {
    const list = [cmd("undo", "Undo")];
    const { rerender, unmount } = renderHook(({ active }) => useCommands("edit", list, active), { initialProps: { active: true } });
    expect(commandsFor("edit")).toHaveLength(1);
    rerender({ active: false });
    expect(commandsFor("edit")).toHaveLength(0);
    rerender({ active: true });
    expect(commandsFor("edit")).toHaveLength(1);
    unmount();
    expect(commandsFor("edit")).toHaveLength(0);
  });

  it("ignores an empty or missing list", () => {
    renderHook(() => useCommands("edit", undefined));
    renderHook(() => useCommands("edit", []));
    expect(commandsFor("edit")).toHaveLength(0);
  });
});

describe("ranking", () => {
  const list = [cmd("t", "Change theme", { keywords: ["dark", "light"] }), cmd("g", "Go to Trace", { hint: "Vector", keywords: ["svg"] }), cmd("o", "Open files")];

  it("keeps the order for an empty query", () => {
    expect(rankCommands(list, "  ")).toBe(list);
  });

  it("matches label, hint and keywords, best first", () => {
    expect(rankCommands(list, "svg").map((c) => c.id)).toEqual(["g"]);
    expect(rankCommands(list, "vector").map((c) => c.id)).toEqual(["g"]);
    expect(rankCommands(list, "dark").map((c) => c.id)).toEqual(["t"]);
    expect(rankCommands(list, "op").map((c) => c.id)[0]).toBe("o");
    expect(rankCommands(list, "nothing here")).toEqual([]);
  });

  it("does not run anything while ranking", () => {
    const run = vi.fn();
    rankCommands([{ id: "x", label: "X", run }], "x");
    expect(run).not.toHaveBeenCalled();
  });
});
