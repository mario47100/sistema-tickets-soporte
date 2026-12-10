import { z } from "zod";
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from "../db/schema";

/**
 * Schemas de validación de las peticiones de tickets.
 * Reutilizan los mismos arreglos de los enums de la base de datos,
 * así nunca se desincronizan.
 */

const title = z
  .string({ error: "El título es obligatorio" })
  .trim()
  .min(5, "El título debe tener al menos 5 caracteres")
  .max(150, "El título no puede pasar de 150 caracteres");

const description = z
  .string({ error: "La descripción es obligatoria" })
  .trim()
  .min(10, "Describe el problema con al menos 10 caracteres")
  .max(5000, "La descripción no puede pasar de 5000 caracteres");

const category = z.enum(TICKET_CATEGORIES, { error: "Categoría inválida" });
const priority = z.enum(TICKET_PRIORITIES, { error: "Prioridad inválida" });
const status = z.enum(TICKET_STATUSES, { error: "Estado inválido" });

// Máximo de la columna integer de PostgreSQL: un id mayor provocaría un error 500 en la base
const MAX_INT = 2_147_483_647;

export const ticketIdParam = z.object({
  id: z.coerce.number({ error: "Id inválido" }).int("Id inválido").positive("Id inválido").max(MAX_INT, "Id inválido"),
});

export const createTicketSchema = z.object({ title, description, category, priority });

export const updateTicketSchema = z
  .object({ title, description, category, priority })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Envía al menos un campo para actualizar",
  });

export const changeStatusSchema = z.object({ status });

export const assignTicketSchema = z.object({
  assigneeId: z.string({ error: "assigneeId es obligatorio" }).trim().min(1, "assigneeId es obligatorio"),
});

export const createCommentSchema = z.object({
  content: z
    .string({ error: "El comentario es obligatorio" })
    .trim()
    .min(1, "El comentario no puede estar vacío")
    .max(2000, "El comentario no puede pasar de 2000 caracteres"),
});

export const listTicketsQuery = z.object({
  status: status.optional(),
  priority: priority.optional(),
  category: category.optional(),
  search: z.string().trim().max(100).optional(),
  // Solo para agentes: "me" = asignados a mí, "unassigned" = sin asignar
  assigned: z.enum(["me", "unassigned"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type ListTicketsQuery = z.infer<typeof listTicketsQuery>;
