import { describe, expect, test } from "bun:test";
import { createTicket, createUser, request, validTicket } from "./helpers";

/**
 * Tests de integración de los endpoints críticos:
 * pasan por todas las capas (middleware → validación → servicio → PostgreSQL).
 */

describe("POST /api/tickets (crear ticket)", () => {
  test("un empleado crea un ticket: 201, estado 'abierto' e historial inicial", async () => {
    const employee = await createUser("empleado");
    const res = await request("POST", "/api/tickets", { user: employee, body: validTicket });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: "abierto", assignedTo: null, resolvedAt: null });

    const detail = await request("GET", `/api/tickets/${res.body.data.id}`, { user: employee });
    expect(detail.body.data.statusHistory).toHaveLength(1);
    expect(detail.body.data.statusHistory[0]).toMatchObject({ fromStatus: null, toStatus: "abierto" });
  });

  test("rechaza datos inválidos con 400 y detalle por campo", async () => {
    const employee = await createUser("empleado");
    const res = await request("POST", "/api/tickets", {
      user: employee,
      body: { title: "abc", description: "", category: "impresora", priority: "urgente" },
    });

    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["title", "description", "category", "priority"]));
  });

  test("sin sesión responde 401 y un agente no puede crear (403)", async () => {
    const agent = await createUser("agente");
    expect((await request("POST", "/api/tickets", { body: validTicket })).status).toBe(401);
    expect((await request("POST", "/api/tickets", { user: agent, body: validTicket })).status).toBe(403);
  });
});

describe("PATCH /api/tickets/:id/assignee (asignar agente)", () => {
  test("un agente se asigna el ticket", async () => {
    const employee = await createUser("empleado");
    const agent = await createUser("agente");
    const id = await createTicket(employee);

    const res = await request("PATCH", `/api/tickets/${id}/assignee`, { user: agent, body: { assigneeId: agent.id } });
    expect(res.status).toBe(200);
    expect(res.body.data.assignedTo).toBe(agent.id);
  });

  test("un empleado no puede asignar (403) y no se puede asignar a un empleado (400)", async () => {
    const employee = await createUser("empleado");
    const agent = await createUser("agente");
    const id = await createTicket(employee);

    const byEmployee = await request("PATCH", `/api/tickets/${id}/assignee`, {
      user: employee,
      body: { assigneeId: agent.id },
    });
    expect(byEmployee.status).toBe(403);

    const toEmployee = await request("PATCH", `/api/tickets/${id}/assignee`, {
      user: agent,
      body: { assigneeId: employee.id },
    });
    expect(toEmployee.status).toBe(400);
  });
});

describe("PATCH /api/tickets/:id/status (cambiar estado)", () => {
  test("recorre el flujo completo y llena resolved_at automáticamente", async () => {
    const employee = await createUser("empleado");
    const agent = await createUser("agente");
    const id = await createTicket(employee);
    await request("PATCH", `/api/tickets/${id}/assignee`, { user: agent, body: { assigneeId: agent.id } });

    const inProgress = await request("PATCH", `/api/tickets/${id}/status`, { user: agent, body: { status: "en_progreso" } });
    expect(inProgress.status).toBe(200);
    expect(inProgress.body.data.resolvedAt).toBeNull();

    const resolved = await request("PATCH", `/api/tickets/${id}/status`, { user: agent, body: { status: "resuelto" } });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.resolvedAt).not.toBeNull();

    // El creador confirma y cierra
    const closed = await request("PATCH", `/api/tickets/${id}/status`, { user: employee, body: { status: "cerrado" } });
    expect(closed.status).toBe(200);

    const detail = await request("GET", `/api/tickets/${id}`, { user: employee });
    const history = detail.body.data.statusHistory.map((h: { toStatus: string }) => h.toStatus);
    expect(history).toEqual(["abierto", "en_progreso", "resuelto", "cerrado"]);
  });

  test("no permite saltar de 'abierto' a 'cerrado' (409)", async () => {
    const employee = await createUser("empleado");
    const agent = await createUser("agente");
    const id = await createTicket(employee);
    await request("PATCH", `/api/tickets/${id}/assignee`, { user: agent, body: { assigneeId: agent.id } });

    const res = await request("PATCH", `/api/tickets/${id}/status`, { user: agent, body: { status: "cerrado" } });
    expect(res.status).toBe(409);
  });

  test("un agente que no está asignado no puede cambiar el estado (403)", async () => {
    const employee = await createUser("empleado");
    const assigned = await createUser("agente", "asignado");
    const other = await createUser("agente", "otro");
    const id = await createTicket(employee);
    await request("PATCH", `/api/tickets/${id}/assignee`, { user: assigned, body: { assigneeId: assigned.id } });

    const res = await request("PATCH", `/api/tickets/${id}/status`, { user: other, body: { status: "en_progreso" } });
    expect(res.status).toBe(403);
  });
});

describe("parámetros inválidos", () => {
  test("un id que no es un entero válido responde 400 (nunca 500)", async () => {
    const agent = await createUser("agente");
    for (const id of ["abc", "1.5", "-3", "99999999999"]) {
      expect((await request("GET", `/api/tickets/${id}`, { user: agent })).status).toBe(400);
    }
  });
});

describe("visibilidad", () => {
  test("un empleado no ve tickets de otro (404) ni los recibe en su listado", async () => {
    const owner = await createUser("empleado", "dueno");
    const intruder = await createUser("empleado", "intruso");
    const id = await createTicket(owner);

    expect((await request("GET", `/api/tickets/${id}`, { user: intruder })).status).toBe(404);
    const list = await request("GET", "/api/tickets", { user: intruder });
    expect(list.body.pagination.total).toBe(0);
  });
});
