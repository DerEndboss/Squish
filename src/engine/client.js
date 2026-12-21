// A small pool of workers. The UI asks for `run(file, options, { signal, onProgress, thumb })` and gets a promise.
// Aborting drops a job that is still waiting and asks a running one to stop at its next checkpoint.
// The pool shuts its workers down after a quiet minute (they hold WASM memory) and starts them again on demand.

const MAX_WORKERS = 3;
const IDLE_MS = 60_000;

const abortError = () => new DOMException("Aborted", "AbortError");

export function createPool(size = poolSize(), idleMs = IDLE_MS) {
  const workers = [];
  const waiting = [];
  const pending = new Map();
  let nextId = 1;
  let idleTimer = 0;

  function retire(slot) {
    const at = workers.indexOf(slot);
    if (at >= 0) workers.splice(at, 1);
    slot.worker.terminate();
  }

  function settle(job, fn, value) {
    if (job.settled) return;
    job.settled = true;
    fn(value);
  }

  function spawn() {
    const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    const slot = { worker, busy: false };
    worker.onmessage = (event) => onMessage(slot, event.data);
    worker.onerror = (event) => onCrash(slot, event);
    workers.push(slot);
    return slot;
  }

  function onMessage(slot, data) {
    const { id, progress, ...rest } = data;
    const job = pending.get(id);
    if (progress) {
      if (job && !job.settled) job.onProgress?.(progress);
      return;
    }
    pending.delete(id);
    slot.busy = false;
    if (job) settle(job, rest.ok ? job.resolve : job.reject, rest.ok ? rest : new Error(rest.error));
    drain();
  }

  function onCrash(slot, event) {
    for (const [id, job] of pending) {
      if (job.slot === slot) {
        pending.delete(id);
        settle(job, job.reject, new Error(event.message || "Worker crashed"));
      }
    }
    retire(slot);
    drain();
  }

  function drain() {
    while (waiting.length) {
      const slot = workers.find((w) => !w.busy) || (workers.length < size ? spawn() : null);
      if (!slot) return;
      const job = waiting.shift();
      slot.busy = true;
      job.slot = slot;
      pending.set(job.id, job);
      slot.worker.postMessage({ id: job.id, file: job.file, options: job.options, thumb: job.thumb });
    }
    if (!pending.size) scheduleIdle();
  }

  function scheduleIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!pending.size && !waiting.length) dispose();
    }, idleMs);
  }

  function abort(job) {
    const queued = waiting.indexOf(job);
    if (queued >= 0) waiting.splice(queued, 1);
    else if (job.slot && !job.settled) job.slot.worker.postMessage({ cancel: job.id });
    settle(job, job.reject, abortError());
  }

  function dispose() {
    clearTimeout(idleTimer);
    for (const slot of workers) slot.worker.terminate();
    workers.length = 0;
  }

  return {
    run(file, options, { signal, onProgress, thumb = false } = {}) {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(abortError());
        clearTimeout(idleTimer);
        const job = { id: nextId++, file, options, thumb, onProgress, resolve, reject, settled: false };
        signal?.addEventListener("abort", () => abort(job), { once: true });
        waiting.push(job);
        drain();
      });
    },
    dispose,
  };
}

function poolSize() {
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 2 : 2;
  return Math.max(1, Math.min(MAX_WORKERS, cores - 1));
}
