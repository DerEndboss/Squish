import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EmptyState from "./EmptyState.jsx";

afterEach(() => cleanup());

const markOf = (container) => container.querySelector("svg.empty-mark");

describe("empty state", () => {
  it("shows the quiet squeeze mark at 48px by default", () => {
    const { container } = render(<EmptyState text="Drop images here" />);
    const mark = markOf(container);
    expect(mark).toHaveClass("mark--quiet");
    expect(mark).toHaveAttribute("width", "48");
    expect(container.querySelector(".empty-icon")).toBeNull();
  });

  it("takes a mark size, an icon instead, or no illustration at all", () => {
    const { container, rerender } = render(<EmptyState text="x" markSize={64} />);
    expect(markOf(container)).toHaveAttribute("width", "64");
    rerender(<EmptyState text="x" icon="trace" />);
    expect(markOf(container)).toBeNull();
    expect(container.querySelector(".empty-icon")).not.toBeNull();
    rerender(<EmptyState text="x" mark={false} />);
    expect(markOf(container)).toBeNull();
    expect(container.querySelector(".empty-icon")).toBeNull();
  });

  it("hands the picked files to onFiles and highlights while dragging", () => {
    const onFiles = vi.fn();
    const { container } = render(<EmptyState text="Drop images here" openLabel="Add images" onFiles={onFiles} active />);
    expect(container.querySelector(".empty")).toHaveAttribute("data-active");
    const file = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.getByRole("button", { name: "Add images" })).toBeInTheDocument();
  });
});
