/**
 * Looking an exercise up online, and the rules around drawing one.
 *
 * Worth pinning: nothing is returned without real sources, pose text can't be
 * changed on the way back, and a wrong picture is never sent.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";

process.env.NODE_ENV = "test";
process.env.INTEGRATIONS_ENCRYPTION_KEY = "test-key-for-forms";
process.env.OPENAI_API_KEY = "sk-test";
process.env.ANTHROPIC_API_KEY = "sk-ant-test";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = { messages: { create } };
    messages = { create };
  },
}));
vi.mock("@kinextion/database", () => ({ prisma: { aiUsage: { create: vi.fn(async () => ({})) } } }));

const { formRoutes } = await import("../src/modules/forms/routes.js");
const { avatarRoutes } = await import("../src/modules/avatar/routes.js");
const { sealExercise } = await import("../src/modules/forms/service.js");
const { FORM_LIBRARY } = await import("@kinextion/shared");

const WRITE_UP = {
  isExercise: true,
  name: "Copenhagen plank",
  group: "core",
  gear: "Bench",
  view: "front",
  hold: true,
  aka: [],
  checks: [{ name: "Hips", good: "level" }, { name: "Line", good: "straight" }, { name: "Elbow", good: "under the shoulder" }],
  steps: ["Lie on your side.", "Lift your hips."],
  avoid: "Sagging.",
  start: "lying on one side",
  end: "hips lifted",
};
const results = { type: "web_search_tool_result", content: [{ type: "web_search_result", title: "Guide", url: "https://www.example.com/plank" }, { type: "web_search_result", title: "Same site", url: "https://example.com/b" }] };
const says = (body: unknown, ...blocks: unknown[]) => ({ stop_reason: "end_turn", content: [...blocks, { type: "text", text: JSON.stringify(body) }] });

const photo = "a".repeat(1200);
let app: FastifyInstance;
const draw = vi.fn();

beforeAll(async () => {
  app = Fastify();
  app.decorate("requireAuth", (async () => {}) as never);
  await app.register(formRoutes, { prefix: "/forms" });
  await app.register(avatarRoutes, { prefix: "/avatar" });
  vi.stubGlobal("fetch", draw);
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await app.close();
});
beforeEach(() => {
  create.mockReset();
  draw.mockReset().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [{ b64_json: "PICTURE" }] }) });
});

const look = (query: string) => app.inject({ method: "POST", url: "/forms/lookup", payload: { query } });
const pose = (exercise: unknown) => app.inject({ method: "POST", url: "/avatar/generate", payload: { kind: "form", consent: true, exercise, frame: "end", avatar: photo } });

describe("looking up an exercise", () => {
  it("returns a write-up with one source per site, then remembers it", async () => {
    create.mockResolvedValue(says(WRITE_UP, results));
    const res = (await look("copenhagen plank")).json();
    expect(res.data.exercise.id).toBe("found-copenhagen-plank");
    expect(res.data.sources).toEqual([{ title: "Guide", url: "https://www.example.com/plank" }]);
    await look("Copenhagen Plank");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("returns nothing when no page was read, or it isn't an exercise", async () => {
    create.mockResolvedValueOnce(says(WRITE_UP));
    expect((await look("made up move")).statusCode).toBe(404);
    create.mockResolvedValueOnce(says({ ...WRITE_UP, isExercise: false }, results));
    expect((await look("chocolate cake")).statusCode).toBe(404);
  });
});

describe("drawing a pose", () => {
  it("sends a picture only once the pose has been checked", async () => {
    create.mockResolvedValue(says({ ok: true, problem: "" }));
    const res = await pose({ id: "squat" });
    expect(res.json().data.image).toBe("PICTURE");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("redraws once with the fix, then withholds it", async () => {
    create.mockResolvedValue(says({ ok: false, problem: "Heels are lifted" }));
    const res = await pose({ id: "squat" });
    expect(res.statusCode).toBe(422);
    expect(draw).toHaveBeenCalledTimes(2);
    expect((draw.mock.calls[1]![1].body as FormData).get("prompt")).toContain("Heels are lifted");
  });

  it("refuses a found exercise whose text was changed", async () => {
    create.mockResolvedValue(says({ ok: true, problem: "" }));
    const real = { ...FORM_LIBRARY[0]!, id: "found-x" };
    const seal = sealExercise(real);
    expect((await pose({ found: { ...real, end: "something else" }, seal })).statusCode).toBe(400);
    expect(draw).not.toHaveBeenCalled();
    expect((await pose({ found: real, seal })).statusCode).toBe(200);
  });
});
