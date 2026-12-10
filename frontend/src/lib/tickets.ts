import { keepPreviousData, queryOptions } from "@tanstack/react-query";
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
};

export const ticketListQuery = (filters: TicketFilters) =>
  queryOptions({
    queryKey: ticketKeys.list(filters),
    queryFn: () =>
      http.get<{ data: TicketListItem[]; pagination: Pagination }>(`/api/tickets${toQueryString(filters)}`),
    // Mientras carga la página siguiente, se sigue mostrando la anterior (sin parpadeo)
    placeholderData: keepPreviousData,
  });
