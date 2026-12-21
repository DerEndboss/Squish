import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TOOL_LIST } from "../tools/meta.js";
import Toolbar from "./Toolbar.jsx";

describe("Toolbar", () => {
  it("is a labelled toolbar with one button per tool", () => {
    render(<Toolbar tool="move" onPick={() => {}} />);
    expect(screen.getByRole("toolbar", { name: "Editing tools" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(TOOL_LIST.length);
  });

  it("marks the current tool pressed and keeps only it in the tab order", () => {
    render(<Toolbar tool="crop" onPick={() => {}} />);
    const buttons = screen.getAllByRole("button");
    const pressed = buttons.filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveAccessibleName("Crop and rotate");
    expect(buttons.filter((b) => b.tabIndex === 0)).toEqual(pressed);
  });

  it("moves focus with the arrow keys and wraps around", () => {
    render(<Toolbar tool="move" onPick={() => {}} />);
    const buttons = screen.getAllByRole("button");
    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: "ArrowDown" });
    expect(buttons[1]).toHaveFocus();
    fireEvent.keyDown(buttons[1], { key: "ArrowUp" });
    fireEvent.keyDown(buttons[0], { key: "ArrowUp" });
    expect(buttons.at(-1)).toHaveFocus();
    fireEvent.keyDown(buttons.at(-1), { key: "Home" });
    expect(buttons[0]).toHaveFocus();
  });

  it("walks the whole strip from wherever focus is, not from the active tool", () => {
    render(<Toolbar tool="move" onPick={() => {}} />);
    const buttons = screen.getAllByRole("button");
    buttons[0].focus();
    for (let i = 1; i <= 3; i += 1) {
      fireEvent.keyDown(document.activeElement, { key: "ArrowDown" });
      expect(buttons[i]).toHaveFocus();
    }
    fireEvent.keyDown(buttons[3], { key: "ArrowRight" });
    expect(buttons[4]).toHaveFocus();
    fireEvent.keyDown(buttons[4], { key: "ArrowUp" });
    fireEvent.keyDown(buttons[3], { key: "ArrowLeft" });
    expect(buttons[2]).toHaveFocus();
  });

  it("moves the single tab stop with focus and returns it to the active tool on leaving", () => {
    render(
      <>
        <Toolbar tool="move" onPick={() => {}} />
        <button type="button">outside</button>
      </>,
    );
    const buttons = screen.getAllByRole("button");
    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: "ArrowDown" });
    expect(buttons[1].tabIndex).toBe(0);
    expect(buttons[0].tabIndex).toBe(-1);
    act(() => screen.getByRole("button", { name: "outside" }).focus());
    expect(buttons[0].tabIndex).toBe(0);
    expect(buttons[1].tabIndex).toBe(-1);
  });

  it("reports the picked tool", () => {
    const onPick = vi.fn();
    render(<Toolbar tool="move" onPick={onPick} />);
    fireEvent.click(screen.getByRole("button", { name: "Draw" }));
    expect(onPick).toHaveBeenCalledWith("draw");
  });

  it("has unique shortcut keys", () => {
    const keys = TOOL_LIST.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
