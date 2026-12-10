import type { TicketStatus } from "./types";

/**
 * Reglas de permisos en el frontend: SOLO deciden qué botones mostrar.
 * Son un espejo de backend/src/lib/ticket-rules.ts; la seguridad real la
 * aplica el backend (si alguien fuerza una petición, recibe 403/409).
 */

type Actor = { id: string; role: string };
type TicketLike = { status: TicketStatus; createdBy: string; assignedTo: string | null };

const isAgent = (a: Actor) => a.role === "agente";
const isCreator = (a: Actor, t: TicketLike) => t.createdBy === a.id;
const isAssignee = (a: Actor, t: TicketLike) => t.assignedTo === a.id;

export const canComment = (a: Actor, t: TicketLike) =>
  t.status !== "cerrado" && (isCreator(a, t) || isAssignee(a, t));

export const canAssign = (a: Actor, t: TicketLike) =>
  isAgent(a) && (t.status === "abierto" || t.status === "en_progreso");

export const canEdit = (a: Actor, t: TicketLike) =>
  isAgent(a) ? t.status !== "cerrado" : isCreator(a, t) && t.status === "abierto";

/** Acción de estado disponible para este usuario (o el motivo por el que no hay). */
export type StatusAction = { to: TicketStatus; label: string } | { hint: string } | null;

export function nextStatusAction(a: Actor, t: TicketLike): StatusAction {
  switch (t.status) {
    case "abierto":
      if (!isAgent(a)) return { hint: "Un agente tomará tu ticket pronto." };
      if (!t.assignedTo) return { hint: "Asigna el ticket a un agente para empezar a trabajarlo." };
      return isAssignee(a, t) ? { to: "en_progreso", label: "Comenzar a trabajar" } : null;
    case "en_progreso":
      return isAssignee(a, t) ? { to: "resuelto", label: "Marcar como resuelto" } : null;
    case "resuelto":
      return isAssignee(a, t) || isCreator(a, t) ? { to: "cerrado", label: "Cerrar ticket" } : null;
    case "cerrado":
      return { hint: "Este ticket está cerrado." };
  }
}
