import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ExportPanel from "./ExportPanel.jsx";

function setup(format, extra = {}) {
  const run = vi.fn(async (file, o) => ({ bytes: new Uint8Array(Math.max(1, (o.quality || 1) * 10)) }));
  const prefs = { export: { format, quality: 85, pngMode: "lossless", colors: 128, scale: 100, target: "", unit: "kB", ...extra } };
  const ed = {
    prefs,
    doc: { bitmap: {}, name: "photo.jpg", file: { size: 5000 } },
    bitmapId: () => 1,
    hasTransparency: () => false,
    exportFile: async () => new Blob(["x"]),
    getPool: () => ({ run }),
    setPref: vi.fn(),
    setExportShortcut: vi.fn(),
    markSaved: vi.fn(),
  };
  render(<ExportPanel ed={ed} snap={{ width: 800, height: 600 }} />);
  return { run };
}

describe("ExportPanel", () => {
  it.each(["jpeg", "webp", "avif"])("offers quality and a target size for %s", (format) => {
    setup(format);
    expect(screen.getByText("Quality")).toBeInTheDocument();
    expect(document.querySelector("#ed-target")).not.toBeNull();
  });

  it("has no quality slider for png and only hints at the target size", () => {
    setup("png");
    expect(screen.queryByText("Quality")).toBeNull();
    expect(document.querySelector("#ed-target")).toBeNull();
    expect(screen.getByText("A target size works with JPEG, WebP and AVIF.")).toBeInTheDocument();
  });

  it("searches the quality when a target size is set", async () => {
    const { run } = setup("jpeg", { target: "0.7", unit: "kB" });
    await waitFor(() => expect(run.mock.calls.length).toBeGreaterThan(1), { timeout: 3000 });
    const qualities = run.mock.calls.map((c) => c[1].quality);
    expect(new Set(qualities).size).toBeGreaterThan(1);
  });

  it("encodes once at the stored quality without a target", async () => {
    const { run } = setup("jpeg");
    await waitFor(() => expect(run).toHaveBeenCalled(), { timeout: 3000 });
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][1].quality).toBe(85);
  });
});
