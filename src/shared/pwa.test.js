import { describe, expect, it } from "vitest";
import { isIos, takeSharedFiles } from "./pwa.js";

describe("isIos", () => {
  it("recognises iPhone and iPad user agents", () => {
    expect(isIos({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" })).toBe(true);
    expect(isIos({ userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)" })).toBe(true);
  });

  it("recognises iPadOS, which reports a Mac with a touch screen", () => {
    expect(isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
  });

  it("leaves desktops and Android alone", () => {
    expect(isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)" })).toBe(false);
  });
});

function fakeStore(entries) {
  const map = new Map(entries);
  const cache = {
    keys: async () => [...map.keys()],
    match: async (key) => map.get(key),
    delete: async (key) => map.delete(key),
  };
  return { open: async () => cache, map };
}

describe("takeSharedFiles", () => {
  it("rebuilds the shared images with their names and types, then empties the cache", async () => {
    const png = new Response("abc", { headers: { "content-type": "image/png", "x-file-name": encodeURIComponent("holiday photo.png") } });
    const store = fakeStore([["file-0", png]]);
    const files = await takeSharedFiles(store);
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("holiday photo.png");
    expect(files[0].type).toBe("image/png");
    expect(files[0].size).toBe(3);
    expect(store.map.size).toBe(0);
  });

  it("returns nothing without a cache", async () => {
    expect(await takeSharedFiles(null)).toEqual([]);
    expect(await takeSharedFiles(fakeStore([]))).toEqual([]);
  });
});
