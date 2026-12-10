import { createFileRoute, redirect } from "@tanstack/react-router";
import { Card } from "../../components/ui";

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
  return (
    <Card>
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">Aquí irán las métricas (paso final del frontend).</p>
    </Card>
  );
}
