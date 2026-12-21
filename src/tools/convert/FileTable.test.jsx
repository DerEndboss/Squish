import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import FileTable from "./FileTable.jsx";
import { inputFormat } from "./labels.js";
import { tierFor } from "./useTier.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const file = (name, type) => new File(["x"], name, { type });
const row = (id, extra = {}) => ({
  id,
  name: `${id}.png`,
  file: file(`${id}.png`, "image/png"),
  size: 40_000,
  vector: false,
  status: "done",
  error: null,
  progress: null,
  thumbUrl: null,
  result: { size: 10_000, formatId: "webp", width: 800, height: 600, outWidth: 800, outHeight: 600, targetMiss: false },
  ...extra,
});
const actions = () => ({ onCompare: vi.fn(), onDownload: vi.fn(), onSend: vi.fn(), onRemove: vi.fn() });

/** A table that measures `width` px: jsdom has no layout, so the box and the observer are faked. */
function narrow(width) {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width, height: 100, top: 0, left: 0, right: width, bottom: 100 });
}

describe("layout tiers", () => {
  it("picks the full table from 720px, one line per file from 480px and a stacked row below; no width means wide", () => {
    expect([tierFor(900), tierFor(720), tierFor(719), tierFor(480), tierFor(479), tierFor(320), tierFor(0)]).toEqual(["wide", "wide", "mid", "mid", "compact", "compact", "wide"]);
  });
});

describe("FileTable", () => {
  it("has a header and every action as its own button in the wide layout", () => {
    render(<FileTable rows={[row("a")]} actions={actions()} />);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Name", "Format", "Original", "Result", "Saved", "Actions"]);
    for (const name of ["Compare", "Download", "Edit", "Trace to SVG", "Remove a.png"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  it("drops the header and folds Edit, Trace and Remove into a menu when the table is narrow", async () => {
    narrow(390);
    const a = actions();
    render(<FileTable rows={[row("a")]} actions={a} />);
    expect(screen.getByRole("table")).toHaveAttribute("data-tier", "compact");
    expect(screen.queryAllByRole("columnheader")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.getByRole("button", { name: "Compare" })).toBeInTheDocument();
    expect(screen.getByText("PNG")).toBeInTheDocument(); // the format path moved under the name
    await userEvent.click(screen.getByRole("button", { name: "More actions for a.png" }));
    const menu = screen.getByRole("menu", { name: "Actions for a.png" });
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Edit", "Trace to SVG", "Remove"]);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Edit" }));
    expect(a.onSend).toHaveBeenCalledWith("edit", expect.objectContaining({ id: "a" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("behaves as a menu: focus goes to the first item, arrows move, Escape returns to the button", async () => {
    narrow(500);
    render(<FileTable rows={[row("a")]} actions={actions()} />);
    const button = screen.getByRole("button", { name: "More actions for a.png" });
    await userEvent.click(button);
    const items = screen.getAllByRole("menuitem");
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(items[2]).toHaveFocus(); // wraps around
    await userEvent.keyboard("{Home}");
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(items[2]).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes the menu on a press outside without taking the focus", async () => {
    narrow(500);
    render(<FileTable rows={[row("a")]} actions={actions()} />);
    await userEvent.click(screen.getByRole("button", { name: "More actions for a.png" }));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes the menu when Tab moves the focus out of it", async () => {
    narrow(500);
    render(
      <>
        <FileTable rows={[row("a")]} actions={actions()} />
        <button type="button">after</button>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "More actions for a.png" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await userEvent.tab(); // moves along the menu items' tab order: items are tabindex -1, so the focus leaves the menu
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("keeps the menu open while the focus moves between its own items", async () => {
    narrow(500);
    render(<FileTable rows={[row("a")]} actions={actions()} />);
    await userEvent.click(screen.getByRole("button", { name: "More actions for a.png" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("shows the progress of a working file instead of a weight bar, and only Remove for a failed one", () => {
    const working = row("w", { status: "working", result: null, progress: { phase: "search", step: 2, steps: 6 } });
    const bad = row("b", { status: "error", result: null, error: "unreadable" });
    render(<FileTable rows={[working, bad]} actions={actions()} />);
    const [w, b] = screen.getAllByRole("row").slice(1);
    expect(within(w).getByText("Finding the best setting, step 2 of 6")).toBeInTheDocument();
    expect(within(w).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(within(w).queryByRole("img")).toBeNull();
    expect(within(b).getByRole("alert")).toHaveTextContent("This file could not be opened");
    expect(within(b).getAllByRole("button").map((x) => x.getAttribute("aria-label"))).toEqual(["Remove b.png"]);
  });
});

describe("inputFormat", () => {
  it("names a file by its type, then by its extension", () => {
    expect(inputFormat(file("a.bin", "image/jpeg"))).toBe("JPEG");
    expect(inputFormat(file("IMG_1.HEIC", ""))).toBe("HEIC");
    expect(inputFormat(file("logo.svg", "image/svg+xml"))).toBe("SVG");
    expect(inputFormat(file("scan.tif", ""))).toBe("TIF");
    expect(inputFormat(file("noext", ""))).toBe("");
  });
});
