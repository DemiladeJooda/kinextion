/** Form Control's search, for exercises the built-in library doesn't have. */

import type { FastifyInstance } from "fastify";
import { formLookupSchema } from "@kinextion/shared";
import { lookUpExercise } from "./service.js";

export async function formRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);

  app.post(
    "/lookup",
    { config: { rateLimit: { max: 20, timeWindow: "1 hour", keyGenerator: (request) => request.headers.authorization ?? request.ip } } },
    async (request, reply) => {
      const parsed = formLookupSchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ success: false, error: "Type the name of an exercise." });

      try {
        const result = await lookUpExercise(parsed.data.query);
        if (!result) return reply.status(404).send({ success: false, error: "Couldn't find reliable form guidance for that. Try its usual name." });
        return { success: true, data: result };
      } catch (err) {
        request.log.warn({ err }, "exercise lookup failed");
        return reply.status(502).send({ success: false, error: "Couldn't search just now. Try again in a moment." });
      }
    }
  );
}
