import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TopActions from "./TopActions.jsx";

function setup(snap = {}) {
  const ed = { undo: vi.fn(), redo: vi.fn(), zoomBy: vi.fn(), zoomTo: vi.fn(), fit: vi.fn(), setComparing: vi.fn() };
  const onOpen = vi.fn();
  const onHelp = vi.fn();
  const full = { zoom: 0.5, canUndo: true, canRedo: false, busy: null, previewing: false, ...snap };
  render(<TopActions ed={ed} snap={full} helpOpen={false} onHelp={onHelp} onOpen={onOpen} />);
  return { ed, onOpen, onHelp };
}

describe("TopActions", () => {
  it("groups history and zoom and names every button", () => {
    setup();
    expect(screen.getByRole("group", { name: "History" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Zoom" })).toBeInTheDocument();
    for (const name of ["Undo", "Redo", "Zoom out", "Zoom in", "Fit to screen", "Hold to compare", "Open another image", "Keyboard shortcuts"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("disables what cannot run and announces the shortcut", () => {
    setup();
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Undo" })).toHaveAttribute("aria-keyshortcuts", "Control+Z");
    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Hold to compare" })).toBeDisabled();
  });

  it("locks history while the editor is busy", () => {
    setup({ canRedo: true, busy: "Working" });
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  it("runs history, zoom and open", () => {
    const { ed, onOpen, onHelp } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit to screen" }));
    fireEvent.click(screen.getByRole("button", { name: /Zoom 50%/ }));
    fireEvent.click(screen.getByRole("button", { name: "Open another image" }));
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(ed.undo).toHaveBeenCalled();
    expect(ed.zoomBy).toHaveBeenNthCalledWith(1, 1.25);
    expect(ed.zoomBy).toHaveBeenNthCalledWith(2, 0.8);
    expect(ed.fit).toHaveBeenCalled();
    expect(ed.zoomTo).toHaveBeenCalledWith(1);
    expect(onOpen).toHaveBeenCalled();
    expect(onHelp).toHaveBeenCalled();
  });

  it("shows the original only while compare is held", () => {
    const { ed } = setup({ previewing: true });
    const hold = screen.getByRole("button", { name: "Hold to compare" });
    fireEvent.pointerDown(hold);
    expect(ed.setComparing).toHaveBeenLastCalledWith(true);
    fireEvent.pointerUp(hold);
    expect(ed.setComparing).toHaveBeenLastCalledWith(false);
    fireEvent.keyDown(hold, { key: " " });
    expect(ed.setComparing).toHaveBeenLastCalledWith(true);
    fireEvent.keyUp(hold, { key: " " });
    expect(ed.setComparing).toHaveBeenLastCalledWith(false);
  });
});
