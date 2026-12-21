import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary.jsx";

afterEach(() => cleanup());

let broken = true;
function Crashy() {
  if (broken) throw new Error("boom");
  return <p>fine</p>;
}

describe("ErrorBoundary", () => {
  it("shows a card instead of a blank page and recovers on retry", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    broken = true;
    render(
      <ErrorBoundary>
        <Crashy />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.queryByRole("button", { name: "Start a new drawing" })).toBeNull();
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("fine")).toBeInTheDocument();
  });

  it("offers to discard the saved drawing when asked to", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    broken = true;
    const onDiscard = vi.fn(() => {
      broken = false;
    });
    render(
      <ErrorBoundary onDiscard={onDiscard}>
        <Crashy />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start a new drawing" }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(screen.getByText("fine")).toBeInTheDocument();
  });
});
