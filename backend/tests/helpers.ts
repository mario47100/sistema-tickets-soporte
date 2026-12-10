import { app } from "../src/app";

/**
 * Utilidades para los tests de integración.
 * Las peticiones van directo a app.fetch (sin levantar un servidor ni abrir puertos).
 */

const ORIGIN = process.env.FRONTEND_URL ?? "http://localhost:5173";

export type TestUser = { id: string; cookie: string };

/** Hace una petición al API con JSON y (opcionalmente) la cookie de sesión de un usuario. */
export async function request(method: string, path: string, options: { user?: TestUser; body?: unknown } = {}) {
  const response = await app.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        ...(options.user ? { Cookie: options.user.cookie } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  );
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
}

/** Registra un usuario y devuelve su id y su cookie de sesión. */
export async function createUser(role: "empleado" | "agente", name: string = role): Promise<TestUser> {
  const email = `${name}-${crypto.randomUUID()}@test.com`;
  const res = await request("POST", "/api/auth/sign-up/email", {
    body: { name, email, password: "password123", role },
  });
  if (res.status !== 200) throw new Error(`No se pudo crear el usuario: ${JSON.stringify(res.body)}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return { id: res.body.user.id, cookie };
}

export const validTicket = {
  title: "No funciona la impresora",
  description: "La impresora del segundo piso no imprime",
  category: "hardware",
  priority: "alta",
} as const;

/** Crea un ticket como el empleado indicado y devuelve su id. */
export async function createTicket(user: TestUser, overrides: Record<string, unknown> = {}) {
  const res = await request("POST", "/api/tickets", { user, body: { ...validTicket, ...overrides } });
  if (res.status !== 201) throw new Error(`No se pudo crear el ticket: ${JSON.stringify(res.body)}`);
  return res.body.data.id as number;
}
