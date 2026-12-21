import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Editor } from "../core/editor.js";
import EmptyState from "./EmptyState.jsx";

function setup(extra = {}) {
  const ed = new Editor();
  const onFiles = vi.fn();
  const snap = { busy: false, error: null, ...extra };
  const { container } = render(<EmptyState ed={ed} snap={snap} dragging={false} onFiles={onFiles} />);
  return { ed, onFiles, container };
}

describe("EmptyState", () => {
  it("offers a drop target, a file button, the intake hints and blank canvas presets", () => {
    setup();
    expect(screen.getByText(/Crop, resize, adjust/)).toBeInTheDocument();
    expect(screen.getByText("Drop an image here")).toBeInTheDocument();
    expect(screen.getByText("Paste with Ctrl+V")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose image" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Start with a blank canvas" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Square/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Story/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("hands the chosen files to the tool", () => {
    const { onFiles, container } = setup();
    const file = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it("shows a failure to open with a way out", () => {
    const { ed } = setup({ error: "This file could not be opened as an image." });
    ed.error = "This file could not be opened as an image.";
    expect(screen.getByRole("alert")).toHaveTextContent("could not be opened");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(ed.error).toBeNull();
  });

  it("fills the size fields from a preset", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /Social card/ }));
    expect(screen.getByLabelText("Width")).toHaveValue(1200);
    expect(screen.getByLabelText("Height")).toHaveValue(630);
  });

  it("refuses a canvas with no size", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "" } });
    expect(screen.getByRole("button", { name: "Create canvas" })).toBeDisabled();
  });

  it("refuses a canvas above the pixel limit", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "16000" } });
    fireEvent.change(screen.getByLabelText("Height"), { target: { value: "16000" } });
    expect(screen.getByRole("button", { name: "Create canvas" })).toBeDisabled();
    expect(screen.getByText(/too large to edit here/)).toBeInTheDocument();
  });
});
