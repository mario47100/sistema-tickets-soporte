import { Hono } from "hono";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../lib/validation";
import * as ticketService from "../services/tickets.service";
import type { AuthedEnv } from "../types";
import {
  assignTicketSchema,
  changeStatusSchema,
  createCommentSchema,
  createTicketSchema,
  listTicketsQuery,
  ticketIdParam,
  updateTicketSchema,
} from "../validators/tickets";

/**
 * Rutas de tickets. Cada ruta: 1) valida la entrada, 2) llama al servicio, 3) responde.
 * Los permisos finos (¿es el creador?, ¿es el agente asignado?) los decide el servicio
 * con las reglas de lib/ticket-rules.ts.
 *
 *   GET    /api/tickets                 listar (filtros + paginación)
 *   POST   /api/tickets                 crear (solo empleados)
 *   GET    /api/tickets/:id             detalle con comentarios e historial
 *   PATCH  /api/tickets/:id             editar datos del ticket
 *   PATCH  /api/tickets/:id/assignee    asignar a un agente (solo agentes)
 *   PATCH  /api/tickets/:id/status      cambiar estado (máquina de estados)
 *   POST   /api/tickets/:id/comments    agregar comentario
 */
export const ticketRoutes = new Hono<AuthedEnv>()
  .use(requireAuth)

  .get("/", validate("query", listTicketsQuery), async (c) => {
    const result = await ticketService.listTickets(c.get("user"), c.req.valid("query"));
    return c.json(result);
  })

  .post("/", requireRole("empleado"), validate("json", createTicketSchema), async (c) => {
    const ticket = await ticketService.createTicket(c.get("user"), c.req.valid("json"));
    return c.json({ data: ticket }, 201);
  })

  .get("/:id", validate("param", ticketIdParam), async (c) => {
    const { id } = c.req.valid("param");
    const ticket = await ticketService.getTicketDetail(c.get("user"), id);
    return c.json({ data: ticket });
  })

  .patch("/:id", validate("param", ticketIdParam), validate("json", updateTicketSchema), async (c) => {
    const { id } = c.req.valid("param");
    const ticket = await ticketService.updateTicket(c.get("user"), id, c.req.valid("json"));
    return c.json({ data: ticket });
  })

  .patch(
    "/:id/assignee",
    requireRole("agente"),
    validate("param", ticketIdParam),
    validate("json", assignTicketSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const { assigneeId } = c.req.valid("json");
      const ticket = await ticketService.assignTicket(c.get("user"), id, assigneeId);
      return c.json({ data: ticket });
    },
  )

  .patch(
    "/:id/status",
    validate("param", ticketIdParam),
    validate("json", changeStatusSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const { status } = c.req.valid("json");
      const ticket = await ticketService.changeTicketStatus(c.get("user"), id, status);
      return c.json({ data: ticket });
    },
  )

  .post(
    "/:id/comments",
    validate("param", ticketIdParam),
    validate("json", createCommentSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const { content } = c.req.valid("json");
      const comment = await ticketService.addComment(c.get("user"), id, content);
      return c.json({ data: comment }, 201);
    },
  );
