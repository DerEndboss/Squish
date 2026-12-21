// The Convert tool's state lives outside React, in one store for the whole page: the list survives a trip to the
// Edit tab and back, and StrictMode or remounting cannot start work twice. React reads it with useSyncExternalStore.
import { useSyncExternalStore } from "react";
import { createPool } from "../../engine/client.js";
import { mimeOf } from "../../engine/options.js";
import { errorCode } from "./errors.js";
import { needsPrepare, prepareFile } from "./prepare.js";
import { createRow, rowsReducer } from "./rows.js";

export function createConvertStore({ pool = createPool(), prepare = prepareFile, makeUrl = (b) => URL.createObjectURL(b), revokeUrl = (u) => URL.revokeObjectURL(u) } = {}) {
  let state = { rows: [], options: null };
  let optionsKey = "";
  let nextId = 1;
  let chain = Promise.resolve();
  const listeners = new Set();
  const controllers = new Map();

  function emit(next) {
    state = next;
    listeners.forEach((fn) => fn());
  }

  function dispatch(action) {
    const rows = rowsReducer(state.rows, action);
    if (rows !== state.rows) emit({ ...state, rows });
  }

  const find = (id) => state.rows.find((r) => r.id === id);

  function abortRun(id) {
    controllers.get(id)?.abort();
    controllers.delete(id);
  }

  async function finish(id, gen, res) {
    const row = find(id);
    if (!row || row.gen !== gen) return;
    const result = {
      blob: new Blob([res.bytes], { type: mimeOf(res.formatId) }),
      size: res.bytes.byteLength,
      formatId: res.formatId,
      kept: res.kept,
      width: res.width,
      height: res.height,
      outWidth: res.outWidth,
      outHeight: res.outHeight,
      value: res.value,
      targetMiss: res.targetMiss,
      animationLost: Boolean(res.animationLost),
      targetBytes: state.options.targetBytes,
    };
    const thumbUrl = res.thumb && !row.thumbUrl ? makeUrl(res.thumb) : null;
    dispatch({ type: "done", id, gen, result, thumbUrl });
  }

  function startRow(id) {
    const row = find(id);
    if (!row || !row.source || !state.options) return;
    abortRun(id);
    const controller = new AbortController();
    controllers.set(id, controller);
    const { gen } = row;
    dispatch({ type: "queue", id, gen });
    pool
      .run(row.source, { ...state.options, keepFormat: row.keepFormat }, {
        signal: controller.signal,
        thumb: !row.thumbUrl,
        onProgress: (progress) => dispatch({ type: "progress", id, gen, progress }),
      })
      .then((res) => finish(id, gen, res))
      .catch((error) => {
        if (controller.signal.aborted || error?.name === "AbortError") return;
        dispatch({ type: "error", id, gen, error: errorCode(error) });
      });
  }

  async function prepareRow(row) {
    try {
      const { source, keepFormat } = await prepare(row.file);
      if (!find(row.id)) return;
      dispatch({ type: "prepared", id: row.id, source, keepFormat });
      startRow(row.id);
    } catch (error) {
      dispatch({ type: "failed", id: row.id, error: errorCode(error) });
    }
  }

  function enqueue(row) {
    if (needsPrepare(row.file)) {
      // SVG and HEIC work on the main thread: one at a time, so a folder of them does not freeze the page
      chain = chain.then(() => (find(row.id) ? prepareRow(row) : undefined));
    } else {
      prepareRow(row);
    }
  }

  function releaseRow(row) {
    abortRun(row.id);
    if (row.thumbUrl) revokeUrl(row.thumbUrl);
  }

  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    addFiles(files) {
      const rows = [...files].map((file) => createRow(file, nextId++));
      if (!rows.length) return;
      dispatch({ type: "add", rows });
      rows.forEach(enqueue);
    },
    /** Applies new engine options and re-runs every file. A no-op when nothing changed. */
    setOptions(options) {
      const key = JSON.stringify(options);
      if (key === optionsKey) return;
      optionsKey = key;
      const first = !state.options;
      emit({ ...state, options });
      if (first) {
        state.rows.filter((r) => r.source).forEach((r) => startRow(r.id));
        return;
      }
      state.rows.forEach((r) => abortRun(r.id));
      dispatch({ type: "restart" });
      state.rows.filter((r) => r.source).forEach((r) => startRow(r.id));
    },
    remove(id) {
      const row = find(id);
      if (!row) return;
      releaseRow(row);
      dispatch({ type: "remove", id });
    },
    clear() {
      state.rows.forEach(releaseRow);
      dispatch({ type: "clear" });
    },
    dispose() {
      this.clear();
      pool.dispose();
    },
  };
}

let shared = null;

/** The page-wide store, created on first use. */
export function sharedStore() {
  shared ||= createConvertStore();
  return shared;
}

export function useConvertState(store) {
  return useSyncExternalStore(store.subscribe, store.getState);
}
