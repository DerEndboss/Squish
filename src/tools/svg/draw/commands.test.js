import { describe, expect, it } from "vitest";
import { createEllipse, createRect, emptyDoc } from "../doc/shapes.js";
import { makeCommands } from "./commands.js";
import { docOf, initialState, reducer } from "./store.js";

function harness() {
  const a = createRect(0, 0, 20, 20);
  const b = createEllipse(40, 0, 10, 10);
  const c = createRect(100, 50, 20, 20);
  let state = initialState({ ...emptyDoc(200, 100), nodes: [a, b, c] });
  const dispatch = (action) => {
    state = reducer(state, action);
  };
  return { ids: [a.id, b.id, c.id], get state() { return state; }, dispatch, run: (fn) => fn(makeCommands(state, dispatch)) };
}

describe("editor commands", () => {
  it("selects, duplicates, deletes and undoes", () => {
    const h = harness();
    h.run((c) => c.selectAll());
    expect(h.state.sel).toHaveLength(3);
    h.run((c) => c.duplicate());
    expect(docOf(h.state).nodes).toHaveLength(6);
    expect(h.state.sel).toHaveLength(3);
    h.run((c) => c.remove());
    expect(docOf(h.state).nodes).toHaveLength(3);
    expect(h.state.sel).toEqual([]);
    h.run((c) => c.undo());
    expect(docOf(h.state).nodes).toHaveLength(6);
  });

  it("copies and pastes through the internal clipboard", () => {
    const h = harness();
    h.dispatch({ type: "select", ids: [h.ids[0]] });
    h.run((c) => c.copy());
    expect(h.run((c) => c.paste())).toBe(true);
    const nodes = docOf(h.state).nodes;
    expect(nodes).toHaveLength(4);
    expect(nodes[3].id).not.toBe(h.ids[0]);
    expect(h.state.sel).toEqual([nodes[3].id]);
    const empty = harness();
    expect(empty.run((c) => c.paste())).toBe(false);
  });

  it("groups, ungroups and orders", () => {
    const h = harness();
    h.dispatch({ type: "select", ids: [h.ids[0], h.ids[1]] });
    h.run((c) => c.group());
    expect(docOf(h.state).nodes).toHaveLength(2);
    expect(docOf(h.state).nodes[0].type).toBe("group");
    h.run((c) => c.ungroup());
    expect(docOf(h.state).nodes).toHaveLength(3);
    h.dispatch({ type: "select", ids: [h.ids[0]] });
    h.run((c) => c.order("front"));
    expect(docOf(h.state).nodes.at(-1).id).toBe(h.ids[0]);
  });

  it("nudges by the grid step when snapping and aligns to the artboard", () => {
    const h = harness();
    h.dispatch({ type: "select", ids: [h.ids[2]] });
    h.run((c) => c.nudge(1, 0));
    expect(docOf(h.state).nodes[2].x).toBe(100 + h.state.grid.size);
    h.dispatch({ type: "grid", patch: { snap: false } });
    h.run((c) => c.nudge(0, 1));
    expect(docOf(h.state).nodes[2].y).toBe(51);
    h.run((c) => c.align("left"));
    expect(docOf(h.state).nodes[2].x).toBe(0);
  });

  it("toggles hidden and locked and renames", () => {
    const h = harness();
    h.run((c) => c.toggle([h.ids[0]], "hidden"));
    expect(docOf(h.state).nodes[0].hidden).toBe(true);
    h.run((c) => c.toggle([h.ids[0]], "hidden"));
    expect(docOf(h.state).nodes[0].hidden).toBe(false);
    h.run((c) => c.rename(h.ids[1], "Sun"));
    expect(docOf(h.state).nodes[1].name).toBe("Sun");
  });

  it("zooms and refits", () => {
    const h = harness();
    h.dispatch({ type: "size", size: { w: 600, h: 400 } });
    h.run((c) => c.actualSize());
    expect(h.state.fitted).toBe(true);
    h.run((c) => c.fit());
    expect(h.state.fitted).toBe(false);
  });
});
