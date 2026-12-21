import { describe, expect, it } from "vitest";
import { OPENS } from "./openFormats.js";
import de from "../../i18n/dict/convert/de.js";
import es from "../../i18n/dict/convert/es.js";
import hi from "../../i18n/dict/convert/hi.js";
import zh from "../../i18n/dict/convert/zh.js";

const SENTENCE = "Opens JPEG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC";

describe("the formats stuck on the drop zone", () => {
  it("are exactly the ones the translated sentence names, in every language", () => {
    expect(OPENS).toEqual(SENTENCE.replace(/^Opens /, "").replace(" and ", ", ").split(", "));
    for (const dict of [de, es, zh, hi]) for (const name of OPENS) expect(dict[SENTENCE]).toContain(name);
  });
});
