import { describe, expect, it } from "vitest";
import { EVIDENCE, HABIT_FORMATION, PLANNING, evidenceFor } from "./index.js";

describe("evidenceFor", () => {
  it("matches what the habit is, not just when it happens", () => {
    expect(evidenceFor({ name: "Phone out of the bedroom", tiny: "Put my phone on the kitchen charger", category: "physical" }).id).toBe("screens-before-bed");
    expect(evidenceFor({ name: "Evening walk", anchor: "After I put my phone down", tiny: "Walk to the end of the street", category: "physical" }).id).toBe("daily-steps");
    expect(evidenceFor({ name: "Same bedtime", tiny: "Lights out by 11", full: "In bed by 10:45", category: "physical" }).id).toBe("sleep-regularity");
    expect(evidenceFor({ name: "Push-ups", tiny: "Do 5 push-ups", category: "physical" }).id).toBe("strength-training");
    expect(evidenceFor({ name: "Call a friend", tiny: "Text someone I miss", category: "emotional" }).id).toBe("social-ties");
    expect(evidenceFor({ name: "One line journal", tiny: "Write one sentence", category: "emotional" }).id).toBe("expressive-writing");
    expect(evidenceFor({ name: "Breathe", tiny: "Three slow breaths", category: "mental" }).id).toBe("meditation");
    expect(evidenceFor({ name: "Less scrolling", tiny: "Instagram only after lunch", category: "mental" }).id).toBe("social-media-limit");
  });

  it("only offers a finding to the part of life it was studied in", () => {
    // Walking for mood is the depression trials, not the steps-and-mortality cohort.
    expect(evidenceFor({ name: "Morning walk", tiny: "Walk for five minutes", category: "emotional" }).id).toBe("exercise-depression");
  });

  it("falls back to planning, never to nothing", () => {
    expect(evidenceFor({ name: "Drink water", tiny: "One glass", category: "physical" })).toBe(PLANNING);
    expect(evidenceFor({ name: "" })).toBe(PLANNING);
  });

  it("doesn't trip on words inside other words", () => {
    // "app" must not match "happy"; "bed" must not need "bedroom" to count as sleep.
    expect(evidenceFor({ name: "Happy hour swap", tiny: "Sparkling water instead", category: "physical" })).toBe(PLANNING);
  });

  it("only cites real sources, credited to their authors", () => {
    for (const e of [...EVIDENCE, HABIT_FORMATION, PLANNING]) {
      expect(e.url).toMatch(/^https:\/\/doi\.org\/10\./);
      expect(e.credit).toMatch(/\d{4}$/);
      // Attributed to people, never stated as plain fact.
      expect(e.finding).toMatch(/[A-Z][a-z]+ [A-Z][a-z-]+(?: and colleagues)?|[A-Z][a-z]+ and [A-Z][a-z]+/);
      expect(e.finding).not.toMatch(/studies show|research proves|science says/i);
    }
  });
});
