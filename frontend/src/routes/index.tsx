import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

/**
 * Página temporal (Paso 5.1): verifica que React, Tailwind, el router
 * y el proxy hacia el backend funcionan. Se reemplaza en el siguiente paso.
 */
export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      // /api/me responde 401 sin sesión: eso confirma que el proxy llega al backend
      const res = await fetch("/api/me");
      return res.status;
    },
  });

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold">Sistema de Tickets de Soporte</h1>
        <p className="mt-2 text-sm text-slate-600">
          React + Vite + TanStack Router + Tailwind funcionando.
        </p>
        <p className="mt-6 text-sm">
          Conexión con el backend:{" "}
          {health.isPending && <span className="text-slate-500">verificando…</span>}
          {health.data === 401 && <span className="font-medium text-emerald-600">✔ conectado</span>}
          {(health.isError || (health.data && health.data !== 401)) && (
            <span className="font-medium text-red-600">✖ sin conexión (¿está corriendo el backend?)</span>
          )}
        </p>
      </div>
    </main>
  );
}
