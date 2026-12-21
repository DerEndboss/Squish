import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SvgTool from "./index.jsx";

// jsdom has no Worker; the real ones are exercised in the browser. A stub keeps the views mountable.
class FakeWorker {
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  localStorage.clear();
  location.hash = "#/svg";
});
afterEach(() => cleanup());

// The mode switch lives in the app sidebar now; the tool follows the hash.
const goMode = (hash) =>
  act(async () => {
    location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

describe("svg tool", () => {
  it("opens on the trace drop zone and follows the hash into the other two modes", async () => {
    render(<SvgTool />);
    expect(await screen.findByText(/Try a sample|sample image/i)).toBeInTheDocument();
    await goMode("#/svg/optimize");
    expect(await screen.findByText("Make any SVG smaller")).toBeInTheDocument();
    await goMode("#/svg/draw");
    expect(await screen.findByRole("application", { name: "Drawing canvas" })).toBeInTheDocument();
  });

  it("draws a rectangle with the keyboard and the pointer, then undoes it", async () => {
    location.hash = "#/svg/draw";
    render(<SvgTool />);
    const canvas = await screen.findByRole("application", { name: "Drawing canvas" });
    expect(document.querySelectorAll(".draw-content > *")).toHaveLength(0);
    fireEvent.keyDown(window, { key: "r" });
    expect(screen.getByRole("button", { name: "Rectangle" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 200, clientY: 150, button: 0 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 320, clientY: 260 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 320, clientY: 260 });
    expect(document.querySelectorAll(".draw-content > *")).toHaveLength(1);
    expect(document.querySelector(".draw-content rect")).toHaveAttribute("fill");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(document.querySelectorAll(".draw-content > *")).toHaveLength(0);
    // autosave keeps the drawing for the next visit
    await new Promise((r) => setTimeout(r, 650));
    expect(localStorage.getItem("squish.svg.draw.v1")).toContain('"nodes"');
  });

  it("ignores shortcuts while typing in a field", async () => {
    location.hash = "#/svg/draw";
    render(<SvgTool />);
    await screen.findByRole("application", { name: "Drawing canvas" });
    const field = document.querySelector(".draw-inspector input.input");
    expect(field).not.toBeNull();
    fireEvent.keyDown(field, { key: "e" });
    expect(screen.getByRole("button", { name: "Select and move" })).toHaveAttribute("aria-pressed", "true");
  });

  it("opens SVG code handed in from another mode and says what it dropped", async () => {
    location.hash = "#/svg/draw";
    render(<SvgTool />);
    await screen.findByRole("application", { name: "Drawing canvas" });
    const { send } = await import("./bus.js");
    await act(async () => send("draw", { kind: "svg", name: "x.svg", text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><script>1</script><rect width="10" height="10"/></svg>' }));
    expect(await screen.findByText(/Removed for safety/)).toBeInTheDocument();
    expect(document.querySelectorAll(".draw-content > *")).toHaveLength(1);
    expect(document.querySelector(".draw-content script")).toBeNull();
  });
});

describe("svg tool in the app frame", () => {
  it("shows only the current mode's actions, inspector and status in the shell slots", async () => {
    const { default: AppFrame } = await import("../../app/AppFrame.jsx");
    const { SlotsProvider } = await import("../../app/slots.jsx");
    const { TOOLS } = await import("../registry.js");
    location.hash = "#/svg/draw";
    render(
      <SlotsProvider>
        <AppFrame entry={TOOLS[4]} mainRef={{ current: null }}>
          <SvgTool />
        </AppFrame>
      </SlotsProvider>,
    );
    const actions = () => document.querySelector(".topbar-actions");
    const inspector = () => document.querySelector(".inspector");
    expect(await screen.findByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(inspector().textContent).toContain("Properties");
    await goMode("#/svg");
    expect(await screen.findByRole("button", { name: "Try a sample" })).toBeInTheDocument();
    // Draw stays mounted but hands its top bar, inspector and status over to Trace
    expect(actions().querySelector("[aria-label='Undo']")).toBeNull();
    expect(inspector().textContent).not.toContain("Properties");
    expect(document.querySelector(".status-centre").textContent).toBe("");
    expect(screen.getByRole("application", { name: "Drawing canvas", hidden: true })).toBeInTheDocument();
  });
});
