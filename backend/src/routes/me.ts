import { Hono } from "hono";
import { requireAuth } from "../middleware/auth";
import type { AuthedEnv } from "../types";

/** GET /api/me → datos del usuario autenticado (incluye su rol). */
export const meRoutes = new Hono<AuthedEnv>().get("/", requireAuth, (c) => {
  const { id, name, email, role, createdAt } = c.get("user");
  return c.json({ data: { id, name, email, role, createdAt } });
});
