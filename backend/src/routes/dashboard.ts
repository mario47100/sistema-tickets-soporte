import { Hono } from "hono";
import { requireAuth, requireRole } from "../middleware/auth";
import { getDashboardMetrics } from "../services/dashboard.service";
import type { AuthedEnv } from "../types";

/**
 * GET /api/dashboard → métricas globales del equipo de soporte.
 * Solo agentes: muestra datos de TODOS los tickets, así que un empleado
 * no debe verlo. (El "manager" del enunciado se modela como un agente;
 * ver decisiones en el README.)
 */
export const dashboardRoutes = new Hono<AuthedEnv>().get(
  "/",
  requireAuth,
  requireRole("agente"),
  async (c) => c.json({ data: await getDashboardMetrics() }),
);
