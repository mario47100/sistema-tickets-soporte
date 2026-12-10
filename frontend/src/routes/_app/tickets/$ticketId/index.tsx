import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PriorityBadge, StatusBadge } from "../../../../components/badges";
import { Button, Card, ErrorAlert, Loading, Select, Textarea } from "../../../../components/ui";
import { ApiError, errorMessage } from "../../../../lib/api";
import { formatDateTime, timeAgo } from "../../../../lib/format";
import { canAssign, canComment, canEdit, nextStatusAction } from "../../../../lib/ticket-permissions";
import { agentsQuery, ticketApi, ticketDetailQuery, ticketKeys, type TicketDetail } from "../../../../lib/tickets";
import { LABELS, type CurrentUser, type TicketStatus } from "../../../../lib/types";

/**
 * /tickets/:ticketId → detalle del ticket con comentarios, historial y acciones.
 * `params.parse` convierte el id de la URL a número; si no es válido → 404.
 */
export const Route = createFileRoute("/_app/tickets/$ticketId/")({
  params: {
    parse: ({ ticketId }) => {
      const id = Number(ticketId);
      if (!Number.isInteger(id) || id <= 0) throw notFound();
      return { ticketId: id };
    },
    stringify: ({ ticketId }) => ({ ticketId: String(ticketId) }),
  },
  component: TicketDetailPage,
});

function TicketDetailPage() {
  const { ticketId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const ticket = useQuery(ticketDetailQuery(ticketId));

  if (ticket.isPending) return <Loading text="Cargando ticket…" />;
  if (ticket.isError) {
    const isNotFound = ticket.error instanceof ApiError && ticket.error.status === 404;
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorAlert message={isNotFound ? "Este ticket no existe o no tienes acceso a él." : errorMessage(ticket.error)} />
      </div>
    );
  }

  const t = ticket.data;
  return (
    <div className="space-y-4">
      <BackLink />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Ticket #{t.id}</p>
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={t.status} />
            <PriorityBadge priority={t.priority} />
            <span className="text-sm text-slate-500">· {LABELS.category[t.category]}</span>
          </div>
        </div>
        {canEdit(user, t) && (
          <Link
            to="/tickets/$ticketId/edit"
            params={{ ticketId: t.id }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Editar
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Columna principal: descripción y comentarios */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Descripción</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{t.description}</p>
          </Card>
          <CommentsSection ticket={t} user={user} />
        </div>

        {/* Columna lateral: acciones, datos e historial */}
        <div className="space-y-4">
          <ActionsCard ticket={t} user={user} />
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">Detalles</h2>
            <dl className="space-y-2 text-sm">
              <Row label="Creado por" value={t.creator.name} />
              <Row label="Asignado a" value={t.assignee?.name ?? "Sin asignar"} />
              <Row label="Creado" value={formatDateTime(t.createdAt)} />
              <Row label="Actualizado" value={formatDateTime(t.updatedAt)} />
              {t.resolvedAt && <Row label="Resuelto" value={formatDateTime(t.resolvedAt)} />}
            </dl>
          </Card>
          <HistoryCard ticket={t} />
        </div>
      </div>
    </div>
  );
}

const BackLink = () => (
  <Link to="/tickets" className="text-sm font-medium text-indigo-600 hover:underline">
    ← Volver a tickets
  </Link>
);

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-slate-500">{label}</dt>
    <dd className="text-right font-medium">{value}</dd>
  </div>
);

/** Después de cualquier cambio se refrescan el detalle y los listados en caché. */
function useInvalidateTickets() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ticketKeys.all });
}

/* ───────────────────────── Acciones (asignar / cambiar estado) ───────────────────────── */

const STATUS_TOASTS: Record<TicketStatus, string> = {
  abierto: "Ticket abierto",
  en_progreso: "Ticket en progreso",
  resuelto: "¡Ticket resuelto!",
  cerrado: "Ticket cerrado",
};

