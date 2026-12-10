import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { routeTree } from "./routeTree.gen";

/**
 * QueryClient (TanStack Query): maneja el "estado del servidor" (datos del API):
 * caché, estados de carga/error y recarga de datos después de una mutación.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false },
  },
});

/** Router (TanStack Router): las rutas salen de los archivos en src/routes. */
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
});

// Registro de tipos: hace que <Link to="..."> y navigate() estén tipados
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
