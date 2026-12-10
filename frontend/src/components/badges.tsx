import { LABELS, type TicketPriority, type TicketStatus } from "../lib/types";

/** Etiquetas de color para estado y prioridad, usadas en listado, detalle y dashboard. */

const badgeBase = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

const statusStyles: Record<TicketStatus, string> = {
  abierto: "bg-sky-100 text-sky-800",
  en_progreso: "bg-amber-100 text-amber-800",
  resuelto: "bg-emerald-100 text-emerald-800",
  cerrado: "bg-slate-200 text-slate-700",
};

const priorityStyles: Record<TicketPriority, string> = {
  critica: "bg-red-100 text-red-800",
  alta: "bg-orange-100 text-orange-800",
  media: "bg-yellow-100 text-yellow-800",
  baja: "bg-slate-100 text-slate-700",
};

export const StatusBadge = ({ status }: { status: TicketStatus }) => (
  <span className={`${badgeBase} ${statusStyles[status]}`}>{LABELS.status[status]}</span>
);

export const PriorityBadge = ({ priority }: { priority: TicketPriority }) => (
  <span className={`${badgeBase} ${priorityStyles[priority]}`}>{LABELS.priority[priority]}</span>
);
