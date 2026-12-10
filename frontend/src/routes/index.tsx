import { createFileRoute, redirect } from "@tanstack/react-router";

/** "/" no tiene contenido propio: manda a /tickets (y _app decide si hace falta login). */
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/tickets" });
  },
});
