import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../env";
import * as schema from "./schema";

/**
 * Cliente único de base de datos para toda la app.
 * `postgres` maneja un pool de conexiones; Drizzle construye las queries
 * tipadas encima de él. Pasar `schema` habilita db.query.* con relaciones.
 */
// onnotice: silencia los avisos informativos de PostgreSQL (por ejemplo, "truncate cascades")
export const client = postgres(env.DATABASE_URL, { max: 10, onnotice: () => {} });
export const db = drizzle(client, { schema });

export type Database = typeof db;
