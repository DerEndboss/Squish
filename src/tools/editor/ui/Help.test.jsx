import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Help from "./Help.jsx";

describe("Help", () => {
  it("is a labelled dialog listing the shortcuts", () => {
    render(<Help onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Undo");
    expect(dialog).toHaveTextContent("Delete selected");
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(<Help onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
