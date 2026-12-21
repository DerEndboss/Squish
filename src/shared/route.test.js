import { describe, expect, it } from "vitest";
import { entryForHash, findTool, TOOLS } from "../tools/registry.js";
import { currentMode, currentRoute, currentTool, hashFor } from "./route.js";

describe("route", () => {
  it("reads the tool module from the hash and defaults to convert", () => {
    expect(currentTool("")).toBe("convert");
    expect(currentTool("#/edit")).toBe("edit");
    expect(currentTool("#/svg/draw")).toBe("svg");
    expect(currentTool("#/svg?x=1")).toBe("svg");
  });

  it("reads the svg mode and keeps #/svg as Trace", () => {
    expect(currentMode("#/svg")).toBe("trace");
    expect(currentMode("#/svg/optimize")).toBe("optimize");
    expect(currentMode("#/svg/draw")).toBe("draw");
    expect(currentMode("#/svg/nonsense")).toBe("trace");
    expect(currentMode("#/edit")).toBeNull();
    expect(currentRoute("#/svg/draw")).toEqual({ tool: "svg", mode: "draw" });
  });

  it("builds the hash for a tool and mode", () => {
    expect(hashFor("edit")).toBe("#/edit");
    expect(hashFor("svg")).toBe("#/svg");
    expect(hashFor("svg", "trace")).toBe("#/svg");
    expect(hashFor("svg", "draw")).toBe("#/svg/draw");
  });
});

describe("registry", () => {
  it("lists five entries in two groups, each hash resolving back to its entry", () => {
    expect(TOOLS.map((t) => t.id)).toEqual(["convert", "edit", "trace", "optimize", "draw"]);
    expect(new Set(TOOLS.map((t) => t.group))).toEqual(new Set(["images", "vector"]));
    for (const t of TOOLS) expect(entryForHash(t.hash)).toBe(t);
  });

  it("maps a module and mode to an entry and falls back to Convert", () => {
    expect(findTool("svg", "optimize").id).toBe("optimize");
    expect(findTool("svg", null).id).toBe("trace");
    expect(findTool("edit", null).id).toBe("edit");
    expect(findTool("nope", null).id).toBe("convert");
  });

  it("shares one lazy module between the three svg entries", () => {
    expect(TOOLS.filter((t) => t.module === "svg")).toHaveLength(3);
  });
});
