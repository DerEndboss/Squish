// Web worker: receives { id, file, options, thumb } and answers { id, ok, ... }, with { id, progress } on the way.
// { cancel: id } asks to stop a running job at its next checkpoint (between the encodes of a target-size search).
import { processFile } from "./pipeline.js";

const cancelled = new Set();
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function hooksFor(id, thumb) {
  const check = () => {
    if (cancelled.has(id)) throw new Error("cancelled");
  };
  return { thumb, tick, check, shouldStop: () => cancelled.has(id), onProgress: (progress) => self.postMessage({ id, progress }) };
}

self.onmessage = async (event) => {
  const { id, file, options, thumb, cancel } = event.data;
  if (cancel) {
    cancelled.add(cancel);
    return;
  }
  try {
    await tick();
    const hooks = hooksFor(id, thumb);
    hooks.check();
    const result = await processFile(file, options, hooks);
    self.postMessage({ id, ok: true, ...result }, [result.bytes.buffer]);
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || String(error), cancelled: cancelled.has(id) });
  } finally {
    cancelled.delete(id);
  }
};
