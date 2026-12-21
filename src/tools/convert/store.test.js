import { describe, expect, it, vi } from "vitest";
import { createConvertStore } from "./store.js";

const OPTIONS = { format: "keep", quality: 80, pngMode: "lossless", colors: 128, maxSide: 0, targetBytes: 0, background: "#ffffff" };
const png = (name = "a.png", size = 1000) => Object.assign(new File([new Uint8Array(size)], name, { type: "image/png" }));

/** A pool whose jobs the test finishes by hand, so ordering and cancellation can be checked. */
function manualPool() {
  const jobs = [];
  return {
    jobs,
    run(file, options, hooks = {}) {
      return new Promise((resolve, reject) => {
        const job = { file, options, hooks, resolve, reject };
        hooks.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        jobs.push(job);
      });
    },
    dispose: vi.fn(),
  };
}

const result = (bytes = 100) => ({
  bytes: new Uint8Array(bytes),
  formatId: "webp",
  kept: false,
  width: 10,
  height: 10,
  outWidth: 10,
  outHeight: 10,
  value: null,
  targetMiss: false,
  thumb: new Blob(["t"]),
});
const tick = () => new Promise((r) => setTimeout(r, 0));

function setup(extra = {}) {
  const pool = manualPool();
  const urls = [];
  const revoked = [];
  const store = createConvertStore({
    pool,
    makeUrl: () => {
      urls.push(`blob:${urls.length}`);
      return urls.at(-1);
    },
    revokeUrl: (u) => revoked.push(u),
    ...extra,
  });
  return { store, pool, urls, revoked };
}

describe("convert store", () => {
  it("waits for options, then runs every prepared file with them", async () => {
    const { store, pool } = setup();
    store.addFiles([png("a.png"), png("b.png")]);
    await tick();
    expect(pool.jobs).toHaveLength(0);
    store.setOptions(OPTIONS);
    expect(pool.jobs).toHaveLength(2);
    expect(pool.jobs[0].options).toMatchObject({ format: "keep", keepFormat: "" });
    expect(store.getState().rows.map((r) => r.status)).toEqual(["queued", "queued"]);
  });

  it("finishes a row with a blob result and a thumbnail url", async () => {
    const { store, pool, urls } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png()]);
    await tick();
    pool.jobs[0].hooks.onProgress({ phase: "encode" });
    expect(store.getState().rows[0].status).toBe("working");
    pool.jobs[0].resolve(result(250));
    await tick();
    const [row] = store.getState().rows;
    expect(row).toMatchObject({ status: "done", thumbUrl: "blob:0" });
    expect(row.result).toMatchObject({ size: 250, formatId: "webp" });
    expect(row.result.blob.type).toBe("image/webp");
    expect(urls).toHaveLength(1);
  });

  it("re-runs everything when options change and drops results of the old run", async () => {
    const { store, pool } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png()]);
    await tick();
    const first = pool.jobs[0];
    store.setOptions({ ...OPTIONS, quality: 40 });
    expect(first.hooks.signal.aborted).toBe(true);
    expect(pool.jobs).toHaveLength(2);
    expect(pool.jobs[1].options.quality).toBe(40);
    first.resolve(result(999));
    await tick();
    expect(store.getState().rows[0].result).toBeNull();
    pool.jobs[1].resolve(result(111));
    await tick();
    expect(store.getState().rows[0].result.size).toBe(111);
  });

  it("does nothing when the options did not change", async () => {
    const { store, pool } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png()]);
    await tick();
    store.setOptions({ ...OPTIONS });
    expect(pool.jobs).toHaveLength(1);
  });

  it("turns a worker failure into an error code on that row only", async () => {
    const { store, pool } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png("bad.png"), png("good.png")]);
    await tick();
    pool.jobs[0].reject(new Error("The source image could not be decoded."));
    pool.jobs[1].resolve(result());
    await tick();
    expect(store.getState().rows.map((r) => [r.status, r.error])).toEqual([
      ["error", "unreadable"],
      ["done", null],
    ]);
  });

  it("removes a row: aborts its run and revokes its thumbnail", async () => {
    const { store, pool, revoked } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png()]);
    await tick();
    pool.jobs[0].resolve(result());
    await tick();
    store.remove(store.getState().rows[0].id);
    expect(store.getState().rows).toHaveLength(0);
    expect(revoked).toEqual(["blob:0"]);
  });

  it("opens SVG and HEIC through prepare, one at a time, and keeps other files moving", async () => {
    const order = [];
    const prepare = vi.fn(async (file) => {
      order.push(file.name);
      return { source: png(`${file.name}.png`), keepFormat: file.name.endsWith("heic") ? "jpeg" : "" };
    });
    const { store, pool } = setup({ prepare });
    store.setOptions(OPTIONS);
    const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
    const heic = new File(["x"], "b.heic", { type: "" });
    store.addFiles([svg, heic, png("c.png")]);
    await tick();
    await tick();
    expect(order).toEqual(["c.png", "a.svg", "b.heic"]);
    expect(pool.jobs.map((j) => j.options.keepFormat)).toContain("jpeg");
    expect(store.getState().rows[0].vector).toBe(true);
  });

  it("marks a file that cannot be prepared as failed without a crash", async () => {
    const prepare = vi.fn(async () => {
      throw Object.assign(new Error("x"), { code: "svg" });
    });
    const { store } = setup({ prepare });
    store.setOptions(OPTIONS);
    store.addFiles([new File(["<svg"], "broken.svg", { type: "image/svg+xml" })]);
    await tick();
    expect(store.getState().rows[0]).toMatchObject({ status: "error" });
  });

  it("clears everything and disposes the pool", async () => {
    const { store, pool, revoked } = setup();
    store.setOptions(OPTIONS);
    store.addFiles([png("a.png"), png("b.png")]);
    await tick();
    pool.jobs.forEach((j) => j.resolve(result()));
    await tick();
    store.dispose();
    expect(store.getState().rows).toEqual([]);
    expect(revoked).toHaveLength(2);
    expect(pool.dispose).toHaveBeenCalled();
  });
});
