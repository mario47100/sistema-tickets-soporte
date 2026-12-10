import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Toaster } from "sonner";

/** Contexto disponible en todas las rutas (por ejemplo, en beforeLoad). */
export type RouterContext = { queryClient: QueryClient };

/** Ruta raíz: envuelve toda la app. <Outlet /> muestra la ruta hija activa. */
export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <Outlet />
      {/* Notificaciones tipo "toast" (bonus) disponibles en toda la app */}
      <Toaster richColors position="bottom-right" />
    </>
  ),
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-bold text-slate-300">404</p>
        <p className="mt-2 text-slate-600">Esta página no existe.</p>
      </div>
    </div>
  ),
});
