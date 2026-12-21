// Main-thread side of fx.worker.js: one worker, promises per request, and "latest wins" for slider previews.

export function createFx() {
  let worker = null;
  let nextId = 1;
  const pending = new Map();
  let latest = 0;
  let busy = false;
  let waiting = null;

  function ensure() {
    if (worker) return worker;
    worker = new Worker(new URL("./fx.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
      const { id, ok, error, ...rest } = event.data;
      const job = pending.get(id);
      pending.delete(id);
      if (job) (ok ? job.resolve(rest) : job.reject(new Error(error)));
    };
    worker.onerror = (event) => {
      for (const job of pending.values()) job.reject(new Error(event.message || "The image worker stopped"));
      pending.clear();
      worker = null;
    };
    return worker;
  }

  function call(message, transfer = []) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ensure().postMessage({ id, ...message }, transfer);
    });
  }

  async function pump() {
    if (busy || !waiting) return;
    const job = waiting;
    waiting = null;
    busy = true;
    try {
      const { bitmap } = await call({ kind: "preview", steps: job.steps });
      if (job.seq === latest) {
        job.resolve(bitmap);
      } else {
        bitmap.close();
        job.resolve(null);
      }
    } catch (error) {
      job.reject(error);
    } finally {
      busy = false;
      pump();
    }
  }

  function forget() {
    latest += 1;
    waiting?.resolve(null);
    waiting = null;
  }

  return {
    /** Hand the worker an image for previews and applies. The bitmap is cloned, the caller keeps its own. */
    async open(bitmap) {
      forget();
      const copy = await createImageBitmap(bitmap);
      return call({ kind: "open", bitmap: copy }, [copy]);
    },
    /** Preview of the steps on the small copy. Resolves to a bitmap, or null when a newer request replaced it. */
    preview(steps) {
      latest += 1;
      const seq = latest;
      return new Promise((resolve, reject) => {
        waiting?.resolve(null);
        waiting = { seq, steps, resolve, reject };
        pump();
      });
    },
    async apply(steps) {
      forget();
      return (await call({ kind: "apply", steps })).bitmap;
    },
    async once(bitmap, steps) {
      const copy = await createImageBitmap(bitmap);
      return (await call({ kind: "once", bitmap: copy, steps }, [copy])).bitmap;
    },
    /** Draw a new image off the main thread. images: [{ bitmap, x, y }] are transferred (and closed) by the call. */
    async compose(bitmap, { width, height, matrix, strokes, images = [] }) {
      const copy = await createImageBitmap(bitmap);
      const message = { kind: "compose", bitmap: copy, width, height, matrix, strokes, images };
      return (await call(message, [copy, ...images.map((i) => i.bitmap)])).bitmap;
    },
    async resize(bitmap, width, height) {
      const copy = await createImageBitmap(bitmap);
      return (await call({ kind: "resize", bitmap: copy, width, height }, [copy])).bitmap;
    },
    async close() {
      forget();
      if (worker) await call({ kind: "close" }).catch(() => {});
    },
    dispose() {
      forget();
      worker?.terminate();
      worker = null;
      pending.clear();
    },
  };
}
