import { describe, expect, it } from "vitest";
import { SHORTCUT_GROUPS, formatKeys, isMac, keyLabels } from "./shortcuts.js";

describe("shortcut labels", () => {
  it("shows Ctrl on PCs and the Command and Shift glyphs on a Mac", () => {
    expect(keyLabels(["Mod", "Shift", "Z"], false)).toEqual(["Ctrl", "Shift", "Z"]);
    expect(keyLabels(["Mod", "Shift", "Z"], true)).toEqual(["⌘", "⇧", "Z"]);
    expect(formatKeys("Mod+K", false)).toBe("Ctrl+K");
    expect(formatKeys(["Mod", "K"], true)).toBe("⌘K");
  });

  it("detects Apple platforms from the platform string", () => {
    expect(isMac({ platform: "MacIntel" })).toBe(true);
    expect(isMac({ userAgentData: { platform: "macOS" } })).toBe(true);
    expect(isMac({ platform: "Linux x86_64" })).toBe(false);
    expect(isMac({})).toBe(false);
  });
});

describe("shortcut sheet data", () => {
  it("has the shell keys and one group per tool that has keys of its own", () => {
    expect(SHORTCUT_GROUPS.map((g) => g.id)).toEqual(["app", "edit", "draw"]);
    expect(SHORTCUT_GROUPS[0].items.map((i) => i.keys.join("+"))).toContain("Mod+K");
  });

  it("describes every row and never repeats a key combination inside one group", () => {
    for (const group of SHORTCUT_GROUPS) {
      const combos = group.items.map((i) => i.keys.join("+"));
      expect(new Set(combos).size).toBe(combos.length);
      for (const item of group.items) expect(item.what.length).toBeGreaterThan(2);
    }
  });
});
