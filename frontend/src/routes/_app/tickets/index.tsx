import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { PriorityBadge, StatusBadge } from "../../../components/badges";
import { Button, Card, ErrorAlert, Input, Loading, Select } from "../../../components/ui";
import { errorMessage } from "../../../lib/api";
import { timeAgo } from "../../../lib/format";
import { ticketListQuery, type TicketFilters } from "../../../lib/tickets";
import {
  LABELS,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from "../../../lib/types";

/** Devuelve el valor solo si está en la lista permitida (protege contra URLs manipuladas). */
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.includes(value as T) ? (value as T) : undefined;

/**
 * /tickets: listado con filtros, búsqueda y paginación.
 * Los filtros viven en la URL (search params): se pueden compartir,
 * sobreviven a un F5 y el botón "atrás" del navegador funciona.
 */
export const Route = createFileRoute("/_app/tickets/")({
  validateSearch: (search: Record<string, unknown>): TicketFilters => ({
    status: oneOf<TicketStatus>(TICKET_STATUSES, search.status),
    priority: oneOf<TicketPriority>(TICKET_PRIORITIES, search.priority),
    category: oneOf<TicketCategory>(TICKET_CATEGORIES, search.category),
    assigned: oneOf(["me", "unassigned"] as const, search.assigned),
    search: typeof search.search === "string" && search.search.trim() ? search.search.trim() : undefined,
    page: Number(search.page) > 1 ? Math.floor(Number(search.page)) : undefined,
  }),
  component: TicketsPage,
});

function TicketsPage() {
  const { user } = Route.useRouteContext();
  const filters = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const isAgent = user.role === "agente";

  const tickets = useQuery(ticketListQuery(filters));

  // Cambiar un filtro reinicia a la página 1
  const setFilter = (patch: Partial<TicketFilters>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }) });
  const goToPage = (page: number) => navigate({ search: (prev) => ({ ...prev, page }) });
  const hasFilters = Object.values({ ...filters, page: undefined }).some(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{isAgent ? "Todos los tickets" : "Mis tickets"}</h1>
          <p className="text-sm text-slate-500">
            {isAgent ? "Tickets de todos los empleados" : "Solicitudes de soporte que has creado"}
          </p>
        </div>
        {!isAgent && (
          <Link
            to="/tickets/new"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            + Nuevo ticket
          </Link>
        )}
      </div>

      <Card className="space-y-3">
        <SearchBox initial={filters.search ?? ""} onSearch={(search) => setFilter({ search: search || undefined })} />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            label="Estado"
            value={filters.status}
            options={TICKET_STATUSES.map((s) => [s, LABELS.status[s]])}
            onChange={(status) => setFilter({ status: status as TicketStatus | undefined })}
          />
          <FilterSelect
            label="Prioridad"
            value={filters.priority}
            options={TICKET_PRIORITIES.map((p) => [p, LABELS.priority[p]])}
            onChange={(priority) => setFilter({ priority: priority as TicketPriority | undefined })}
          />
          <FilterSelect
            label="Categoría"
            value={filters.category}
            options={TICKET_CATEGORIES.map((c) => [c, LABELS.category[c]])}
            onChange={(category) => setFilter({ category: category as TicketCategory | undefined })}
          />
          {isAgent && (
            <FilterSelect
              label="Asignación"
              value={filters.assigned}
              options={[
                ["me", "Asignados a mí"],
                ["unassigned", "Sin asignar"],
              ]}
              onChange={(assigned) => setFilter({ assigned: assigned as TicketFilters["assigned"] })}
            />
          )}
        </div>

        {hasFilters && (
          <button
            className="text-sm font-medium text-indigo-600 hover:underline"
            onClick={() => navigate({ search: {} })}
          >
            Limpiar filtros
          </button>
        )}
      </Card>

      {tickets.isPending && <Loading text="Cargando tickets…" />}
      {tickets.isError && <ErrorAlert message={errorMessage(tickets.error)} />}

      {tickets.data && (
        <Card padded={false} className={`overflow-hidden ${tickets.isPlaceholderData ? "opacity-60" : ""}`}>
          {tickets.data.data.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              {hasFilters ? "Ningún ticket coincide con los filtros." : "Todavía no hay tickets."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Título</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Prioridad</th>
                    <th className="px-4 py-3">Estado</th>
                    {isAgent && <th className="px-4 py-3">Creado por</th>}
                    <th className="px-4 py-3">Asignado a</th>
                    <th className="px-4 py-3">Creado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.data.data.map((ticket) => (
                    <tr
                      key={ticket.id}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => navigate({ to: "/tickets/$ticketId", params: { ticketId: ticket.id } })}
                    >
                      <td className="px-4 py-3 text-slate-500">{ticket.id}</td>
                      <td className="max-w-xs truncate px-4 py-3 font-medium">
                        <Link
                          to="/tickets/$ticketId"
                          params={{ ticketId: ticket.id }}
                          className="hover:text-indigo-600"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {ticket.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{LABELS.category[ticket.category]}</td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={ticket.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ticket.status} />
                      </td>
                      {isAgent && <td className="px-4 py-3">{ticket.creator.name}</td>}
                      <td className="px-4 py-3 text-slate-600">{ticket.assignee?.name ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">{timeAgo(ticket.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar
            page={tickets.data.pagination.page}
            totalPages={tickets.data.pagination.totalPages}
            total={tickets.data.pagination.total}
            onPage={goToPage}
          />
        </Card>
      )}
    </div>
  );
}

/** Buscador: aplica la búsqueda al presionar Enter o el botón (no en cada tecla). */
function SearchBox({ initial, onSearch }: { initial: string; onSearch: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  useEffect(() => setValue(initial), [initial]); // se sincroniza si se limpian los filtros

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(value.trim());
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        placeholder="Buscar en título o descripción…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={100}
      />
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
    </form>
  );
}

function FilterSelect(props: {
  label: string;
  value?: string;
  options: [string, string][];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-500">{props.label}</span>
      <Select value={props.value ?? ""} onChange={(e) => props.onChange(e.target.value || undefined)}>
        <option value="">Todos</option>
        {props.options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
    </label>
  );
}

function PaginationBar(props: { page: number; totalPages: number; total: number; onPage: (page: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
      <span className="text-slate-500">
        {props.total} {props.total === 1 ? "ticket" : "tickets"} · Página {props.page} de {props.totalPages}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
          Anterior
        </Button>
        <Button
          variant="secondary"
          disabled={props.page >= props.totalPages}
          onClick={() => props.onPage(props.page + 1)}
        >
          Siguiente
        </Button>
      </div>
    </div>
  );
}
