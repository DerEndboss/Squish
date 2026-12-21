// The list of files as plain data, changed only by this reducer. The store (store.js) does the async work and
// dispatches the outcome; every outcome carries the row's generation, so a result that belongs to old options is dropped.

import { isSvg } from "./prepare.js";

/** status: "preparing" (SVG/HEIC being opened), "queued", "working", "done", "error" */
export function createRow(file, id) {
  return {
    vector: isSvg(file), // an SVG is drawn to pixels, so its size before and after cannot be compared
    id,
    file,
    name: file.name || "image",
    size: file.size,
    type: file.type,
    source: null, // what the pool decodes: the file itself, or a PNG made from an SVG or HEIC
    keepFormat: "",
    status: "preparing",
    gen: 0,
    progress: null,
    result: null,
    thumbUrl: null,
    error: null,
  };
}

const patch = (rows, id, fn) => rows.map((row) => (row.id === id ? fn(row) : row));

const HANDLERS = {
  add: (rows, a) => [...rows, ...a.rows],
  prepared: (rows, a) => patch(rows, a.id, (r) => ({ ...r, source: a.source, keepFormat: a.keepFormat, status: "queued", gen: 1, error: null })),
  failed: (rows, a) => patch(rows, a.id, (r) => ({ ...r, status: "error", error: a.error, progress: null })),
  queue: (rows, a) => patch(rows, a.id, (r) => ({ ...r, status: "queued", progress: null })),
  progress: (rows, a) => patch(rows, a.id, (r) => ({ ...r, status: "working", progress: a.progress })),
  done: (rows, a) => patch(rows, a.id, (r) => ({ ...r, status: "done", progress: null, error: null, result: a.result, thumbUrl: a.thumbUrl || r.thumbUrl })),
  error: (rows, a) => patch(rows, a.id, (r) => ({ ...r, status: "error", progress: null, error: a.error })),
  restart: (rows) => rows.map((r) => (r.source ? { ...r, gen: r.gen + 1, status: "queued", progress: null, error: null } : r)),
  remove: (rows, a) => rows.filter((r) => r.id !== a.id),
  clear: () => [],
};

/** Outcomes of a run carry the generation they were started for; one that does not match the row any more is dropped. */
const GUARDED = new Set(["queue", "progress", "done", "error"]);

export function rowsReducer(rows, action) {
  const handler = HANDLERS[action.type];
  if (!handler) return rows;
  if (action.type === "prepared" || action.type === "failed") return rows.some((r) => r.id === action.id) ? handler(rows, action) : rows;
  if (GUARDED.has(action.type) && !rows.some((r) => r.id === action.id && r.gen === action.gen)) return rows;
  return handler(rows, action);
}

export const isBusy = (row) => row.status === "preparing" || row.status === "queued" || row.status === "working";

/** Totals over the rows that have a result: what the summary card shows. Vector files are left out of before/after. */
export function totals(rows) {
  const done = rows.filter((r) => r.result);
  const compared = done.filter((r) => !r.vector);
  return {
    count: rows.length,
    done: done.length,
    failed: rows.filter((r) => r.status === "error").length,
    busy: rows.filter(isBusy).length,
    before: compared.reduce((sum, r) => sum + r.size, 0),
    after: compared.reduce((sum, r) => sum + r.result.size, 0),
    afterAll: done.reduce((sum, r) => sum + r.result.size, 0),
  };
}
