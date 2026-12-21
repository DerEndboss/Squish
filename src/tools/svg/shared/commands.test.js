import { describe, expect, it, vi } from "vitest";
import { drawCommands, optimizeCommands, traceCommands } from "./commands.js";

const exp = () => ({ download: vi.fn(), copy: vi.fn(), png: vi.fn() });
const ids = (list) => list.map((c) => c.id);

describe("trace palette commands", () => {
  const base = { choose: vi.fn(), sample: vi.fn(), setPreset: vi.fn(), send: vi.fn(), exp: exp() };

  it("offers the sample and every style before a picture is open, but no export", () => {
    const list = traceCommands({ ...base, hasSource: false, ready: false });
    expect(ids(list)).toContain("open");
    expect(ids(list)).toContain("trace.sample");
    expect(list.filter((c) => c.id.startsWith("trace.style.")).length).toBe(6);
    expect(ids(list)).not.toContain("svg.download");
  });

  it("offers export and the hand-offs only when a trace is ready", () => {
    const working = traceCommands({ ...base, hasSource: true, ready: false });
    expect(ids(working)).not.toContain("svg.download");
    expect(ids(working)).not.toContain("trace.sample");
    const ready = traceCommands({ ...base, hasSource: true, ready: true });
    expect(ids(ready)).toEqual(expect.arrayContaining(["svg.download", "svg.copy", "svg.png", "trace.optimize", "trace.draw"]));
  });

  it("runs the chosen style and the hand-off", () => {
    const setPreset = vi.fn();
    const send = vi.fn();
    const list = traceCommands({ ...base, setPreset, send, hasSource: true, ready: true });
    list.find((c) => c.id === "trace.style.photo").run();
    list.find((c) => c.id === "trace.draw").run();
    expect(setPreset).toHaveBeenCalledWith("photo");
    expect(send).toHaveBeenCalledWith("draw");
  });
});

describe("optimize palette commands", () => {
  const base = { choose: vi.fn(), sample: vi.fn(), setView: vi.fn(), send: vi.fn(), exp: exp(), view: "preview" };

  it("switches between preview and code", () => {
    const setView = vi.fn();
    const list = optimizeCommands({ ...base, setView, hasInput: true, ready: true });
    const toggle = list.find((c) => c.id === "optimize.view");
    expect(toggle.label).toBe("Code");
    toggle.run();
    expect(setView).toHaveBeenCalledWith("code");
    const back = optimizeCommands({ ...base, setView, view: "code", hasInput: true, ready: true }).find((c) => c.id === "optimize.view");
    expect(back.label).toBe("Preview");
  });

  it("has the sample and no view switch before a file is open", () => {
    const list = optimizeCommands({ ...base, hasInput: false, ready: false });
    expect(ids(list)).toEqual(["open", "optimize.sample"]);
  });
});

describe("draw palette commands", () => {
  it("lists undo and redo only when there is something to undo or redo", () => {
    const ctx = { choose: vi.fn(), newDoc: vi.fn(), send: vi.fn(), exp: exp(), cmds: { undo: vi.fn(), redo: vi.fn(), fit: vi.fn() } };
    expect(ids(drawCommands({ ...ctx, canUndo: false, canRedo: false }))).not.toEqual(expect.arrayContaining(["draw.undo"]));
    const both = drawCommands({ ...ctx, canUndo: true, canRedo: true });
    expect(ids(both)).toEqual(expect.arrayContaining(["draw.undo", "draw.redo", "draw.new", "svg.download", "draw.optimize"]));
    both.find((c) => c.id === "draw.undo").run();
    expect(ctx.cmds.undo).toHaveBeenCalled();
  });
});
