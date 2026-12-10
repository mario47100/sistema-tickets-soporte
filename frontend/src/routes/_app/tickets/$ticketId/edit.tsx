import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { TicketForm } from "../../../../components/ticket-form";
import { Card, ErrorAlert, Loading } from "../../../../components/ui";
import { errorMessage } from "../../../../lib/api";
import { canEdit } from "../../../../lib/ticket-permissions";
import { ticketApi, ticketDetailQuery, ticketKeys, type TicketInput } from "../../../../lib/tickets";

/** /tickets/:ticketId/edit → editar título, descripción, categoría y prioridad. */
export const Route = createFileRoute("/_app/tickets/$ticketId/edit")({
  params: {
    parse: ({ ticketId }) => {
      const id = Number(ticketId);
      if (!Number.isInteger(id) || id <= 0) throw notFound();
      return { ticketId: id };
    },
    stringify: ({ ticketId }) => ({ ticketId: String(ticketId) }),
  },
  component: EditTicketPage,
});

function EditTicketPage() {
  const { ticketId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ticket = useQuery(ticketDetailQuery(ticketId));

  const update = useMutation({
    mutationFn: (input: TicketInput) => ticketApi.update(ticketId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      toast.success("Cambios guardados");
      await navigate({ to: "/tickets/$ticketId", params: { ticketId } });
    },
  });

  const backToDetail = () => navigate({ to: "/tickets/$ticketId", params: { ticketId } });

  if (ticket.isPending) return <Loading text="Cargando ticket…" />;
  if (ticket.isError) return <ErrorAlert message={errorMessage(ticket.error)} />;

  const t = ticket.data;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/tickets/$ticketId" params={{ ticketId }} className="text-sm font-medium text-indigo-600 hover:underline">
        ← Volver al ticket
      </Link>
      <h1 className="text-2xl font-semibold">Editar ticket #{t.id}</h1>
      <Card>
        {canEdit(user, t) ? (
          <TicketForm
            initialValues={{ title: t.title, description: t.description, category: t.category, priority: t.priority }}
            submitLabel="Guardar cambios"
            isSubmitting={update.isPending}
            submitError={update.error}
            onSubmit={(values) => update.mutate(values)}
            onCancel={backToDetail}
          />
        ) : (
          <p className="text-sm text-slate-600">
            {user.role === "agente"
              ? "Un ticket cerrado ya no se puede editar."
              : "Solo puedes editar tus tickets mientras estén abiertos (antes de que un agente empiece a trabajarlos)."}
          </p>
        )}
      </Card>
    </div>
  );
}
