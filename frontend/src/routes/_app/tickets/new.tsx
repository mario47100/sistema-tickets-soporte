import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { TicketForm } from "../../../components/ticket-form";
import { Card } from "../../../components/ui";
import { ticketApi, ticketKeys, type TicketInput } from "../../../lib/tickets";

/** /tickets/new → crear ticket. Solo empleados (igual que en el backend). */
export const Route = createFileRoute("/_app/tickets/new")({
  beforeLoad: ({ context }) => {
    if (context.user.role !== "empleado") throw redirect({ to: "/tickets" });
  },
  component: NewTicketPage,
});

function NewTicketPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (input: TicketInput) => ticketApi.create(input),
    onSuccess: async ({ data }) => {
      await queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      toast.success(`Ticket #${data.id} creado`);
      await navigate({ to: "/tickets/$ticketId", params: { ticketId: data.id } });
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Nuevo ticket</h1>
        <p className="text-sm text-slate-500">Describe tu problema y un agente de soporte lo atenderá.</p>
      </div>
      <Card>
        <TicketForm
          submitLabel="Crear ticket"
          isSubmitting={create.isPending}
          submitError={create.error}
          onSubmit={(values) => create.mutate(values)}
          onCancel={() => navigate({ to: "/tickets" })}
        />
      </Card>
    </div>
  );
}
