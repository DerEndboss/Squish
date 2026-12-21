import { afterEach, describe, expect, it, vi } from "vitest";
import { loadBitmap } from "./load.js";

afterEach(() => vi.unstubAllGlobals());

describe("loadBitmap", () => {
  it("returns the decoded bitmap", async () => {
    const bitmap = { width: 40, height: 30, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    await expect(loadBitmap(new File(["x"], "a.png", { type: "image/png" }))).resolves.toBe(bitmap);
  });

  it("refuses a corrupt raster instead of opening a blank canvas", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode")));
    // An <img> would accept a truncated JPEG and paint nothing: it must not be reached for a raster file.
    const image = vi.fn();
    vi.stubGlobal("Image", image);
    await expect(loadBitmap(new File(["x"], "cut.jpg", { type: "image/jpeg" }))).rejects.toThrow("This file could not be opened as an image.");
    expect(image).not.toHaveBeenCalled();
  });

  it("refuses an image over the size limit", async () => {
    const bitmap = { width: 20000, height: 10, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    await expect(loadBitmap(new File(["x"], "w.png", { type: "image/png" }))).rejects.toMatchObject({ code: "too-large" });
    expect(bitmap.close).toHaveBeenCalled();
  });
});
