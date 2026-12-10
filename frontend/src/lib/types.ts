/**
 * Tipos y catálogos compartidos del frontend.
 * Los valores coinciden con los enums de PostgreSQL del backend.
 */

export const USER_ROLES = ["empleado", "agente"] as const;
export const TICKET_CATEGORIES = ["hardware", "software", "red", "accesos", "otro"] as const;
export const TICKET_PRIORITIES = ["critica", "alta", "media", "baja"] as const;
export const TICKET_STATUSES = ["abierto", "en_progreso", "resuelto", "cerrado"] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Etiquetas en español para mostrar en la interfaz. */
export const LABELS = {
  role: { empleado: "Empleado", agente: "Agente" },
  category: { hardware: "Hardware", software: "Software", red: "Red", accesos: "Accesos", otro: "Otro" },
  priority: { critica: "Crítica", alta: "Alta", media: "Media", baja: "Baja" },
  status: { abierto: "Abierto", en_progreso: "En progreso", resuelto: "Resuelto", cerrado: "Cerrado" },
} as const;

export type PublicUser = { id: string; name: string; email: string; role: UserRole };

export type CurrentUser = PublicUser & { createdAt: string };
