// Undo/redo stack with a memory budget. Each entry carries the state and its cost in bytes; the oldest entries are
// dropped once the budget is exceeded (the current one never is). `onDrop(state)` lets the owner free bitmaps.

export const DEFAULT_BUDGET = 640 * 1024 * 1024;

export class History {
  constructor({ budget = DEFAULT_BUDGET, onDrop = () => {} } = {}) {
    this.budget = budget;
    this.onDrop = onDrop;
    this.entries = [];
    this.index = -1;
    this.nextId = 1;
    this.savedId = null;
  }

  reset(state, cost, label = "") {
    this.entries.forEach((e) => this.onDrop(e.state));
    this.entries = [];
    this.index = -1;
    this.savedId = null;
    this.push(state, cost, label);
    this.markSaved();
  }

  push(state, cost, label = "") {
    for (const gone of this.entries.splice(this.index + 1)) this.onDrop(gone.state);
    this.entries.push({ id: this.nextId++, state, cost, label });
    this.index = this.entries.length - 1;
    this.trim();
  }

  trim() {
    while (this.index > 0 && this.total > this.budget) {
      const [gone] = this.entries.splice(0, 1);
      this.index -= 1;
      this.onDrop(gone.state);
    }
  }

  get total() {
    return this.entries.reduce((sum, e) => sum + e.cost, 0);
  }

  get current() {
    return this.entries[this.index] || null;
  }

  get canUndo() {
    return this.index > 0;
  }

  get canRedo() {
    return this.index < this.entries.length - 1;
  }

  /** How many steps can still be undone. */
  get depth() {
    return this.index;
  }

  undo() {
    if (!this.canUndo) return null;
    this.index -= 1;
    return this.current;
  }

  redo() {
    if (!this.canRedo) return null;
    this.index += 1;
    return this.current;
  }

  markSaved() {
    this.savedId = this.current?.id ?? null;
  }

  get dirty() {
    return this.current != null && this.current.id !== this.savedId;
  }

  clear() {
    this.entries.forEach((e) => this.onDrop(e.state));
    this.entries = [];
    this.index = -1;
    this.savedId = null;
  }
}
