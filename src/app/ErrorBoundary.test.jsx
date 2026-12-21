import { render, screen } from "@testing-library/react";
import { Suspense, lazy } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary.jsx";

describe("ErrorBoundary", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("shows a reload prompt when a lazy tool fails to load", async () => {
    const Broken = lazy(() => Promise.reject(new Error("Failed to fetch dynamically imported module")));
    render(
      <ErrorBoundary resetKey="edit">
        <Suspense fallback={<p>loading</p>}>
          <Broken />
        </Suspense>
      </ErrorBoundary>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be loaded/);
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });

  it("renders its children when nothing fails", () => {
    render(
      <ErrorBoundary resetKey="convert">
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("fine")).toBeInTheDocument();
  });

  it("tries again after a tool switch", () => {
    let fail = true;
    function Maybe() {
      if (fail) throw new Error("boom");
      return <p>recovered</p>;
    }
    const { rerender } = render(
      <ErrorBoundary resetKey="edit">
        <Maybe />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fail = false;
    rerender(
      <ErrorBoundary resetKey="svg">
        <Maybe />
      </ErrorBoundary>,
    );
    expect(screen.getByText("recovered")).toBeInTheDocument();
  });
});
