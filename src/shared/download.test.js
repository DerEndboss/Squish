import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { safeFileName, uniqueEntryNames, zipEntries } from "./download.js";

describe("safeFileName", () => {
  it("drops paths, so a zip entry cannot climb out of its folder", () => {
    expect(safeFileName("..\\..\\evil.png")).toBe("evil.png");
    expect(safeFileName("../../etc/passwd.png")).toBe("passwd.png");
    expect(safeFileName("C:\\Users\\me\\photo.jpg")).toBe("photo.jpg");
  });

  it("replaces characters Windows refuses and strips control and bidi characters", () => {
    expect(safeFileName('x:y*z?.png')).toBe("x_y_z_.png");
    expect(safeFileName("a\nb.png")).toBe("ab.png");
    expect(safeFileName("photo\u202Egnp.exe.png")).not.toMatch(/[\u202a-\u202e]/);
    expect(safeFileName("\u2066a\u2069.png")).toBe("a.png");
  });

  it("avoids hidden files, trailing dots and Windows device names", () => {
    expect(safeFileName(".htaccess")).toBe("htaccess");
    expect(safeFileName("--rf.png")).toBe("rf.png");
    expect(safeFileName("photo.png. ")).toBe("photo.png");
    expect(safeFileName("CON.png")).toBe("_CON.png");
    expect(safeFileName("lpt3")).toBe("_lpt3");
  });

  it("caps the length and keeps the extension", () => {
    const long = safeFileName(`${"a".repeat(240)}.webp`);
    expect(long.length).toBeLessThanOrEqual(120);
    expect(long.endsWith(".webp")).toBe(true);
    expect(safeFileName("😀".repeat(200) + ".png")).toMatch(/^(?:😀)+\.png$/u);
  });

  it("falls back for names with nothing left", () => {
    expect(safeFileName("...")).toBe("image");
    expect(safeFileName("\\\\")).toBe("image");
    expect(safeFileName("")).toBe("image");
  });

  it("leaves a normal name alone", () => {
    expect(safeFileName("holiday photo (2).webp")).toBe("holiday photo (2).webp");
    expect(safeFileName("日本語.avif")).toBe("日本語.avif");
  });
});

describe("zipEntries", () => {
  const bytes = (n) => new Uint8Array([n]);

  it("sanitises names and keeps case-variant duplicates apart", async () => {
    const blob = zipEntries([
      { name: "..\\..\\evil.png", bytes: bytes(1) },
      { name: "Dup.PNG", bytes: bytes(2) },
      { name: "dup.png", bytes: bytes(3) },
      { name: "CON.png", bytes: bytes(4) },
    ]);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(["Dup.PNG", "_CON.png", "dup (2).png", "evil.png"].sort());
    expect(files["Dup.PNG"][0]).toBe(2);
    expect(files["dup (2).png"][0]).toBe(3);
  });
});

describe("uniqueEntryNames", () => {
  it("treats names that differ only in case as the same file", () => {
    expect(uniqueEntryNames(["Dup.PNG", "dup.png"])).toEqual(["Dup.PNG", "dup (2).png"]);
  });

  it("keeps plain duplicates counting up", () => {
    expect(uniqueEntryNames(["a.png", "a.png", "b.png", "a.png"])).toEqual(["a.png", "a (2).png", "b.png", "a (3).png"]);
  });

  it("never hands out a name that is already taken", () => {
    expect(uniqueEntryNames(["a (2).png", "a.png", "a.png"])).toEqual(["a (2).png", "a.png", "a (3).png"]);
  });
});
