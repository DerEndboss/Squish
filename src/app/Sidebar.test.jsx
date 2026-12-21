import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TOOLS, findTool } from "../tools/registry.js";
import Sidebar from "./Sidebar.jsx";

afterEach(() => cleanup());

const nav = () => screen.getByRole("navigation", { name: "Tools" });

describe("sidebar", () => {
  it("lists the five tools in two labelled groups with real hashes", () => {
    render(<Sidebar entry={findTool("convert")} onAbout={() => {}} />);
    const groups = within(nav()).getAllByRole("list");
    expect(groups.map((g) => g.getAttribute("aria-labelledby"))).toEqual(["nav-images", "nav-vector"]);
    expect(within(groups[0]).getAllByRole("link").map((a) => a.textContent)).toEqual(["Convert", "Edit"]);
    expect(within(groups[1]).getAllByRole("link").map((a) => a.textContent)).toEqual(["Trace", "Optimize", "Draw"]);
    for (const t of TOOLS) expect(within(nav()).getByRole("link", { name: t.label })).toHaveAttribute("href", t.hash);
  });

  it("marks exactly the active entry, also inside the svg module", () => {
    const { rerender } = render(<Sidebar entry={findTool("svg", "optimize")} onAbout={() => {}} />);
    const current = () => within(nav()).getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page");
    expect(current().map((a) => a.textContent)).toEqual(["Optimize"]);
    rerender(<Sidebar entry={findTool("svg", null)} onAbout={() => {}} />);
    expect(current().map((a) => a.textContent)).toEqual(["Trace"]);
    rerender(<Sidebar entry={findTool("edit")} onAbout={() => {}} />);
    expect(current().map((a) => a.textContent)).toEqual(["Edit"]);
  });

  it("puts language, theme and About at the bottom and calls onAbout", () => {
    let opened = 0;
    render(<Sidebar entry={findTool("convert")} onAbout={() => opened++} />);
    expect(screen.getByRole("combobox", { name: "Language" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Theme/ })).toBeInTheDocument();
    screen.getByRole("button", { name: "About" }).click();
    expect(opened).toBe(1);
  });
});
