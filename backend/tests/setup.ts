import { beforeEach } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/**
 * Se ejecuta UNA vez antes de todos los tests (preload en bunfig.toml):
 * 1) Verifica que estamos apuntando a una base de datos de pruebas (protección).
 * 2) Crea la base de datos si no existe.
 * 3) Aplica las migraciones.
 * Y antes de CADA test, vacía las tablas para que cada test empiece limpio.
 */

const url = new URL(process.env.DATABASE_URL ?? "");
const dbName = url.pathname.slice(1);

// Protección: los tests BORRAN datos; jamás deben correr contra la base de desarrollo
if (!dbName.endsWith("_test")) {
  throw new Error(`Los tests deben usar una base de datos *_test (actual: "${dbName}")`);
}

// Conexión a la base "postgres" del mismo servidor para crear la de pruebas si falta
const adminUrl = new URL(url);
adminUrl.pathname = "/postgres";
const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
const exists = await admin`SELECT 1 FROM pg_database WHERE datname = ${dbName}`;
if (exists.length === 0) await admin.unsafe(`CREATE DATABASE "${dbName}"`);
await admin.end();

const migrationClient = postgres(url.toString(), { max: 1, onnotice: () => {} });
await migrate(drizzle(migrationClient), { migrationsFolder: "./drizzle" });
await migrationClient.end();

// Cliente de la app (src/db) — se importa después de preparar la base
const { db } = await import("../src/db");
const { sql } = await import("drizzle-orm");

beforeEach(async () => {
  await db.execute(sql`TRUNCATE "user", tickets, comments, ticket_status_history RESTART IDENTITY CASCADE`);
});
