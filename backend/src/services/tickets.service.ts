import { and, asc, desc, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { db } from "../db";
import { comments, tickets, ticketStatusHistory, user, type TicketStatus } from "../db/schema";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import {
  canAssign,
  canComment,
  canEditTicket,
  canViewTicket,
  checkStatusChange,
  isAgent,
} from "../lib/ticket-rules";
import type { AuthUser } from "../lib/auth";
import type { CreateTicketInput, ListTicketsQuery, UpdateTicketInput } from "../validators/tickets";

/**
 * Capa de servicio: aquí vive la lógica de negocio y el acceso a la base de datos.
 * Las rutas solo validan la entrada, llaman a estas funciones y responden.
 */

// Columnas públicas de un usuario (nunca devolvemos datos sensibles)
const publicUser = { columns: { id: true, name: true, email: true, role: true } } as const;

/** Escapa % y _ para que el texto de búsqueda se tome literal en ILIKE. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

/** Busca un ticket y verifica que el usuario pueda verlo. */
async function getVisibleTicket(actor: AuthUser, ticketId: number) {
  const ticket = await db.query.tickets.findFirst({ where: eq(tickets.id, ticketId) });
  // Si el empleado no puede verlo respondemos 404 (no 403) para no revelar que existe
  if (!ticket || !canViewTicket(actor, ticket)) throw notFound("Ticket no encontrado");
  return ticket;
}

export async function listTickets(actor: AuthUser, query: ListTicketsQuery) {
  const filters: SQL[] = [];

  // Permisos: el empleado solo ve sus tickets
  if (!isAgent(actor)) filters.push(eq(tickets.createdBy, actor.id));

  if (query.status) filters.push(eq(tickets.status, query.status));
  if (query.priority) filters.push(eq(tickets.priority, query.priority));
  if (query.category) filters.push(eq(tickets.category, query.category));
  if (query.search) {
    const pattern = `%${escapeLike(query.search)}%`;
    filters.push(or(ilike(tickets.title, pattern), ilike(tickets.description, pattern))!);
  }
  if (isAgent(actor) && query.assigned === "me") filters.push(eq(tickets.assignedTo, actor.id));
  if (isAgent(actor) && query.assigned === "unassigned") filters.push(isNull(tickets.assignedTo));

  const where = filters.length ? and(...filters) : undefined;
  const offset = (query.page - 1) * query.pageSize;

  const [rows, total] = await Promise.all([
    db.query.tickets.findMany({
      where,
      with: { creator: publicUser, assignee: publicUser },
      orderBy: [desc(tickets.createdAt), desc(tickets.id)],
      limit: query.pageSize,
      offset,
    }),
    db.$count(tickets, where),
  ]);

  return {
    data: rows,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getTicketDetail(actor: AuthUser, ticketId: number) {
  await getVisibleTicket(actor, ticketId);

  const ticket = await db.query.tickets.findFirst({
    where: eq(tickets.id, ticketId),
    with: {
      creator: publicUser,
      assignee: publicUser,
      comments: { with: { author: publicUser }, orderBy: [asc(comments.createdAt)] },
      statusHistory: {
        with: { changedByUser: publicUser },
        orderBy: [asc(ticketStatusHistory.changedAt)],
      },
    },
  });
  if (!ticket) throw notFound("Ticket no encontrado");
  return ticket;
}

export async function createTicket(actor: AuthUser, input: CreateTicketInput) {
  // Transacción: el ticket y su primer registro de historial se guardan juntos o ninguno
  return db.transaction(async (tx) => {
    const [ticket] = await tx
      .insert(tickets)
      .values({ ...input, createdBy: actor.id })
      .returning();
    if (!ticket) throw new Error("No se pudo crear el ticket");

    await tx.insert(ticketStatusHistory).values({
      ticketId: ticket.id,
      changedBy: actor.id,
      fromStatus: null,
      toStatus: "abierto",
    });
    return ticket;
  });
}

export async function updateTicket(actor: AuthUser, ticketId: number, input: UpdateTicketInput) {
  const ticket = await getVisibleTicket(actor, ticketId);
  if (!canEditTicket(actor, ticket)) {
    throw forbidden(
      isAgent(actor)
        ? "No se puede editar un ticket cerrado"
        : "Solo puedes editar tus tickets mientras estén abiertos",
    );
  }

  const [updated] = await db.update(tickets).set(input).where(eq(tickets.id, ticketId)).returning();
  return updated;
}

export async function assignTicket(actor: AuthUser, ticketId: number, assigneeId: string) {
  const ticket = await getVisibleTicket(actor, ticketId);
  if (!canAssign(actor, ticket)) {
    throw isAgent(actor)
      ? conflict("Solo se pueden asignar tickets abiertos o en progreso")
      : forbidden("Solo los agentes pueden asignar tickets");
  }

  const assignee = await db.query.user.findFirst({ where: eq(user.id, assigneeId) });
  if (!assignee) throw badRequest("El usuario a asignar no existe");
  if (assignee.role !== "agente") throw badRequest("Solo se puede asignar a usuarios con rol agente");

  const [updated] = await db
    .update(tickets)
    .set({ assignedTo: assignee.id })
    .where(eq(tickets.id, ticketId))
    .returning();
  return updated;
}

export async function changeTicketStatus(actor: AuthUser, ticketId: number, to: TicketStatus) {
  const ticket = await getVisibleTicket(actor, ticketId);

  const check = checkStatusChange(actor, ticket, to);
  if (!check.ok) {
    // Transición inválida → 409 (conflicto con el estado actual); falta de permiso → 403
    throw check.reason === "forbidden" ? forbidden(check.message) : conflict(check.message);
  }

  return db.transaction(async (tx) => {
    // El WHERE incluye el estado actual: si otra persona lo cambió justo antes,
    // no se actualiza nada y avisamos (evita condiciones de carrera).
    const [updated] = await tx
      .update(tickets)
      .set({
        status: to,
        // resolved_at se llena automáticamente al resolver; al cerrar se conserva
        ...(to === "resuelto" ? { resolvedAt: new Date() } : {}),
      })
      .where(and(eq(tickets.id, ticketId), eq(tickets.status, ticket.status)))
      .returning();

    if (!updated) throw conflict("El ticket fue modificado por otra persona. Recarga e intenta de nuevo");

    await tx.insert(ticketStatusHistory).values({
      ticketId,
      changedBy: actor.id,
      fromStatus: ticket.status,
      toStatus: to,
    });
    return updated;
  });
}

export async function addComment(actor: AuthUser, ticketId: number, content: string) {
  const ticket = await getVisibleTicket(actor, ticketId);
  if (!canComment(actor, ticket)) {
    throw forbidden(
      ticket.status === "cerrado"
        ? "No se puede comentar un ticket cerrado"
        : "Solo el creador del ticket o el agente asignado pueden comentar",
    );
  }

  const [comment] = await db
    .insert(comments)
    .values({ ticketId, userId: actor.id, content })
    .returning();
  if (!comment) throw new Error("No se pudo crear el comentario");

  return {
    ...comment,
    author: { id: actor.id, name: actor.name, email: actor.email, role: actor.role },
  };
}

export async function listAgents() {
  return db.query.user.findMany({
    where: eq(user.role, "agente"),
    columns: { id: true, name: true, email: true },
    orderBy: [asc(user.name)],
  });
}
