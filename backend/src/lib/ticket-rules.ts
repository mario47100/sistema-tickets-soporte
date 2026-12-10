import type { TicketStatus } from "../db/schema";

/**
 * Reglas de negocio de los tickets, escritas como funciones puras
 * (no tocan la base de datos). Así se pueden testear fácilmente y
 * todas las reglas de permisos viven en un solo lugar.
 */

// Better Auth tipa el rol como opcional; en la base de datos siempre tiene valor (default "empleado")
type Actor = { id: string; role?: string | null };
type TicketLike = { status: TicketStatus; createdBy: string; assignedTo: string | null };

/** Máquina de estados: desde cada estado, a cuáles se puede pasar. */
export const STATUS_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  abierto: ["en_progreso"],
  en_progreso: ["resuelto"],
  resuelto: ["cerrado"],
  cerrado: [],
};

export const isAgent = (actor: Actor) => actor.role === "agente";
const isCreator = (actor: Actor, ticket: TicketLike) => ticket.createdBy === actor.id;
const isAssignee = (actor: Actor, ticket: TicketLike) => ticket.assignedTo === actor.id;

export const isValidTransition = (from: TicketStatus, to: TicketStatus) =>
  STATUS_TRANSITIONS[from].includes(to);

/** Los agentes ven todos los tickets; los empleados solo los que crearon. */
export const canViewTicket = (actor: Actor, ticket: TicketLike) =>
  isAgent(actor) || isCreator(actor, ticket);

/**
 * Editar título/descripción/categoría/prioridad:
 * - el creador, mientras el ticket siga "abierto" (nadie lo ha tomado aún)
 * - cualquier agente, mientras no esté "cerrado" (por ejemplo, para corregir la prioridad)
 */
export const canEditTicket = (actor: Actor, ticket: TicketLike) => {
  if (isAgent(actor)) return ticket.status !== "cerrado";
  return isCreator(actor, ticket) && ticket.status === "abierto";
};

/** Comentar: el creador del ticket o el agente asignado, si no está cerrado. */
export const canComment = (actor: Actor, ticket: TicketLike) =>
  ticket.status !== "cerrado" && (isCreator(actor, ticket) || isAssignee(actor, ticket));

/** Asignar: solo agentes, y solo tickets que aún se están trabajando. */
export const canAssign = (actor: Actor, ticket: TicketLike) =>
  isAgent(actor) && (ticket.status === "abierto" || ticket.status === "en_progreso");

/**
 * Resultado de validar un cambio de estado:
 * - "invalid_transition": el cambio no tiene sentido con el estado actual (→ HTTP 409)
 * - "forbidden": el cambio es válido, pero este usuario no puede hacerlo (→ HTTP 403)
 */
export type StatusChangeCheck =
  | { ok: true }
  | { ok: false; reason: "invalid_transition" | "forbidden"; message: string };

/**
 * Cambio de estado:
 * - La transición debe existir en la máquina de estados (no se salta de abierto a cerrado).
 * - Pasar a "en_progreso" o "resuelto": solo el agente asignado.
 * - Pasar a "cerrado": el agente asignado o el creador (confirma que quedó resuelto).
 */
export const checkStatusChange = (
  actor: Actor,
  ticket: TicketLike,
  to: TicketStatus,
): StatusChangeCheck => {
  const invalid = (message: string) => ({ ok: false, reason: "invalid_transition", message }) as const;
  const forbidden = (message: string) => ({ ok: false, reason: "forbidden", message }) as const;

  if (ticket.status === to) return invalid(`El ticket ya está en estado "${to}"`);
  if (!isValidTransition(ticket.status, to)) {
    return invalid(`Transición no permitida: de "${ticket.status}" a "${to}"`);
  }
  if (to === "cerrado") {
    return isAssignee(actor, ticket) || isCreator(actor, ticket)
      ? { ok: true }
      : forbidden("Solo el creador o el agente asignado pueden cerrar el ticket");
  }
  if (!ticket.assignedTo) return invalid("El ticket debe estar asignado a un agente antes de trabajarlo");
  return isAssignee(actor, ticket)
    ? { ok: true }
    : forbidden("Solo el agente asignado puede cambiar este estado");
};
