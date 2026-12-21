// One-click looks with an intensity slider. Same preview and apply path as Adjust.
export const paintsHover = false;

export function init() {
  return { id: null, amount: 100 };
}

export function enter(ed) {
  ed.ensureFx().catch(() => {});
}

export function steps(ed) {
  const s = ed.s;
  return s.id ? [{ op: "filter", id: s.id, amount: s.amount / 100 }] : [];
}

export function isChanged(ed) {
  return Boolean(ed.s?.id);
}

export function setFilter(ed, id) {
  ed.s.id = id;
  ed.emit();
  ed.requestPreview();
}

export function setAmount(ed, amount) {
  ed.s.amount = amount;
  ed.emit();
  ed.requestPreview();
}

export function reset(ed) {
  ed.s.id = null;
  ed.s.amount = 100;
  ed.requestPreview();
  ed.emit();
}

export async function apply(ed) {
  await ed.applySteps(steps(ed), "Filter");
}
