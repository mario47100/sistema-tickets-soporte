import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../env";

/**
 * Aplica las migraciones SQL de la carpeta /drizzle en orden.
 * Drizzle guarda cuáles ya se aplicaron en la tabla drizzle.__drizzle_migrations,
 * así que se puede correr varias veces sin duplicar cambios.
 */
const client = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });

try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("✅ Migraciones aplicadas");
} catch (error) {
  console.error("❌ Error aplicando migraciones:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
