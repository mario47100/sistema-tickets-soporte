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
  // Si una ruta falla al cargar (por ejemplo, el backend está apagado), se muestra esto
  errorComponent: ({ error, reset }) => (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div className="max-w-md space-y-3">
        <p className="text-lg font-semibold">No se pudo cargar la página</p>
        <p className="text-sm text-slate-600">{error instanceof Error ? error.message : "Error inesperado"}</p>
        <button
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          onClick={() => {
            reset();
            window.location.reload();
          }}
        >
          Reintentar
        </button>
      </div>
    </div>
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
