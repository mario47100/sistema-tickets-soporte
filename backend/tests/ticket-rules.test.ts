import { describe, expect, test } from "bun:test";
import {
  canComment,
  canEditTicket,
  canViewTicket,
  checkStatusChange,
  isValidTransition,
} from "../src/lib/ticket-rules";

/**
 * Tests unitarios de las reglas de negocio (funciones puras: no tocan la base de datos).
 */

const employee = { id: "emp-1", role: "empleado" };
const otherEmployee = { id: "emp-2", role: "empleado" };
const agent = { id: "agt-1", role: "agente" };
const otherAgent = { id: "agt-2", role: "agente" };

const ticket = (status: "abierto" | "en_progreso" | "resuelto" | "cerrado", assignedTo: string | null = null) => ({
  status,
  createdBy: employee.id,
  assignedTo,
});

describe("máquina de estados", () => {
  test("solo permite avanzar un paso a la vez", () => {
    expect(isValidTransition("abierto", "en_progreso")).toBe(true);
    expect(isValidTransition("en_progreso", "resuelto")).toBe(true);
    expect(isValidTransition("resuelto", "cerrado")).toBe(true);
  });

  test("no permite saltar estados ni retroceder", () => {
    expect(isValidTransition("abierto", "cerrado")).toBe(false);
    expect(isValidTransition("abierto", "resuelto")).toBe(false);
    expect(isValidTransition("cerrado", "abierto")).toBe(false);
    expect(isValidTransition("resuelto", "en_progreso")).toBe(false);
  });
});

describe("checkStatusChange", () => {
  test("un ticket sin asignar no se puede empezar a trabajar", () => {
    const result = checkStatusChange(agent, ticket("abierto"), "en_progreso");
    expect(result).toMatchObject({ ok: false, reason: "invalid_transition" });
  });

  test("solo el agente asignado avanza el ticket", () => {
    expect(checkStatusChange(agent, ticket("abierto", agent.id), "en_progreso")).toEqual({ ok: true });
    expect(checkStatusChange(otherAgent, ticket("abierto", agent.id), "en_progreso")).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
  });

  test("el creador puede cerrar un ticket resuelto, pero no otro empleado", () => {
    expect(checkStatusChange(employee, ticket("resuelto", agent.id), "cerrado")).toEqual({ ok: true });
    expect(checkStatusChange(otherEmployee, ticket("resuelto", agent.id), "cerrado")).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
  });
});

describe("permisos", () => {
  test("un empleado solo ve sus propios tickets; un agente ve todos", () => {
    expect(canViewTicket(employee, ticket("abierto"))).toBe(true);
    expect(canViewTicket(otherEmployee, ticket("abierto"))).toBe(false);
    expect(canViewTicket(agent, ticket("abierto"))).toBe(true);
  });

  test("el creador edita solo mientras está abierto", () => {
    expect(canEditTicket(employee, ticket("abierto"))).toBe(true);
    expect(canEditTicket(employee, ticket("en_progreso", agent.id))).toBe(false);
    expect(canEditTicket(agent, ticket("cerrado", agent.id))).toBe(false);
  });

  test("comentan el creador y el agente asignado, y nadie si está cerrado", () => {
    expect(canComment(employee, ticket("en_progreso", agent.id))).toBe(true);
    expect(canComment(agent, ticket("en_progreso", agent.id))).toBe(true);
    expect(canComment(otherAgent, ticket("en_progreso", agent.id))).toBe(false);
    expect(canComment(employee, ticket("cerrado", agent.id))).toBe(false);
  });
});
