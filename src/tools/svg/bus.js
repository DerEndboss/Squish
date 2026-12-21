// A tiny mailbox between the three modes (and from other tools): send(mode, payload) hands work to a mode, even one that
// has not mounted yet. Payloads: { kind: "files", files } or { kind: "svg", text, name }.
const handlers = new Map();
const waiting = new Map();

export function send(mode, payload) {
  const fn = handlers.get(mode);
  if (fn) fn(payload);
  else waiting.set(mode, [...(waiting.get(mode) || []), payload]);
}

/** Registers the receiver of a mode and delivers what arrived earlier (on a microtask, never inside the effect body). */
export function subscribe(mode, fn) {
  handlers.set(mode, fn);
  const early = waiting.get(mode) || [];
  waiting.delete(mode);
  // deliver to whoever is subscribed by then (a re-mount in between must not lose the payload)
  if (early.length) queueMicrotask(() => early.forEach((p) => send(mode, p)));
  return () => {
    if (handlers.get(mode) === fn) handlers.delete(mode);
  };
}

/** Hands work to another mode and shows that mode (the mode lives in the URL hash). */
export function handOff(mode, payload) {
  send(mode, payload);
  location.hash = mode === "trace" ? "#/svg" : `#/svg/${mode}`;
}
