import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { http } from "./api";
import type { PublicUser, TicketCategory, TicketPriority, TicketStatus } from "./types";

/** Tipos de las respuestas del API de tickets. */
export type Ticket = {
  id: number;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

export type TicketListItem = Ticket & { creator: PublicUser; assignee: PublicUser | null };

export type Pagination = { page: number; pageSize: number; total: number; totalPages: number };

export type TicketFilters = {
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  search?: string;
  assigned?: "me" | "unassigned";
  page?: number;
};

/** Convierte los filtros en query string, omitiendo los vacíos: ?status=abierto&page=2 */
function toQueryString(filters: TicketFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Claves de caché de TanStack Query. Tenerlas en un solo lugar permite
 * invalidar todo lo relacionado a tickets después de una mutación.
 */
export const ticketKeys = {
  all: ["tickets"] as const,
  list: (filters: TicketFilters) => ["tickets", "list", filters] as const,
  detail: (id: number) => ["tickets", "detail", id] as const,
};

export const ticketListQuery = (filters: TicketFilters) =>
  queryOptions({
    queryKey: ticketKeys.list(filters),
    queryFn: () =>
      http.get<{ data: TicketListItem[]; pagination: Pagination }>(`/api/tickets${toQueryString(filters)}`),
    // Mientras carga la página siguiente, se sigue mostrando la anterior (sin parpadeo)
    placeholderData: keepPreviousData,
  });

/* ───────────────────────── Detalle ───────────────────────── */

/**
 * Convierte el :ticketId de la URL a número (o lanza "no encontrado").
 * Lo usan las rutas /tickets/:ticketId y /tickets/:ticketId/edit.
 */
export const ticketIdParams = {
  parse: ({ ticketId }: { ticketId: string }) => {
    const id = Number(ticketId);
    if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) throw notFound();
    return { ticketId: id };
  },
  stringify: ({ ticketId }: { ticketId: number }) => ({ ticketId: String(ticketId) }),
};

export type TicketComment = { id: number; content: string; createdAt: string; author: PublicUser };

export type StatusChange = {
  id: number;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  changedAt: string;
  changedByUser: PublicUser;
};

export type TicketDetail = TicketListItem & { comments: TicketComment[]; statusHistory: StatusChange[] };

export const ticketDetailQuery = (id: number) =>
  queryOptions({
    queryKey: ticketKeys.detail(id),
    queryFn: async () => (await http.get<{ data: TicketDetail }>(`/api/tickets/${id}`)).data,
  });

export const agentsQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: async () => (await http.get<{ data: PublicUser[] }>("/api/users/agents")).data,
  staleTime: 5 * 60_000,
});

/* ───────────────────────── Mutaciones ───────────────────────── */

export type TicketInput = {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
};

export const ticketApi = {
  create: (input: TicketInput) => http.post<{ data: Ticket }>("/api/tickets", input),
  update: (id: number, input: Partial<TicketInput>) => http.patch<{ data: Ticket }>(`/api/tickets/${id}`, input),
  assign: (id: number, assigneeId: string) =>
    http.patch<{ data: Ticket }>(`/api/tickets/${id}/assignee`, { assigneeId }),
  changeStatus: (id: number, status: TicketStatus) =>
    http.patch<{ data: Ticket }>(`/api/tickets/${id}/status`, { status }),
  addComment: (id: number, content: string) =>
    http.post<{ data: TicketComment }>(`/api/tickets/${id}/comments`, { content }),
};

/* ───────────────────────── Dashboard ───────────────────────── */

type TicketSummary = Pick<Ticket, "id" | "title" | "priority" | "category" | "createdAt"> & {
  creator: Pick<PublicUser, "id" | "name">;
};

export type DashboardMetrics = {
  totalTickets: number;
  ticketsByStatus: Record<TicketStatus, number>;
  ticketsByPriority: Record<TicketPriority, number>;
  averageResolution: { hours: number | null; basedOnTickets: number };
  unassignedOver48h: { thresholdHours: number; count: number; tickets: TicketSummary[] };
  recentTickets: (TicketSummary & { status: TicketStatus; assignee: Pick<PublicUser, "id" | "name"> | null })[];
};

export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: async () => (await http.get<{ data: DashboardMetrics }>("/api/dashboard")).data,
  refetchInterval: 60_000, // se actualiza solo cada minuto
});
