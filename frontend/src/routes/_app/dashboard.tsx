import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PriorityBadge, StatusBadge } from "../../components/badges";
import { Button, Card, ErrorAlert, Loading } from "../../components/ui";
import { errorMessage } from "../../lib/api";
import { timeAgo } from "../../lib/format";
import { dashboardQuery, ticketKeys, type DashboardMetrics } from "../../lib/tickets";
import { LABELS, TICKET_PRIORITIES, TICKET_STATUSES } from "../../lib/types";

/**
 * /dashboard: ruta protegida por ROL.
 * Además de tener sesión (lo valida _app), el usuario debe ser agente.
 * Si un empleado escribe /dashboard en la URL, se le redirige a /tickets.
 * (El backend también lo bloquea con 403: la UI nunca es la única barrera.)
 */
export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: ({ context }) => {
    if (context.user.role !== "agente") throw redirect({ to: "/tickets" });
  },
  component: DashboardPage,
});

function DashboardPage() {
  const queryClient = useQueryClient();
  const metrics = useQuery(dashboardQuery);

  if (metrics.isPending) return <Loading text="Calculando métricas…" />;
  if (metrics.isError) return <ErrorAlert message={errorMessage(metrics.error)} />;

  const m = metrics.data;
  const openTickets = m.ticketsByStatus.abierto + m.ticketsByStatus.en_progreso;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-slate-500">Resumen del equipo de soporte · se actualiza cada minuto</p>
        </div>
        <Button
          variant="secondary"
          loading={metrics.isFetching}
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey });
            void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
          }}
        >
          Actualizar
        </Button>
      </div>

      {/* Fila de indicadores principales */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Tickets totales" value={String(m.totalTickets)} />
        <StatTile label="Sin resolver" value={String(openTickets)} hint="Abiertos + en progreso" />
        <StatTile
          label="Tiempo promedio de resolución"
          value={formatHours(m.averageResolution.hours)}
          hint={
            m.averageResolution.basedOnTickets > 0
              ? `Basado en ${m.averageResolution.basedOnTickets} ticket(s) resuelto(s)`
              : "Aún no hay tickets resueltos"
          }
        />
        <StatTile
          label={`Sin asignar > ${m.unassignedOver48h.thresholdHours} h`}
          value={String(m.unassignedOver48h.count)}
          hint={m.unassignedOver48h.count > 0 ? "⚠ Requieren atención" : "Todo al día"}
          alert={m.unassignedOver48h.count > 0}
        />
      </div>

      {/* Distribuciones */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-semibold uppercase text-slate-500">Tickets por estado</h2>
          <BarList
            total={m.totalTickets}
            rows={TICKET_STATUSES.map((s) => ({
              label: LABELS.status[s],
              value: m.ticketsByStatus[s],
              link: { status: s },
            }))}
          />
        </Card>
        <Card>
          <h2 className="mb-4 text-sm font-semibold uppercase text-slate-500">Tickets por prioridad</h2>
          <BarList
            total={m.totalTickets}
            rows={TICKET_PRIORITIES.map((p) => ({
              label: LABELS.priority[p],
              value: m.ticketsByPriority[p],
              link: { priority: p },
            }))}
          />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <UnassignedCard data={m.unassignedOver48h} />
        <RecentCard tickets={m.recentTickets} />
      </div>
    </div>
  );
}

/** Horas → texto legible: "< 1 min", "45 min", "7.5 h", "2.3 días". null → "—". */
function formatHours(hours: number | null) {
  if (hours === null) return "—";
  if (hours < 1 / 60) return "< 1 min";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} días`;
}

function StatTile(props: { label: string; value: string; hint?: string; alert?: boolean }) {
  return (
    <Card>
      <p className="text-sm text-slate-500">{props.label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${props.alert ? "text-red-700" : "text-slate-900"}`}>
        {props.value}
      </p>
      {props.hint && <p className="mt-1 text-xs text-slate-500">{props.hint}</p>}
    </Card>
  );
}

/**
 * Lista de barras horizontales: un solo color (la barra muestra CANTIDAD, no identidad),
 * con el número escrito al lado para que no dependa solo del color ni del largo.
 * Cada fila es un enlace al listado ya filtrado.
 */
function BarList({
  rows,
  total,
}: {
  rows: { label: string; value: number; link: { status?: (typeof TICKET_STATUSES)[number]; priority?: (typeof TICKET_PRIORITIES)[number] } }[];
  total: number;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const pct = total ? Math.round((row.value / total) * 100) : 0;
        return (
          <li key={row.label}>
            <Link
              to="/tickets"
              search={row.link}
              className="group block rounded-md p-1 -m-1 hover:bg-slate-50"
              title={`${row.label}: ${row.value} ticket(s) · ${pct}% del total — clic para ver`}
            >
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-slate-700 group-hover:text-indigo-700">{row.label}</span>
                <span className="tabular-nums text-slate-900">
                  {row.value} <span className="text-xs text-slate-500">({pct}%)</span>
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-indigo-50">
                <div
                  className="h-2 rounded-full bg-indigo-600 transition-[width]"
                  style={{ width: `${(row.value / max) * 100}%` }}
                />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UnassignedCard({ data }: { data: DashboardMetrics["unassignedOver48h"] }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">
        Abiertos hace más de {data.thresholdHours} h sin asignar
      </h2>
      {data.tickets.length === 0 ? (
        <p className="text-sm text-slate-500">✔ No hay tickets olvidados.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.tickets.map((t) => (
            <TicketRow key={t.id} id={t.id} title={t.title} meta={`${t.creator.name} · ${timeAgo(t.createdAt)}`}>
              <PriorityBadge priority={t.priority} />
            </TicketRow>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentCard({ tickets }: { tickets: DashboardMetrics["recentTickets"] }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">Últimos 5 tickets</h2>
      {tickets.length === 0 ? (
        <p className="text-sm text-slate-500">Todavía no hay tickets.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {tickets.map((t) => (
            <TicketRow
              key={t.id}
              id={t.id}
              title={t.title}
              meta={`${t.creator.name} · ${timeAgo(t.createdAt)} · ${t.assignee ? `asignado a ${t.assignee.name}` : "sin asignar"}`}
            >
              <StatusBadge status={t.status} />
            </TicketRow>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TicketRow(props: { id: number; title: string; meta: string; children: ReactNode }) {
  return (
    <li>
      <Link
        to="/tickets/$ticketId"
        params={{ ticketId: props.id }}
        className="flex items-center justify-between gap-3 py-2.5 hover:text-indigo-700"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            <span className="text-slate-400">#{props.id}</span> {props.title}
          </p>
          <p className="truncate text-xs text-slate-500">{props.meta}</p>
        </div>
        {props.children}
      </Link>
    </li>
  );
}
