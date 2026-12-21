import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useConvertShortcuts, { shortcutAction } from "./shortcuts.js";

const key = (k, extra = {}) => ({ key: k, ctrlKey: true, altKey: false, shiftKey: false, ...extra });

describe("shortcutAction", () => {
  it("maps Ctrl+O to open and Ctrl+S to download only when there is something to download", () => {
    expect(shortcutAction(key("o"), { canDownload: false })).toBe("open");
    expect(shortcutAction(key("O"), { canDownload: false })).toBe("open");
    expect(shortcutAction(key("s"), { canDownload: true })).toBe("download");
    expect(shortcutAction(key("s"), { canDownload: false })).toBeNull();
  });

  it("accepts Cmd on a Mac and ignores plain keys and extra modifiers", () => {
    expect(shortcutAction(key("o", { ctrlKey: false, metaKey: true }), {})).toBe("open");
    expect(shortcutAction(key("o", { ctrlKey: false }), {})).toBeNull();
    expect(shortcutAction(key("o", { shiftKey: true }), {})).toBeNull();
    expect(shortcutAction(key("o", { altKey: true }), {})).toBeNull();
  });
});

describe("useConvertShortcuts", () => {
  const press = (k) => {
    const e = new KeyboardEvent("keydown", { key: k, ctrlKey: true, cancelable: true });
    window.dispatchEvent(e);
    return e;
  };

  it("runs the actions, blocks the browser's own dialog, and stops when disabled or unmounted", () => {
    const onOpen = vi.fn();
    const onDownload = vi.fn();
    const view = renderHook((p) => useConvertShortcuts(p), { initialProps: { canDownload: true, onOpen, onDownload } });
    expect(press("s").defaultPrevented).toBe(true);
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(press("o").defaultPrevented).toBe(true);
    expect(onOpen).toHaveBeenCalledTimes(1);
    view.rerender({ enabled: false, canDownload: true, onOpen, onDownload });
    expect(press("s").defaultPrevented).toBe(false);
    view.rerender({ canDownload: false, onOpen, onDownload });
    expect(press("s").defaultPrevented).toBe(false);
    view.unmount();
    expect(press("o").defaultPrevented).toBe(false);
  });
});
