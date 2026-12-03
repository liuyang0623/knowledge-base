import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import sensible from "@fastify/sensible";
import { ZodError } from "zod";
import { API_PREFIX } from "@kb/shared";
import { healthRoutes } from "./routes/health.js";
import { authRoutes } from "./routes/auth.js";
import { spacesRoutes } from "./routes/spaces.js";
import { spaceMembersRoutes } from "./routes/space-members.js";
import { pagesRoutes } from "./routes/pages.js";
import { commentsRoutes } from "./routes/comments.js";
import { searchRoutes } from "./routes/search.js";
import { homeRoutes } from "./routes/home.js";
import { profileRoutes } from "./routes/profile.js";
import { pushRoutes } from "./routes/push.js";
import { notificationsRoutes } from "./routes/notifications.js";
import { filesRoutes } from "./routes/files.js";
import { AppError, errorBody } from "./lib/errors.js";

export async function buildServer() {
  const app = Fastify({
    logger: true,
  });

  await app.register(sensible);
  await app.register(cookie);
  await app.register(cors, {
    origin:
      process.env.CORS_ORIGIN?.split(",")
        .map((o) => o.trim())
        .filter(Boolean) ?? ["http://localhost:3000"],
    credentials: true,
    // Default @fastify/cors methods omit PATCH/DELETE; autosave + CRUD need them.
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send(
        errorBody("VALIDATION_ERROR", err.issues.map((i) => i.message).join("; ")),
      );
    }
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send(errorBody(err.code, err.message));
    }
    // Empty body + application/json (common for bodyless POST from clients)
    const code = (err as { code?: string }).code;
    if (
      code === "FST_ERR_CTP_EMPTY_JSON_BODY" ||
      code === "FST_ERR_CTP_INVALID_JSON_BODY"
    ) {
      return reply.status(400).send(errorBody("VALIDATION_ERROR", "Invalid JSON body"));
    }
    app.log.error(err);
    return reply.status(500).send(errorBody("INTERNAL", "Internal server error"));
  });

  await app.register(healthRoutes, { prefix: API_PREFIX });
  await app.register(authRoutes, { prefix: API_PREFIX });
  await app.register(spacesRoutes, { prefix: API_PREFIX });
  await app.register(spaceMembersRoutes, { prefix: API_PREFIX });
  await app.register(pagesRoutes, { prefix: API_PREFIX });
  await app.register(commentsRoutes, { prefix: API_PREFIX });
  await app.register(searchRoutes, { prefix: API_PREFIX });
  await app.register(homeRoutes, { prefix: API_PREFIX });
  await app.register(profileRoutes, { prefix: API_PREFIX });
  await app.register(pushRoutes, { prefix: API_PREFIX });
  await app.register(notificationsRoutes, { prefix: API_PREFIX });
  await app.register(filesRoutes, { prefix: API_PREFIX });

  app.get("/", async () => ({
    name: "knowledge-base-api",
    version: "0.1.0",
    docs: `${API_PREFIX}/health`,
  }));

  return app;
}
