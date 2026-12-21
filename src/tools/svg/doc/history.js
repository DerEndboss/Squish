// Undo and redo over immutable snapshots. `present` may change many times during a drag via `replace`; `commit` records a step.
const LIMIT = 100;

export function createHistory(present) {
  return { past: [], present, future: [] };
}

/** Records the present as an undo step and makes `next` the new present. Ignores a no-op. */
export function commit(h, next, base = h.present) {
  if (next === base && next === h.present) return h;
  const past = [...h.past, base].slice(-LIMIT);
  return { past, present: next, future: [] };
}

/** Changes the present without recording a step (live feedback while dragging). */
export function replace(h, next) {
  return next === h.present ? h : { ...h, present: next };
}

export function undo(h) {
  if (!h.past.length) return h;
  const previous = h.past.at(-1);
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo(h) {
  if (!h.future.length) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest };
}

export const canUndo = (h) => h.past.length > 0;
export const canRedo = (h) => h.future.length > 0;
