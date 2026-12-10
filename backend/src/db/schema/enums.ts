import { pgEnum } from "drizzle-orm/pg-core";

/**
 * Enums de PostgreSQL.
 * Usamos enums nativos (y no texto libre) para que la base de datos
 * rechace cualquier valor que no esté en la lista. Los mismos arreglos
 * se reutilizan en la validación del API (Zod) y en el frontend,
 * así hay una sola fuente de verdad.
 */

export const USER_ROLES = ["empleado", "agente"] as const;
export const TICKET_CATEGORIES = ["hardware", "software", "red", "accesos", "otro"] as const;
export const TICKET_PRIORITIES = ["critica", "alta", "media", "baja"] as const;
export const TICKET_STATUSES = ["abierto", "en_progreso", "resuelto", "cerrado"] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const ticketCategoryEnum = pgEnum("ticket_category", TICKET_CATEGORIES);
export const ticketPriorityEnum = pgEnum("ticket_priority", TICKET_PRIORITIES);
export const ticketStatusEnum = pgEnum("ticket_status", TICKET_STATUSES);
