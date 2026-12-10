import { and, count, desc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { TICKET_PRIORITIES, TICKET_STATUSES, tickets } from "../db/schema";

/**
 * Métricas del dashboard. Todo se calcula en PostgreSQL (GROUP BY, AVG, COUNT)
 * en lugar de traer todos los tickets a memoria: así sigue siendo rápido
 * aunque haya miles de tickets. Las 5 consultas corren en paralelo.
 */

const UNASSIGNED_THRESHOLD_HOURS = 48;

/** Convierte filas [{ key, total }] en un objeto con TODAS las claves (las que no aparecen = 0). */
function toCountMap<K extends string>(keys: readonly K[], rows: { key: K; total: number }[]) {
  const map = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const row of rows) map[row.key] = row.total;
  return map;
}

export async function getDashboardMetrics() {
  const threshold = sql`now() - make_interval(hours => ${UNASSIGNED_THRESHOLD_HOURS})`;

  const [byStatusRows, byPriorityRows, [resolution], unassignedOld, recent] = await Promise.all([
    // 1) Total de tickets por estado
    db
      .select({ key: tickets.status, total: count() })
      .from(tickets)
      .groupBy(tickets.status),

    // 2) Total de tickets por prioridad
    db
      .select({ key: tickets.priority, total: count() })
      .from(tickets)
      .groupBy(tickets.priority),

    // 3) Promedio de resolución (de creado a resuelto), en horas.
    //    EXTRACT(EPOCH ...) da la diferencia en segundos; / 3600 la pasa a horas.
    db
      .select({
        avgHours: sql<string | null>`avg(extract(epoch from (${tickets.resolvedAt} - ${tickets.createdAt})) / 3600)`,
        resolvedCount: count(),
      })
      .from(tickets)
      .where(isNotNull(tickets.resolvedAt)),

    // 4) Tickets abiertos hace más de 48 h y todavía sin agente
    db.query.tickets.findMany({
      where: and(eq(tickets.status, "abierto"), isNull(tickets.assignedTo), lt(tickets.createdAt, threshold)),
      columns: { id: true, title: true, priority: true, category: true, createdAt: true },
      with: { creator: { columns: { id: true, name: true } } },
      orderBy: [tickets.createdAt], // los más antiguos primero: son los más urgentes
    }),

    // 5) Los 5 tickets más recientes
    db.query.tickets.findMany({
      columns: { id: true, title: true, status: true, priority: true, category: true, createdAt: true },
      with: {
        creator: { columns: { id: true, name: true } },
        assignee: { columns: { id: true, name: true } },
      },
      orderBy: [desc(tickets.createdAt), desc(tickets.id)],
      limit: 5,
    }),
  ]);

  const ticketsByStatus = toCountMap(TICKET_STATUSES, byStatusRows);
  const avgHours = resolution?.avgHours == null ? null : Number(resolution.avgHours);

  return {
    totalTickets: Object.values(ticketsByStatus).reduce((sum, n) => sum + n, 0),
    ticketsByStatus,
    ticketsByPriority: toCountMap(TICKET_PRIORITIES, byPriorityRows),
    averageResolution: {
      // null si todavía no hay tickets resueltos (no inventamos un 0)
      hours: avgHours == null ? null : Math.round(avgHours * 10) / 10,
      basedOnTickets: resolution?.resolvedCount ?? 0,
    },
    unassignedOver48h: {
      thresholdHours: UNASSIGNED_THRESHOLD_HOURS,
      count: unassignedOld.length,
      tickets: unassignedOld,
    },
    recentTickets: recent,
  };
}
