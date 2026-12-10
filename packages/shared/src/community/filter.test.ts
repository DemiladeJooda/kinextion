import { describe, expect, it } from "vitest";
import { isObjectionable } from "./filter.js";

// Decoded at runtime so the test file doesn't spell the slurs out either.
const rot13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));

describe("comment filter", () => {
  it("catches slurs, disguised or not", () => {
    const slur = rot13("snttbg");
    expect(isObjectionable(`you're a ${slur}`)).toBe(true);
    expect(isObjectionable(slur.toUpperCase())).toBe(true);
    expect(isObjectionable(slur.split("").join(" "))).toBe(true);
    expect(isObjectionable(`${slur.slice(0, 1)}4${slur.slice(2)}`)).toBe(true);
    expect(isObjectionable(`${rot13("snt")}s`)).toBe(true);
  });

  it("catches telling someone to kill themselves", () => {
    expect(isObjectionable("just kill yourself")).toBe(true);
    expect(isObjectionable("go hang urself")).toBe(true);
    expect(isObjectionable(rot13("xlf"))).toBe(true);
  });

  it("leaves ordinary venting and innocent words alone", () => {
    for (const ok of [
      "this week was shit, honestly",
      "I add spice to everything now",
      "Niger and Nigeria are on my travel list",
      "the fagioli recipe was great",
      "I nearly killed myself laughing",
      "Scunthorpe United won",
      "skyscraper views on my run",
    ]) {
      expect(isObjectionable(ok), ok).toBe(false);
    }
  });
});
