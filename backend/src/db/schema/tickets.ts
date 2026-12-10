import { relations, sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { ticketCategoryEnum, ticketPriorityEnum, ticketStatusEnum } from "./enums";

/**
 * tickets: la entidad central del sistema.
 *
 * - id entero autoincremental: es legible para las personas ("Ticket #42").
 * - created_by / assigned_to apuntan a user.id. assigned_to es nullable
 *   porque un ticket nuevo todavía no tiene agente.
 * - resolved_at lo llena el backend automáticamente al pasar a "resuelto";
 *   el CHECK garantiza a nivel de base de datos que sea coherente con el estado.
 */
export const tickets = pgTable(
  "tickets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description").notNull(),
    category: ticketCategoryEnum("category").notNull(),
    priority: ticketPriorityEnum("priority").notNull(),
    status: ticketStatusEnum("status").notNull().default("abierto"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [
    // Índices para los filtros y consultas más frecuentes
    index("tickets_created_by_idx").on(t.createdBy),
    index("tickets_assigned_to_idx").on(t.assignedTo),
    index("tickets_status_idx").on(t.status),
    index("tickets_created_at_idx").on(t.createdAt),
    // Integridad: solo los tickets resueltos o cerrados tienen fecha de resolución
    check(
      "tickets_resolved_at_consistency",
      sql`(${t.status} IN ('resuelto', 'cerrado')) = (${t.resolvedAt} IS NOT NULL)`,
    ),
  ],
);

/** comments: comentarios de un ticket, ordenados por fecha. */
export const comments = pgTable(
  "comments",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("comments_ticket_id_idx").on(t.ticketId)],
);

/**
 * ticket_status_history (bonus): registro de cada cambio de estado.
 * Quién lo cambió, cuándo y de qué estado a qué estado.
 * from_status es null en el registro inicial (creación del ticket).
 */
export const ticketStatusHistory = pgTable(
  "ticket_status_history",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    changedBy: text("changed_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    fromStatus: ticketStatusEnum("from_status"),
    toStatus: ticketStatusEnum("to_status").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ticket_status_history_ticket_id_idx").on(t.ticketId)],
);

/*
 * Relaciones de Drizzle: no crean nada en la base de datos (eso lo hacen las FK),
 * solo le enseñan a Drizzle cómo unir tablas para poder hacer consultas como
 * db.query.tickets.findFirst({ with: { comments: true, creator: true } }).
 */
export const userRelations = relations(user, ({ many }) => ({
  createdTickets: many(tickets, { relationName: "creator" }),
  assignedTickets: many(tickets, { relationName: "assignee" }),
  comments: many(comments),
}));

export const ticketRelations = relations(tickets, ({ one, many }) => ({
  creator: one(user, {
    fields: [tickets.createdBy],
    references: [user.id],
    relationName: "creator",
  }),
  assignee: one(user, {
    fields: [tickets.assignedTo],
    references: [user.id],
    relationName: "assignee",
  }),
  comments: many(comments),
  statusHistory: many(ticketStatusHistory),
}));

export const commentRelations = relations(comments, ({ one }) => ({
  ticket: one(tickets, { fields: [comments.ticketId], references: [tickets.id] }),
  author: one(user, { fields: [comments.userId], references: [user.id] }),
}));

export const ticketStatusHistoryRelations = relations(ticketStatusHistory, ({ one }) => ({
  ticket: one(tickets, { fields: [ticketStatusHistory.ticketId], references: [tickets.id] }),
  changedByUser: one(user, { fields: [ticketStatusHistory.changedBy], references: [user.id] }),
}));
