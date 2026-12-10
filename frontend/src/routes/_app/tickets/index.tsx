import { createFileRoute } from "@tanstack/react-router";
import { Card } from "../../../components/ui";

/** /tickets (temporal, Paso 5.2): se reemplaza por el listado real en el Paso 5.3. */
export const Route = createFileRoute("/_app/tickets/")({
  component: TicketsPage,
});

function TicketsPage() {
  const { user } = Route.useRouteContext();
  return (
    <Card>
      <h1 className="text-xl font-semibold">Hola, {user.name} 👋</h1>
      <p className="mt-1 text-sm text-slate-600">Aquí irá el listado de tickets (siguiente paso).</p>
    </Card>
  );
}
