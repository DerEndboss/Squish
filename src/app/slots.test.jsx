import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findTool } from "../tools/registry.js";
import AppFrame from "./AppFrame.jsx";
import { Inspector, SlotsProvider, StatusInfo, ToolTitle, TopbarActions, TopbarPrimary, Workspace } from "./slots.jsx";

function Tool({ withInspector = true, file = "photo.jpg", active = true }) {
  return (
    <Workspace>
      <ToolTitle file={file} active={active} />
      <TopbarActions active={active}>
        <button type="button">Undo</button>
      </TopbarActions>
      <TopbarPrimary active={active}>
        <button type="button">Export</button>
      </TopbarPrimary>
      {withInspector ? (
        <Inspector active={active}>
          <p>Output settings</p>
        </Inspector>
      ) : null}
      <StatusInfo active={active}>
        <span>1600 × 1066</span>
      </StatusInfo>
      <p>canvas</p>
    </Workspace>
  );
}

const frame = (tool) => (
  <SlotsProvider>
    <AppFrame entry={findTool("edit")}>{tool}</AppFrame>
  </SlotsProvider>
);
const q = (sel) => document.querySelector(sel);

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("slots", () => {
  it("portals tool content into the top bar, the inspector and the status bar", () => {
    render(frame(<Tool />));
    expect(within(q(".topbar-actions")).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(within(q(".topbar-primary")).getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(within(q(".inspector")).getByText("Output settings")).toBeInTheDocument();
    expect(within(q(".status-centre")).getByText("1600 × 1066")).toBeInTheDocument();
    expect(within(q("main")).getByText("canvas")).toBeInTheDocument();
    expect(within(q("main")).queryByText("Output settings")).toBeNull();
  });

  it("shows the tool name and the file name in the top bar and clears the file when the tool goes", () => {
    const { rerender } = render(frame(<Tool />));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Edit");
    expect(q(".topbar-file")).toHaveTextContent("photo.jpg");
    rerender(frame(<Tool file="logo.png" />));
    expect(q(".topbar-file")).toHaveTextContent("logo.png");
    rerender(frame(<p>other</p>));
    expect(q(".topbar-file")).toHaveTextContent("No file open");
  });

  it("only gives the inspector column to a tool that renders an Inspector", () => {
    const { rerender } = render(frame(<Tool withInspector={false} />));
    expect(q(".frame")).toHaveAttribute("data-inspector", "none");
    expect(screen.queryByRole("button", { name: /inspector/i })).toBeNull();
    rerender(frame(<Tool />));
    expect(q(".frame")).toHaveAttribute("data-inspector", "shown");
  });

  it("hides and shows the inspector from the top bar and remembers the choice", () => {
    render(frame(<Tool />));
    fireEvent.click(screen.getByRole("button", { name: "Hide inspector" }));
    expect(q(".frame")).toHaveAttribute("data-inspector", "hidden");
    expect(localStorage.getItem("squish:inspector")).toBe("hidden");
    // the label carries the state, so the button is not also a pressed toggle (a screen reader would say both)
    const toggle = screen.getByRole("button", { name: "Show inspector" });
    expect(toggle).not.toHaveAttribute("aria-pressed");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "inspector");
    expect(q("#inspector")).toBe(q(".inspector"));
    expect(screen.getByText("Output settings")).toBeInTheDocument(); // stays mounted, so tool state survives
    cleanup();
    render(frame(<Tool />));
    expect(q(".frame")).toHaveAttribute("data-inspector", "hidden");
    fireEvent.click(screen.getByRole("button", { name: "Show inspector" }));
    expect(q(".frame")).toHaveAttribute("data-inspector", "shown");
  });

  it("renders nothing for a slot while its mode is inactive", () => {
    const { rerender } = render(frame(<Tool />));
    rerender(frame(<Tool active={false} />));
    expect(screen.queryByText("Output settings")).toBeNull();
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(q(".frame")).toHaveAttribute("data-inspector", "none");
    expect(q(".topbar-file")).toHaveTextContent("No file open");
  });

  it("renders the slot content in place when there is no frame, so a tool still mounts alone", () => {
    render(<Tool />);
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(screen.getByText("Output settings")).toBeInTheDocument();
  });

  it("keeps the slot content through a re-render of the tool", async () => {
    const { rerender } = render(frame(<Tool />));
    await act(async () => rerender(frame(<Tool file="b.png" />)));
    expect(within(q(".inspector")).getByText("Output settings")).toBeInTheDocument();
  });
});
