// Main-thread handle on the svgo worker. A newer request makes the older one obsolete (its result is dropped).
export function createOptimizer() {
  let worker = null;
  let nextId = 1;
  const pending = new Map();

  function spawn() {
    worker = new Worker(new URL("./svgo.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
      const { id, ok, data, error } = event.data;
      const job = pending.get(id);
      pending.delete(id);
      if (!job) return;
      if (ok) job.resolve(data);
      else job.reject(new Error(error));
    };
    worker.onerror = (event) => {
      for (const job of pending.values()) job.reject(new Error(event.message || "The optimizer stopped."));
      pending.clear();
      worker = null;
    };
  }

  return {
    run(text, config) {
      if (!worker) spawn();
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, text, config });
      });
    },
    dispose() {
      worker?.terminate();
      worker = null;
      pending.clear();
    },
  };
}
