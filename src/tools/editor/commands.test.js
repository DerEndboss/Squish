import { describe, expect, it, vi } from "vitest";
import { editCommands } from "./commands.js";

const ed = () => ({ undo: vi.fn(), redo: vi.fn(), fit: vi.fn(), zoomTo: vi.fn(), zoomBy: vi.fn(), exportFile: vi.fn() });
const snap = (over = {}) => ({ tool: "move", canUndo: true, canRedo: false, busy: false, ...over });

describe("editCommands", () => {
  it("finds every editing tool by name except the active one, each with its letter", () => {
    const pick = vi.fn();
    const list = editCommands({ ed: ed(), snap: snap(), pick, onOpen: vi.fn() });
    const tools = list.filter((c) => c.id.startsWith("edit.tool."));
    expect(tools).toHaveLength(10);
    expect(tools.map((c) => c.label)).toContain("Crop and rotate");
    expect(tools.map((c) => c.id)).not.toContain("edit.tool.move");
    const crop = tools.find((c) => c.id === "edit.tool.crop");
    expect(crop.keys).toBe("C");
    crop.run();
    expect(pick).toHaveBeenCalledWith("crop");
  });

  it("offers export, history, view and hand-off actions, and replaces the built-in Open", () => {
    const e = ed();
    const pick = vi.fn();
    const onOpen = vi.fn();
    const list = editCommands({ ed: e, snap: snap(), pick, onOpen });
    const by = Object.fromEntries(list.map((c) => [c.id, c]));
    expect(by.open.run).toBe(onOpen);
    by["edit.export"].run();
    expect(pick).toHaveBeenCalledWith("export");
    by["edit.undo"].run();
    by["edit.fit"].run();
    by["edit.actual"].run();
    expect(e.undo).toHaveBeenCalled();
    expect(e.fit).toHaveBeenCalled();
    expect(e.zoomTo).toHaveBeenCalledWith(1);
    expect(by["edit.send.convert"].label).toBe("Send to Convert");
    expect(by["edit.send.trace"].label).toBe("Trace to SVG");
  });

  it("disables what cannot run now: redo without a redo step, export on the export panel, everything while busy", () => {
    const by = (s) => Object.fromEntries(editCommands({ ed: ed(), snap: snap(s), pick: vi.fn(), onOpen: vi.fn() }).map((c) => [c.id, c]));
    expect(by()["edit.redo"].disabled).toBe(true);
    expect(by()["edit.undo"].disabled).toBe(false);
    expect(by({ tool: "export" })["edit.export"].disabled).toBe(true);
    const busy = by({ busy: true });
    expect(busy["edit.undo"].disabled).toBe(true);
    expect(Object.keys(busy).some((id) => id.startsWith("edit.tool."))).toBe(false);
  });
});
