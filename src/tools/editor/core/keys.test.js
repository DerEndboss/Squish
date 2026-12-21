import { afterEach, describe, expect, it, vi } from "vitest";
import { attachKeys } from "./keys.js";

function setup() {
  const ed = { doc: {}, modal: false, module: { apply: vi.fn() }, setTool: vi.fn(), undo: vi.fn() };
  const actions = { escape: vi.fn(), toggleHelp: vi.fn(), exportNow: vi.fn(), openFile: vi.fn() };
  const detach = attachKeys(ed, actions);
  return { ed, actions, detach };
}

function press(target, key, init = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe("editor keys", () => {
  let detach;
  afterEach(() => {
    detach?.();
    document.body.replaceChildren();
  });

  it("applies the tool on Enter when nothing is focused", () => {
    const s = setup();
    detach = s.detach;
    const event = press(document.body, "Enter");
    expect(s.ed.module.apply).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves Enter to a focused button, link, tab and dialog control", () => {
    const s = setup();
    detach = s.detach;
    document.body.innerHTML = `<button id="b">x</button><a id="a" href="#/convert">y</a><div id="t" role="tab">t</div><dialog open><span id="d" tabindex="0">z</span></dialog>`;
    for (const id of ["b", "a", "t", "d"]) {
      const event = press(document.getElementById(id), "Enter");
      expect(event.defaultPrevented, id).toBe(false);
    }
    expect(s.ed.module.apply).not.toHaveBeenCalled();
  });

  it("still handles letter shortcuts while a button has focus", () => {
    const s = setup();
    detach = s.detach;
    document.body.innerHTML = `<button id="b">x</button>`;
    press(document.getElementById("b"), "c");
    expect(s.ed.setTool).toHaveBeenCalledWith("crop");
  });
});
