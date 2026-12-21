import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "./Button.jsx";
import TooltipHost from "./TooltipHost.jsx";
import placeTip from "./placeTip.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const page = () =>
  render(
    <>
      <IconButton icon="undo" label="Undo" shortcut="Ctrl+Z" />
      <IconButton icon="redo" label="Redo" disabled />
      <a href="#/edit" className="nav-item" data-tip="Edit" data-tip-pos="right">
        <span className="nav-label">Edit</span>
      </a>
      <TooltipHost />
    </>,
  );

describe("tooltip", () => {
  it("shows the label and a muted shortcut after a short hover and hides when the pointer leaves", () => {
    page();
    const undo = screen.getByRole("button", { name: "Undo" });
    fireEvent.pointerOver(undo, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    act(() => vi.advanceTimersByTime(400));
    const bubble = screen.getByRole("tooltip", { hidden: true });
    expect(bubble).toHaveTextContent("Undo");
    expect(bubble.querySelector(".tooltip-key")).toHaveTextContent("Ctrl+Z");
    fireEvent.pointerOut(undo, { relatedTarget: document.body });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("does not show if the pointer left before the delay, or on touch", () => {
    page();
    const undo = screen.getByRole("button", { name: "Undo" });
    fireEvent.pointerOver(undo, { pointerType: "mouse" });
    fireEvent.pointerOut(undo, { relatedTarget: document.body });
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    fireEvent.pointerOver(undo, { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("shows on keyboard focus at once and closes on Escape", () => {
    page();
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent("Undo");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("skips disabled controls and labels that are already visible", () => {
    page();
    fireEvent.focusIn(screen.getByRole("button", { name: "Redo" })); // a disabled button cannot take focus in a browser, the guard is for hover
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    const link = screen.getByRole("link", { name: "Edit" });
    link.querySelector(".nav-label").getBoundingClientRect = () => ({ width: 120 });
    fireEvent.focusIn(link);
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });
});

describe("placeTip", () => {
  const view = { width: 1000, height: 700 };
  const size = { width: 80, height: 24 };
  const anchor = { left: 100, top: 100, right: 128, bottom: 128, width: 28, height: 28 };

  it("centres below the anchor by default and beside it for right and left", () => {
    expect(placeTip(anchor, size, view)).toEqual({ left: 74, top: 136 });
    expect(placeTip(anchor, size, view, "right")).toEqual({ left: 136, top: 102 });
    expect(placeTip(anchor, size, view, "left")).toEqual({ left: 12, top: 102 });
    expect(placeTip(anchor, size, view, "above")).toEqual({ left: 74, top: 68 });
  });

  it("flips above at the bottom edge and stays inside the window", () => {
    const low = { left: 20, top: 670, right: 48, bottom: 698, width: 28, height: 28 };
    expect(placeTip(low, size, view).top).toBe(638);
    expect(placeTip({ ...anchor, left: 0, right: 28 }, size, view).left).toBe(8);
    expect(placeTip({ ...anchor, left: 990, right: 1018 }, size, view).left).toBe(912);
  });
});
