import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fillSpan } from "./fillSpan.js";
import Slider from "./Slider.jsx";

describe("Slider fill", () => {
  it("fills from the left edge for a plain range", () => {
    expect(fillSpan(25, 0, 100)).toEqual({ from: 0, to: 25 });
  });

  it("fills from zero for a range that crosses zero", () => {
    expect(fillSpan(0, -100, 100)).toEqual({ from: 50, to: 50 });
    expect(fillSpan(50, -100, 100)).toEqual({ from: 50, to: 75 });
    expect(fillSpan(-50, -100, 100)).toEqual({ from: 25, to: 50 });
  });

  it("passes the span to the input as custom properties", () => {
    render(<Slider label="Exposure" value={-50} min={-100} max={100} onChange={() => {}} />);
    const input = screen.getByRole("slider", { name: "Exposure" });
    expect(input.style.getPropertyValue("--from")).toBe("25%");
    expect(input.style.getPropertyValue("--to")).toBe("50%");
  });
});
