import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { findTool } from "../tools/registry.js";
import AppFrame from "./AppFrame.jsx";
import { mockDialog } from "./dialogMock.js";
import { SlotsProvider } from "./slots.jsx";
import { isTypingTarget } from "./useShellKeys.js";

beforeAll(mockDialog);
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const frame = () =>
  render(
    <SlotsProvider>
      <AppFrame entry={findTool("convert")}>
        <input aria-label="Name" />
        <p>content</p>
      </AppFrame>
    </SlotsProvider>,
  );
const key = (init, target = document.body) => fireEvent.keyDown(target, init);
const flush = () => act(() => vi.runAllTimers());

describe("shell keys", () => {
  it("opens the command palette with Ctrl+K and Cmd+K and keeps the browser's own handling away", () => {
    frame();
    expect(key({ key: "k", ctrlKey: true })).toBe(false); // fireEvent returns false when preventDefault was called
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
    cleanup();
    frame();
    key({ key: "K", metaKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
  });

  it("opens the palette from the sidebar search button and the top bar button", () => {
    for (const index of [0, 1]) {
      frame();
      const buttons = screen.getAllByRole("button", { name: /^Search/ });
      expect(buttons).toHaveLength(2); // CSS shows the sidebar one from 60rem and the top bar one below
      fireEvent.click(buttons[index]);
      expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
      cleanup();
    }
  });

  it("opens the shortcut sheet with ? and lists only grouped keys", () => {
    frame();
    key({ key: "?", shiftKey: true });
    flush();
    const sheet = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(sheet).toHaveTextContent("Everywhere");
    expect(sheet).toHaveTextContent("Open the command palette");
    expect(sheet).toHaveTextContent("Download the SVG");
  });

  it("stays quiet when a text field has the focus, when a modifier is held and when a dialog is already open", () => {
    frame();
    key({ key: "?" }, screen.getByLabelText("Name"));
    key({ key: "?", ctrlKey: true });
    flush();
    expect(screen.queryByRole("dialog")).toBeNull();
    key({ key: "k", ctrlKey: true });
    key({ key: "?" });
    flush();
    expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).toBeNull();
  });

  it("leaves ? to a tool that claims it with preventDefault", () => {
    frame();
    const claim = (e) => e.key === "?" && e.preventDefault();
    addEventListener("keydown", claim);
    key({ key: "?" });
    flush();
    removeEventListener("keydown", claim);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes from the palette to the shortcut sheet and from About to the sheet, one overlay at a time", () => {
    frame();
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("opens About from a palette command without being closed again by the palette's own close", () => {
    frame();
    key({ key: "k", ctrlKey: true });
    fireEvent.click(screen.getByRole("option", { name: /About/ }));
    expect(screen.getByRole("dialog", { name: "Squish" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Command palette" })).toBeNull();
  });
});

describe("dialogs and the tools behind them", () => {
  const leaks = (open) => {
    frame();
    open();
    const seen = vi.fn();
    addEventListener("keydown", seen);
    const dialog = document.querySelector("dialog[open]");
    for (const k of ["ArrowRight", "Delete", " ", "v", "Escape"]) fireEvent.keyDown(dialog, { key: k });
    removeEventListener("keydown", seen);
    return seen.mock.calls.length;
  };

  it("keep Delete, arrows, letters and Escape away from the window, where Edit and Draw listen", () => {
    expect(leaks(() => key({ key: "k", ctrlKey: true }))).toBe(0);
    cleanup();
    expect(leaks(() => fireEvent.click(screen.getByRole("button", { name: "About" })))).toBe(0);
    cleanup();
    expect(leaks(() => { key({ key: "?" }); flush(); })).toBe(0);
  });

  it("still let Ctrl+K through from About, so the palette opens", () => {
    frame();
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    fireEvent.keyDown(document.querySelector("dialog[open]"), { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
  });
});

describe("typing targets", () => {
  it("knows text fields from buttons and sliders", () => {
    const make = (html) => {
      const el = document.createElement("div");
      el.innerHTML = html;
      return el.firstChild;
    };
    expect(isTypingTarget(make("<input>"))).toBe(true);
    expect(isTypingTarget(make("<textarea></textarea>"))).toBe(true);
    expect(isTypingTarget(make('<input type="range">'))).toBe(false);
    expect(isTypingTarget(make("<button></button>"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
