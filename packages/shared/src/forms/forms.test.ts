import { describe, expect, it } from "vitest";
import { FORM_GROUPS, FORM_LIBRARY, exerciseFormSchema, formById, formFor, searchForms } from "./index.js";
import { avatarPrompt, avatarRequestSchema } from "../avatar/index.js";

const photo = "a".repeat(1200);

describe("the form library", () => {
  it("holds valid entries with unique ids, in every group", () => {
    for (const e of FORM_LIBRARY) expect(() => exerciseFormSchema.parse(e), e.name).not.toThrow();
    expect(new Set(FORM_LIBRARY.map((e) => e.id)).size).toBe(FORM_LIBRARY.length);
    for (const g of FORM_GROUPS) expect(FORM_LIBRARY.filter((e) => e.group === g.id).length, g.id).toBeGreaterThan(4);
    expect(FORM_LIBRARY.length).toBeGreaterThan(50);
  });

  it("draws each exercise as two different poses", () => {
    for (const e of FORM_LIBRARY) expect(e.start, e.name).not.toBe(e.end);
  });
});

describe("search", () => {
  const first = (q: string) => searchForms(q)[0]?.name;

  it("finds the obvious thing first", () => {
    expect(first("squat")).toBe("Squat");
    expect(first("squats")).toBe("Squat");
    expect(first("pushup")).toBe("Push-up");
    expect(first("push up")).toBe("Push-up");
    expect(first("rdl")).toBe("Romanian deadlift");
    expect(first("down dog")).toBe("Downward dog");
    expect(first("childs pose")).toBe("Child's pose");
  });

  it("finds by equipment and group, and needs every word", () => {
    expect(searchForms("kettlebell").map((e) => e.name)).toContain("Kettlebell swing");
    expect(searchForms("yoga").length).toBeGreaterThan(4);
    expect(searchForms("purple squat")).toEqual([]);
    expect(searchForms("copenhagen plank")).toEqual([]);
  });

  it("links a habit or workout name only when it's clear", () => {
    expect(formFor("20 push-ups before coffee")?.name).toBe("Push-up");
    expect(formFor("Romanian deadlift 3x8")?.name).toBe("Romanian deadlift");
    expect(formFor("Read ten pages")).toBeNull();
    expect(formFor("Prune the roses")).toBeNull();
  });
});

describe("avatar poses", () => {
  const ask = (exercise: unknown, extra = {}) =>
    avatarRequestSchema.parse({ kind: "form", consent: true, exercise, frame: "end", avatar: photo, ...extra });

  it("spells out the pose and keeps the person's body", () => {
    const prompt = avatarPrompt(ask({ id: "squat" }))!;
    expect(prompt).toContain(formById("squat")!.end);
    expect(prompt).toContain("true body shape");
    expect(prompt).toContain("empty studio");
  });

  it("draws the second pose from the first", () => {
    expect(avatarPrompt(ask({ id: "squat" }, { previous: photo }))).toContain("Only the pose changes");
  });

  it("refuses an exercise it doesn't know", () => {
    expect(avatarPrompt(ask({ id: "nope" }))).toBeNull();
  });
});
