import { app } from "./app";
import { env } from "./env";

// Punto de entrada: Bun levanta el servidor HTTP con la app de Hono
export default {
  port: env.PORT,
  fetch: app.fetch,
};
