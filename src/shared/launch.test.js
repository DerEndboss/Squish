import { describe, expect, it, vi } from "vitest";
import { filesFromHandles, initLaunch, routeLaunchFiles, splitLaunchFiles } from "./launch.js";

const file = (name, type = "") => new File(["x"], name, { type });
const handle = (f) => ({ getFile: async () => f });

describe("open with Squish", () => {
  it("splits pictures from SVG files and drops everything else", () => {
    const { raster, svg } = splitLaunchFiles([file("a.png", "image/png"), file("b.SVG"), file("c.heic"), file("notes.txt", "text/plain")]);
    expect(raster.map((f) => f.name)).toEqual(["a.png", "c.heic"]);
    expect(svg.map((f) => f.name)).toEqual(["b.SVG"]);
  });

  it("sends pictures to Convert and SVG files to Optimize", () => {
    const send = vi.fn();
    expect(routeLaunchFiles([file("a.jpg", "image/jpeg")], send)).toBe(1);
    expect(send).toHaveBeenCalledWith("convert", [expect.objectContaining({ name: "a.jpg" })]);
    send.mockClear();
    routeLaunchFiles([file("logo.svg", "image/svg+xml")], send);
    expect(send).toHaveBeenCalledWith("svg", [expect.objectContaining({ name: "logo.svg" })], "optimize");
  });

  it("ends on Convert when pictures and SVG files arrive together", () => {
    const calls = [];
    routeLaunchFiles([file("a.png", "image/png"), file("b.svg")], (tool) => calls.push(tool));
    expect(calls).toEqual(["svg", "convert"]);
  });

  it("sends nothing for a launch without images", () => {
    const send = vi.fn();
    expect(routeLaunchFiles([file("a.txt", "text/plain")], send)).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("skips file handles that cannot be read", async () => {
    const files = await filesFromHandles([handle(file("a.png", "image/png")), { getFile: async () => { throw new Error("gone"); } }]);
    expect(files.map((f) => f.name)).toEqual(["a.png"]);
  });

  it("consumes the launch queue of an installed app, and does nothing without one", async () => {
    expect(initLaunch(undefined)).toBe(false);
    expect(initLaunch({})).toBe(false);
    let consumer;
    const send = vi.fn();
    expect(initLaunch({ setConsumer: (fn) => (consumer = fn) }, send)).toBe(true);
    await consumer({ files: [] });
    expect(send).not.toHaveBeenCalled();
    await consumer({ files: [handle(file("a.webp", "image/webp"))] });
    expect(send).toHaveBeenCalledWith("convert", [expect.objectContaining({ name: "a.webp" })]);
  });
});
