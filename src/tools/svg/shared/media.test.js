import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fileUrl, releaseUrls, svgUrl } from "./media.js";

const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
let made;
let revoked;
beforeEach(() => {
  made = 0;
  revoked = [];
  URL.createObjectURL = () => `blob:test/${(made += 1)}`;
  URL.revokeObjectURL = (u) => revoked.push(u);
});
afterEach(() => {
  releaseUrls();
  URL.createObjectURL = original.create;
  URL.revokeObjectURL = original.revoke;
});

describe("object urls", () => {
  it("keeps one url per file and revokes the one before when a new file arrives", () => {
    const a = new File(["a"], "a.png");
    const b = new File(["b"], "b.png");
    const first = fileUrl(a);
    expect(fileUrl(a)).toBe(first);
    expect(revoked).toEqual([]);
    fileUrl(b);
    expect(revoked).toEqual([first]);
  });
  it("revokes everything on release, and starts clean afterwards", () => {
    const file = fileUrl(new File(["a"], "a.png"));
    const one = svgUrl("<svg/>");
    const two = svgUrl("<svg viewBox='0 0 1 1'/>");
    releaseUrls();
    expect(revoked.sort()).toEqual([file, one, two].sort());
    expect(svgUrl("<svg/>")).not.toBe(one);
    releaseUrls();
  });
});
