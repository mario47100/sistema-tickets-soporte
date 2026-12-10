import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { z } from "zod";
import { db } from "../db";
import { account, session, user, USER_ROLES, verification } from "../db/schema";
import { env } from "../env";

/**
 * Configuración central de Better Auth.
 *
 * - Login con email y contraseña (hash con scrypt, lo hace Better Auth).
 * - Sesiones guardadas en la tabla `session` y enviadas al navegador en una
 *   cookie httpOnly (JavaScript del navegador no puede leerla → protege contra XSS).
 * - Campo extra `role` en el usuario: se elige al registrarse y luego no se
 *   puede cambiar desde el cliente.
 */
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.FRONTEND_URL],
  // Sin logs de Better Auth durante los tests (por ejemplo, "User not found" en un login fallido)
  logger: { disabled: process.env.NODE_ENV === "test" },

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true, // al registrarse queda con sesión iniciada
  },

  user: {
    additionalFields: {
      role: {
        type: [...USER_ROLES],
        required: false,
        defaultValue: "empleado",
        input: true, // se puede enviar al registrarse...
        validator: { input: z.enum(USER_ROLES) }, // ...pero solo con un valor válido
      },
    },
  },

  hooks: {
    // ...y NUNCA se puede cambiar después. Sin esto, un empleado podría
    // llamar a /update-user con { role: "agente" } y darse permisos.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/update-user" && ctx.body && "role" in ctx.body) {
        throw new APIError("FORBIDDEN", { message: "No está permitido cambiar el rol" });
      }
    }),
  },
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];
