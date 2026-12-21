import { describe, expect, it } from "vitest";
import { PrepareError, errorCode } from "./errors.js";

describe("errorCode", () => {
  it("passes prepare errors through", () => {
    expect(errorCode(new PrepareError("heic"))).toBe("heic");
  });

  it("recognises decoder failures from the browser", () => {
    expect(errorCode(new Error("The source image could not be decoded."))).toBe("unreadable");
    expect(errorCode({ name: "InvalidStateError", message: "" })).toBe("unreadable");
  });

  it("recognises memory trouble", () => {
    expect(errorCode(new RangeError("Array buffer allocation failed"))).toBe("memory");
    expect(errorCode(new Error("memory access out of bounds"))).toBe("memory");
  });

  it("falls back to a generic code", () => {
    expect(errorCode(new Error("boom"))).toBe("generic");
    expect(errorCode(undefined)).toBe("generic");
  });
});
