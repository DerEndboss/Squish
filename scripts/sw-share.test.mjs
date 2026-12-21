// @vitest-environment node
// Runs the rendered service worker in a vm with a fake cache and drives its share-target handler.
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { renderWorker } from "./vite-sw.mjs";

const SCOPE = "https://squish.test/";

function boot() {
  const stored = new Map();
  const listeners = {};
  const caches = {
    open: async () => ({ put: async (key, response) => stored.set(typeof key === "string" ? key : key.url, response), match: async () => undefined, keys: async () => [] }),
    keys: async () => [],
  };
  const self = { addEventListener: (type, fn) => (listeners[type] = fn), location: { origin: "https://squish.test" }, registration: { scope: SCOPE }, clients: { claim() {} } };
  vm.runInNewContext(renderWorker({ version: "t", precache: [], all: [] }), { self, caches, URL, Request, Response, Headers, FormData, File });
  return { stored, share: (headers, files) => post(listeners.fetch, headers, files) };
}

async function post(onFetch, headers, files) {
  const body = new FormData();
  for (const f of files) body.append("images", f);
  const request = new Request(`${SCOPE}share-target/`, { method: "POST", body, headers });
  let answer;
  onFetch({ request, respondWith: (p) => (answer = p) });
  return answer;
}

const png = (name = "a.png", size = 4) => new File([new Uint8Array(size)], name, { type: "image/png" });

describe("share target", () => {
  it("parks images from the share sheet (no Origin) and opens Convert", async () => {
    const sw = boot();
    const res = await sw.share({}, [png("a.png"), png("b.png")]);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${SCOPE}?shared=1#/convert`);
    expect(sw.stored.size).toBe(2);
  });

  it("accepts a post from the app itself", async () => {
    const sw = boot();
    await sw.share({ origin: "https://squish.test" }, [png()]);
    expect(sw.stored.size).toBe(1);
  });

  it("refuses a post from another site and caches nothing", async () => {
    const sw = boot();
    const res = await sw.share({ origin: "https://evil.example" }, [png("attacker.png")]);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(SCOPE);
    expect(sw.stored.size).toBe(0);
  });

  it("keeps only images, and HEIC by name when the type is empty", async () => {
    const sw = boot();
    await sw.share({}, [png(), new File(["x"], "notes.txt", { type: "text/plain" }), new File(["x"], "IMG_1.HEIC", { type: "" }), new File(["x"], "run.exe", { type: "application/x-msdownload" })]);
    expect(sw.stored.size).toBe(2);
  });

  it("caps the number of files", async () => {
    const sw = boot();
    await sw.share({}, Array.from({ length: 130 }, (_, i) => png(`${i}.png`, 1)));
    expect(sw.stored.size).toBe(100);
  });
});
