import { describe, expect, test } from "bun:test";
import { createUser, request } from "./helpers";

/**
 * Autenticación: los errores de Better Auth deben llegar con el mismo formato
 * que el resto del API ({ error: { code, message } }) y en español.
 */

describe("errores de autenticación", () => {
  test("login con contraseña incorrecta: 401 con formato común", async () => {
    const res = await request("POST", "/api/auth/sign-in/email", {
      body: { email: "nadie@test.com", password: "incorrecta123" },
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Email o contraseña incorrectos" },
    });
  });

  test("registro con un email que ya existe: 422 con formato común", async () => {
    const body = { name: "Ana", email: "repetido@test.com", password: "password123" };
    await request("POST", "/api/auth/sign-up/email", { body });
    const res = await request("POST", "/api/auth/sign-up/email", { body });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe("Ya existe una cuenta con ese email");
  });

  test("rechaza nombre vacío y contraseña de solo espacios en el registro (400)", async () => {
    const emptyName = await request("POST", "/api/auth/sign-up/email", {
      body: { name: "   ", email: "vacio@test.com", password: "password123" },
    });
    expect(emptyName.status).toBe(400);
    expect(emptyName.body.error.code).toBe("INVALID_NAME");

    const blankPassword = await request("POST", "/api/auth/sign-up/email", {
      body: { name: "Ana", email: "blanco@test.com", password: "          " },
    });
    expect(blankPassword.status).toBe(400);
    expect(blankPassword.body.error.code).toBe("INVALID_PASSWORD");
  });

  test("un usuario no puede cambiarse el rol después de registrarse (403)", async () => {
    const employee = await createUser("empleado");
    const res = await request("POST", "/api/auth/update-user", { user: employee, body: { role: "agente" } });

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe("No está permitido cambiar el rol");

    const me = await request("GET", "/api/me", { user: employee });
    expect(me.body.data.role).toBe("empleado");
  });
});
