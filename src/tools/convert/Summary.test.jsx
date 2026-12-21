import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Summary from "./Summary.jsx";

afterEach(cleanup);

const done = (id, size, out) => ({ id, name: `${id}.png`, size, vector: false, status: "done", error: null, result: { size: out } });
const working = (id) => ({ id, name: `${id}.png`, size: 1000, vector: false, status: "working", error: null, result: null, progress: null });

describe("Summary strip", () => {
  it("draws the whole batch as one weight bar and announces how many are ready", () => {
    render(<Summary rows={[done("a", 40_000, 10_000), done("b", 60_000, 20_000)]} />);
    const strip = screen.getByRole("region", { name: "Summary" });
    expect(within(strip).getByRole("img", { name: "All images: 100 kB to 30.0 kB" })).toBeInTheDocument();
    expect(within(strip).getByText("−70%")).toBeInTheDocument();
    expect(within(strip).getByRole("status")).toHaveTextContent("2 images are ready.");
    expect(within(strip).queryByRole("progressbar")).toBeNull();
  });

  it("shows progress while files run and says nothing is ready yet", () => {
    render(<Summary rows={[done("a", 40_000, 10_000), working("b")]} />);
    const strip = screen.getByRole("region", { name: "Summary" });
    expect(within(strip).getByText("1 of 2 done")).toBeInTheDocument();
    expect(within(strip).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(within(strip).getByRole("status")).toBeEmptyDOMElement();
  });

  it("marks a batch that grew with the danger overshoot of the weight bar", () => {
    const { container } = render(<Summary rows={[done("a", 10_000, 12_000)]} />);
    expect(container.querySelector(".weight--grew")).not.toBeNull();
    expect(screen.getByText("+20%")).toBeInTheDocument();
  });
});
