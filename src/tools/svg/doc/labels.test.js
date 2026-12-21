import { describe, expect, it } from "vitest";
import de from "../../../i18n/dict/svg/de.js";
import es from "../../../i18n/dict/svg/es.js";
import hi from "../../../i18n/dict/svg/hi.js";
import zh from "../../../i18n/dict/svg/zh.js";
import { LABELS } from "./shapes.js";

describe("layer names", () => {
  it("are translated in every language, and a group layer is not the Group command", () => {
    for (const [lang, dict] of Object.entries({ de, es, hi, zh })) {
      for (const label of Object.values(LABELS)) expect(dict[label], `${lang}: ${label}`).toBeTruthy();
      expect(dict[LABELS.group]).not.toBe(dict.Group);
    }
  });
});
