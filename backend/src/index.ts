import { Hono } from "hono";
import { logger } from "hono/logger";
import { env } from "./env";

const app = new Hono();

app.use("*", logger());

// Endpoint simple para verificar que el servidor está vivo
app.get("/health", (c) => c.json({ status: "ok" }));

export default {
  port: env.PORT,
  fetch: app.fetch,
};
