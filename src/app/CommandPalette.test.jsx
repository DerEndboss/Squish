import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { findTool } from "../tools/registry.js";
import CommandPalette from "./CommandPalette.jsx";
import { registerCommands } from "./commands.js";
import { mockDialog } from "./dialogMock.js";

beforeAll(mockDialog);
beforeEach(() => {
  localStorage.clear();
  location.hash = "#/convert";
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => cleanup());

const open = (props = {}) => render(<CommandPalette entry={findTool("convert")} onClose={() => {}} onAbout={() => {}} onShortcuts={() => {}} {...props} />);
const input = () => screen.getByRole("combobox", { name: "Search tools and actions" });
const options = () => screen.getAllByRole("option").map((o) => o.textContent);
const type = (text) => fireEvent.change(input(), { target: { value: text } });

describe("command palette", () => {
  it("is a combobox that owns a listbox, with the first row active and focus in the input", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
    expect(input()).toHaveFocus();
    expect(input()).toHaveAttribute("aria-controls", "palette-list");
    const first = screen.getAllByRole("option")[0];
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(input()).toHaveAttribute("aria-activedescendant", first.id);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("lists the other four tools, theme, languages, shortcuts and About, but not the tool you are in", () => {
    open();
    const all = options().join("|");
    for (const name of ["Go to Edit", "Go to Trace", "Go to Optimize", "Go to Draw", "Change theme", "Language: Deutsch", "Keyboard shortcuts", "About"]) expect(all).toContain(name);
    expect(all).not.toContain("Go to Convert");
    expect(all).not.toContain("Language: English");
  });

  it("filters while typing, also by hidden words, and says when nothing matches", () => {
    open();
    type("svg");
    expect(options().filter((o) => o.startsWith("Go to"))).toHaveLength(3);
    type("zzzz qqqq");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText("No matching commands")).toBeInTheDocument();
    type("pixelate");
    expect(options().some((o) => o.startsWith("Go to Edit"))).toBe(true);
    expect(screen.getByRole("status")).toHaveTextContent(/\d+ commands?/);
  });

  it("moves with the arrow keys, wraps around and runs the active row with Enter", () => {
    const onClose = vi.fn();
    open({ onClose });
    const rows = () => screen.getAllByRole("option");
    fireEvent.keyDown(input(), { key: "ArrowUp" });
    expect(rows().at(-1)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    expect(rows()[0]).toHaveAttribute("aria-selected", "true");
    type("go to optimize");
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(location.hash).toBe("#/svg/optimize");
    expect(onClose).toHaveBeenCalled();
  });

  it("runs a row on click and closes", () => {
    const onAbout = vi.fn();
    const onClose = vi.fn();
    open({ onAbout, onClose });
    fireEvent.click(screen.getByRole("option", { name: /About/ }));
    expect(onAbout).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the commands a tool registered first, and lets them replace a built-in with the same id", () => {
    const run = vi.fn();
    const off = registerCommands("convert", [{ id: "open", label: "Add images", keys: "Mod+O", run }, { id: "clear", label: "Clear the list", run: () => {} }]);
    open();
    expect(options().slice(0, 2).map((o) => o.replace(/Ctrl\+O$/, ""))).toEqual(["Add images", "Clear the list"]);
    expect(options().join("|")).not.toContain("Open files");
    fireEvent.click(screen.getByRole("option", { name: /Add images/ }));
    expect(run).toHaveBeenCalledTimes(1);
    off();
  });

  it("offers Open files only when the page has a file input, and clicks it", () => {
    const { unmount } = open();
    expect(options().join("|")).not.toContain("Open files");
    unmount();
    const main = document.createElement("main");
    main.id = "main";
    main.innerHTML = '<input type="file" hidden>';
    document.body.append(main);
    const click = vi.spyOn(main.querySelector("input"), "click").mockImplementation(() => {});
    open();
    fireEvent.click(screen.getByRole("option", { name: /Open files/ }));
    expect(click).toHaveBeenCalledTimes(1);
    main.remove();
  });

  it("ignores file inputs of a mode that is mounted but hidden (the svg tool keeps visited modes)", () => {
    const main = document.createElement("main");
    main.id = "main";
    main.innerHTML = '<div hidden><input type="file" hidden></div><section><input type="file" hidden></section>';
    document.body.append(main);
    const [hiddenInput, shownInput] = main.querySelectorAll("input");
    const hiddenClick = vi.spyOn(hiddenInput, "click").mockImplementation(() => {});
    const shownClick = vi.spyOn(shownInput, "click").mockImplementation(() => {});
    open();
    fireEvent.click(screen.getByRole("option", { name: /Open files/ }));
    expect(hiddenClick).not.toHaveBeenCalled();
    expect(shownClick).toHaveBeenCalledTimes(1);
    main.remove();
  });

  it("closes itself on Ctrl+K and keeps the key away from the window handler", () => {
    const onClose = vi.fn();
    const seen = vi.fn();
    addEventListener("keydown", seen);
    open({ onClose });
    act(() => {
      fireEvent.keyDown(input(), { key: "k", ctrlKey: true });
    });
    expect(onClose).toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
    removeEventListener("keydown", seen);
  });

  it("shows tool commands' own shortcut next to them", () => {
    const off = registerCommands("convert", [{ id: "dl", label: "Download all", keys: "Mod+S", run: () => {} }]);
    open();
    const row = screen.getByRole("option", { name: /Download all/ });
    expect(within(row).getByText(/S$/)).toBeInTheDocument();
    off();
  });
});
