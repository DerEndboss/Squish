import { describe, expect, it, vi } from "vitest";
import { convertCommands } from "./commands.js";

describe("convertCommands", () => {
  it("lists only what can be done now, each with an id, a label and something to run", () => {
    const ctx = { choose: vi.fn(), download: vi.fn(), clear: vi.fn() };
    expect(convertCommands({ ...ctx, hasRows: false, canDownload: false }).map((c) => c.id)).toEqual(["open"]);
    const all = convertCommands({ ...ctx, hasRows: true, canDownload: true, single: false });
    expect(all.map((c) => c.label)).toEqual(["Add images", "Download all (.zip)", "Clear"]);
    expect(all.map((c) => c.keys)).toEqual(["Mod+O", "Mod+S", undefined]);
    all[1].run();
    expect(ctx.download).toHaveBeenCalled();
    expect(convertCommands({ ...ctx, hasRows: true, canDownload: true, single: true })[1].label).toBe("Download");
  });
});