function ActionsCard({ ticket, user }: { ticket: TicketDetail; user: CurrentUser }) {
  const invalidate = useInvalidateTickets();
  const action = nextStatusAction(user, ticket);
  const showAssign = canAssign(user, ticket);

  const changeStatus = useMutation({
    mutationFn: (to: TicketStatus) => ticketApi.changeStatus(ticket.id, to),
    onSuccess: async (_, to) => {
      toast.success(STATUS_TOASTS[to]);
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (!showAssign && !action) return null;

  return (
    <Card className="space-y-4">
      <h2 className="text-sm font-semibold uppercase text-slate-500">Acciones</h2>
      {showAssign && <AssignForm ticket={ticket} user={user} />}
      {action && "to" in action && (
        <Button
          className="w-full"
          loading={changeStatus.isPending}
          onClick={() => changeStatus.mutate(action.to)}
        >
          {action.label}
        </Button>
      )}
      {action && "hint" in action && <p className="text-sm text-slate-500">{action.hint}</p>}
    </Card>
  );
}

function AssignForm({ ticket, user }: { ticket: TicketDetail; user: CurrentUser }) {
  const invalidate = useInvalidateTickets();
  const agents = useQuery(agentsQuery);
  const [assigneeId, setAssigneeId] = useState(ticket.assignedTo ?? user.id);

  const assign = useMutation({
    mutationFn: (id: string) => ticketApi.assign(ticket.id, id),
    onSuccess: async (_, id) => {
      const name = agents.data?.find((a) => a.id === id)?.name ?? "el agente";
      toast.success(id === user.id ? "Te asignaste el ticket" : `Ticket asignado a ${name}`);
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-700">Asignar a</span>
        <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={agents.isPending}>
          {agents.data?.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name} {agent.id === user.id ? "(yo)" : ""}
            </option>
          ))}
        </Select>
      </label>
      <Button
        variant="secondary"
        className="w-full"
        loading={assign.isPending}
        disabled={assigneeId === ticket.assignedTo}
        onClick={() => assign.mutate(assigneeId)}
      >
        {ticket.assignedTo ? "Reasignar" : "Asignar"}
      </Button>
    </div>
  );
}

/* ───────────────────────── Comentarios ───────────────────────── */

function CommentsSection({ ticket, user }: { ticket: TicketDetail; user: CurrentUser }) {
  const invalidate = useInvalidateTickets();
  const [content, setContent] = useState("");

  const addComment = useMutation({
    mutationFn: () => ticketApi.addComment(ticket.id, content),
    onSuccess: async () => {
      setContent("");
      toast.success("Comentario agregado");
      await invalidate();
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (content.trim()) addComment.mutate();
  };

  return (
    <Card>
      <h2 className="mb-4 text-sm font-semibold uppercase text-slate-500">
        Comentarios ({ticket.comments.length})
      </h2>

      {ticket.comments.length === 0 ? (
        <p className="text-sm text-slate-500">Todavía no hay comentarios.</p>
      ) : (
        <ul className="space-y-4">
          {ticket.comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                {comment.author.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-medium">{comment.author.name}</span>{" "}
                  <span className="text-xs text-slate-500">
                    · {LABELS.role[comment.author.role]} · {timeAgo(comment.createdAt)}
                  </span>
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{comment.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canComment(user, ticket) ? (
        <form onSubmit={onSubmit} className="mt-5 space-y-2 border-t border-slate-100 pt-4">
          <Textarea
            placeholder="Escribe un comentario…"
            value={content}
            maxLength={2000}
            onChange={(e) => setContent(e.target.value)}
          />
          {addComment.isError && <ErrorAlert message={errorMessage(addComment.error)} />}
          <div className="flex justify-end">
            <Button type="submit" loading={addComment.isPending} disabled={!content.trim()}>
              Comentar
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
          {ticket.status === "cerrado"
            ? "El ticket está cerrado: ya no admite comentarios."
            : "Solo el creador del ticket y el agente asignado pueden comentar."}
        </p>
      )}
    </Card>
  );
}

/* ───────────────────────── Historial (bonus) ───────────────────────── */

function HistoryCard({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">Historial de estados</h2>
      <ol className="space-y-3 border-l border-slate-200 pl-4">
        {ticket.statusHistory.map((change) => (
          <li key={change.id} className="text-sm">
            <p>
              {change.fromStatus ? (
                <>
                  {LABELS.status[change.fromStatus]} → <strong>{LABELS.status[change.toStatus]}</strong>
                </>
              ) : (
                <strong>Ticket creado</strong>
              )}
            </p>
            <p className="text-xs text-slate-500">
              {change.changedByUser.name} · {formatDateTime(change.changedAt)}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
