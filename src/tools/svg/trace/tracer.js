// Main-thread handle on the trace worker. One job at a time: a new request terminates a running trace (the library is
// synchronous and cannot be interrupted) and starts again on a fresh worker.
export class CancelledError extends Error {
  constructor() {
    super("cancelled");
    this.cancelled = true;
  }
}

export function createTracer() {
  let worker = null;
  let nextId = 1;
  let job = null;

  function spawn() {
    worker = new Worker(new URL("./trace.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
      const { id, ok, error, ...rest } = event.data;
      if (!job || job.id !== id) return;
      const done = job;
      job = null;
      if (ok) done.resolve(rest);
      else done.reject(new Error(error));
    };
    worker.onerror = (event) => {
      if (!job) return;
      const done = job;
      job = null;
      done.reject(new Error(event.message || "The trace worker stopped."));
    };
  }

  function cancel() {
    if (job) {
      job.reject(new CancelledError());
      job = null;
      worker?.terminate();
      worker = null;
    }
  }

  return {
    /** Traces `file` with params. Resolves { svg, paths, nodes, width, height, scaled, ms }. */
    run(file, key, params, maxSide) {
      cancel();
      if (!worker) spawn();
      const id = nextId++;
      return new Promise((resolve, reject) => {
        job = { id, resolve, reject };
        worker.postMessage({ id, file, key, params, maxSide });
      });
    },
    cancel,
    dispose() {
      cancel();
      worker?.terminate();
      worker = null;
    },
  };
}
