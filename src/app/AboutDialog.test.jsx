import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { version } from "../../package.json";
import AboutDialog from "./AboutDialog.jsx";

// jsdom has no modal dialog behaviour: give it the two methods the component uses.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  proto.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => cleanup());

describe("about dialog", () => {
  it("says what Squish is, what each tool can do, the version and the license", () => {
    render(<AboutDialog onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Squish" });
    expect(dialog).toHaveTextContent(/never uploaded/);
    expect(dialog).toHaveTextContent(`Version ${version}`);
    for (const tool of ["Convert", "Edit", "Trace", "Optimize", "Draw"]) expect(within(dialog).getByText(tool, { selector: "strong" })).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Make an SVG file smaller without changing how it looks.");
    expect(screen.getByText("MIT license")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Licenses and notices" })).toHaveAttribute("href", "./third-party-notices.txt");
  });

  it("opens the shortcut sheet from its button", () => {
    const onShortcuts = vi.fn();
    render(<AboutDialog onClose={() => {}} onShortcuts={onShortcuts} />);
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(onShortcuts).toHaveBeenCalledTimes(1);
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(<AboutDialog onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Squish" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
