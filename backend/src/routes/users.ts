import { Hono } from "hono";
import { requireAuth, requireRole } from "../middleware/auth";
import { listAgents } from "../services/tickets.service";
import type { AuthedEnv } from "../types";

/** GET /api/users/agents → lista de agentes (para el selector de asignación). */
export const userRoutes = new Hono<AuthedEnv>().get(
  "/agents",
  requireAuth,
  requireRole("agente"),
  async (c) => c.json({ data: await listAgents() }),
);
