import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "../components/ui";
import { authClient, currentUserQuery } from "../lib/auth";
import { LABELS } from "../lib/types";

/**
 * Layout protegido "_app" (el guion bajo significa que NO agrega nada a la URL).
 * Todas las rutas dentro de src/routes/_app/ pasan primero por este beforeLoad:
 * - si no hay sesión → redirige a /login?redirect=<la ruta que quería ver>
 * - si hay sesión → deja el usuario en el contexto para las rutas hijas
 */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery);
    if (!user) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    return { user };
  },
  component: AppLayout,
});

function AppLayout() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isAgent = user.role === "agente";

  const logout = async () => {
    await authClient.signOut();
    queryClient.clear(); // borra todos los datos en caché del usuario anterior
    toast.success("Sesión cerrada");
    await navigate({ to: "/login", search: {} });
  };

  const navLink = "rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100";
  const activeLink = { className: "bg-indigo-50 text-indigo-700 hover:bg-indigo-50" };

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link to="/tickets" className="font-semibold text-indigo-600">
              Soporte TI
            </Link>
            <nav className="flex gap-1">
              <Link to="/tickets" className={navLink} activeProps={activeLink}>
                Tickets
              </Link>
              {/* El dashboard solo aparece para agentes (y además la ruta está protegida) */}
              {isAgent && (
                <Link to="/dashboard" className={navLink} activeProps={activeLink}>
                  Dashboard
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-xs text-slate-500">{LABELS.role[user.role]}</p>
            </div>
            <Button variant="secondary" onClick={logout}>
              Cerrar sesión
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
