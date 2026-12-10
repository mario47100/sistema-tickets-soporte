import { sql } from "drizzle-orm";
import { auth } from "../lib/auth";
import { STATUS_TRANSITIONS } from "../lib/ticket-rules";
import { client, db } from "./index";
import { comments, tickets, ticketStatusHistory, type TicketCategory, type TicketPriority, type TicketStatus } from "./schema";

/**
 * Seed: llena la base de datos con datos de prueba realistas para revisar el sistema.
 *
 *   bun run db:seed
 *
 * ⚠ BORRA todos los datos existentes antes de insertar (solo para desarrollo).
 * Los usuarios se crean con Better Auth (contraseñas hasheadas de verdad).
 * Los tickets se insertan directamente para poder simular fechas pasadas.
 */

const PASSWORD = "Demo1234!";
const HOUR = 60 * 60 * 1000;

const USERS = [
  { name: "Ana López", email: "ana@demo.com", role: "empleado" },
  { name: "Pedro Ramírez", email: "pedro@demo.com", role: "empleado" },
  { name: "María Castillo", email: "maria@demo.com", role: "empleado" },
  { name: "Luis Morales", email: "luis@demo.com", role: "agente" },
  { name: "Sofía Herrera", email: "sofia@demo.com", role: "agente" },
] as const;

type Email = (typeof USERS)[number]["email"];

type SeedTicket = {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  createdBy: Email;
  status: TicketStatus;
  assignedTo?: Email;
  hoursAgo: number; // cuándo se creó
  hoursToResolve?: number; // para resueltos/cerrados: cuánto tardó
  comments?: [Email, string][];
};

const TICKETS: SeedTicket[] = [
  { title: "Gmail no sincroniza correos", description: "Desde ayer Gmail no muestra los correos nuevos en la bandeja de entrada.", category: "software", priority: "alta", createdBy: "ana@demo.com", status: "abierto", hoursAgo: 2 },
  { title: "Sin acceso al ERP", description: "Al iniciar sesión en el ERP aparece 'usuario bloqueado'. Necesito facturar hoy.", category: "accesos", priority: "critica", createdBy: "pedro@demo.com", status: "en_progreso", assignedTo: "luis@demo.com", hoursAgo: 5, comments: [["luis@demo.com", "Revisando tu usuario en el directorio activo."], ["pedro@demo.com", "Gracias, es urgente."]] },
  { title: "Impresora del 2do piso no imprime", description: "La impresora HP del segundo piso muestra el error 50.4.", category: "hardware", priority: "alta", createdBy: "maria@demo.com", status: "resuelto", assignedTo: "sofia@demo.com", hoursAgo: 30, hoursToResolve: 4, comments: [["sofia@demo.com", "Se reemplazó el fusor. Ya imprime."]] },
  { title: "Internet lento en sala de reuniones", description: "El wifi de la sala B se desconecta durante las videollamadas.", category: "red", priority: "media", createdBy: "ana@demo.com", status: "cerrado", assignedTo: "luis@demo.com", hoursAgo: 120, hoursToResolve: 26, comments: [["luis@demo.com", "Se movió el access point y se cambió el canal."], ["ana@demo.com", "Funciona perfecto, gracias."]] },
  { title: "Monitor parpadea", description: "El monitor de mi escritorio parpadea cada pocos minutos.", category: "hardware", priority: "baja", createdBy: "pedro@demo.com", status: "abierto", hoursAgo: 72 },
  { title: "Solicitud de licencia de Google Workspace", description: "Ingresa un nuevo colaborador el lunes y necesita cuenta de correo.", category: "accesos", priority: "media", createdBy: "maria@demo.com", status: "abierto", hoursAgo: 60 },
  { title: "VPN no conecta desde casa", description: "La VPN se queda en 'conectando' y luego muestra error de tiempo de espera.", category: "red", priority: "alta", createdBy: "pedro@demo.com", status: "resuelto", assignedTo: "luis@demo.com", hoursAgo: 50, hoursToResolve: 8 },
  { title: "Teclado con teclas pegadas", description: "Varias teclas del teclado no responden bien.", category: "hardware", priority: "baja", createdBy: "ana@demo.com", status: "cerrado", assignedTo: "sofia@demo.com", hoursAgo: 200, hoursToResolve: 48 },
  { title: "Restablecer contraseña de dominio", description: "Olvidé mi contraseña de Windows y no puedo iniciar sesión.", category: "accesos", priority: "alta", createdBy: "maria@demo.com", status: "cerrado", assignedTo: "luis@demo.com", hoursAgo: 96, hoursToResolve: 1 },
  { title: "Error al exportar reporte a PDF", description: "El sistema de reportes muestra 'Error 500' al exportar a PDF.", category: "software", priority: "media", createdBy: "pedro@demo.com", status: "en_progreso", assignedTo: "sofia@demo.com", hoursAgo: 20 },
  { title: "Cámara de la laptop no funciona", description: "En Google Meet aparece 'cámara no encontrada'.", category: "hardware", priority: "media", createdBy: "ana@demo.com", status: "resuelto", assignedTo: "sofia@demo.com", hoursAgo: 80, hoursToResolve: 6 },
  { title: "Wifi caído en bodega", description: "No hay señal de wifi en la bodega desde esta mañana.", category: "red", priority: "critica", createdBy: "maria@demo.com", status: "abierto", hoursAgo: 1 },
  { title: "Instalar software de diseño", description: "Necesito Figma instalado en mi equipo para el proyecto nuevo.", category: "software", priority: "baja", createdBy: "maria@demo.com", status: "abierto", assignedTo: "luis@demo.com", hoursAgo: 10 },
  { title: "Mouse inalámbrico no responde", description: "Ya cambié las baterías y sigue sin funcionar.", category: "hardware", priority: "baja", createdBy: "pedro@demo.com", status: "cerrado", assignedTo: "sofia@demo.com", hoursAgo: 150, hoursToResolve: 3 },
  { title: "Acceso a carpeta compartida de finanzas", description: "Necesito permisos de lectura a la carpeta Finanzas/2026.", category: "accesos", priority: "media", createdBy: "ana@demo.com", status: "resuelto", assignedTo: "luis@demo.com", hoursAgo: 40, hoursToResolve: 2 },
  { title: "Computadora muy lenta al iniciar", description: "La computadora tarda más de 10 minutos en encender.", category: "otro", priority: "media", createdBy: "pedro@demo.com", status: "abierto", hoursAgo: 100 },
];

/** Estados por los que pasa un ticket hasta llegar a `target` (según la máquina de estados). */
function statusPath(target: TicketStatus): TicketStatus[] {
  const path: TicketStatus[] = ["abierto"];
  while (path.at(-1) !== target) path.push(STATUS_TRANSITIONS[path.at(-1)!][0]!);
  return path;
}

async function seed() {
  if (process.env.NODE_ENV === "production") throw new Error("El seed no se ejecuta en producción");

  console.log("🧹 Borrando datos existentes…");
  await db.execute(sql`TRUNCATE "user", tickets, comments, ticket_status_history RESTART IDENTITY CASCADE`);

  console.log("👤 Creando usuarios…");
  const ids = {} as Record<Email, string>;
  for (const u of USERS) {
    const { user } = await auth.api.signUpEmail({
      body: { name: u.name, email: u.email, password: PASSWORD, role: u.role },
    });
    ids[u.email] = user.id;
  }

  console.log("🎫 Creando tickets, historial y comentarios…");
  const now = Date.now();
  for (const t of TICKETS) {
    const createdAt = new Date(now - t.hoursAgo * HOUR);
    const resolvedAt = t.hoursToResolve ? new Date(createdAt.getTime() + t.hoursToResolve * HOUR) : null;
    const path = statusPath(t.status);

    await db.transaction(async (tx) => {
      const [ticket] = await tx
        .insert(tickets)
        .values({
          title: t.title,
          description: t.description,
          category: t.category,
          priority: t.priority,
          status: t.status,
          createdBy: ids[t.createdBy],
          assignedTo: t.assignedTo ? ids[t.assignedTo] : null,
          createdAt,
          updatedAt: resolvedAt ?? createdAt,
          resolvedAt,
        })
        .returning({ id: tickets.id });

      // Historial coherente con el estado final
      const agent = t.assignedTo ? ids[t.assignedTo] : ids[t.createdBy];
      const lastChange = resolvedAt ?? new Date(createdAt.getTime() + 0.5 * HOUR);
      await tx.insert(ticketStatusHistory).values(
        path.map((status, i) => ({
          ticketId: ticket!.id,
          changedBy: i === 0 ? ids[t.createdBy] : agent,
          fromStatus: i === 0 ? null : path[i - 1]!,
          toStatus: status,
          // Repartimos los cambios entre la creación y la resolución
          changedAt: new Date(createdAt.getTime() + ((lastChange.getTime() - createdAt.getTime()) * i) / Math.max(1, path.length - 1)),
        })),
      );

      for (const [index, [author, content]] of (t.comments ?? []).entries()) {
        await tx.insert(comments).values({
          ticketId: ticket!.id,
          userId: ids[author],
          content,
          createdAt: new Date(createdAt.getTime() + (index + 1) * 0.25 * HOUR),
        });
      }
    });
  }

  console.log(`\n✅ Seed completado: ${USERS.length} usuarios y ${TICKETS.length} tickets.`);
  console.log(`\n   Contraseña de todos los usuarios: ${PASSWORD}`);
  for (const u of USERS) console.log(`   - ${u.email.padEnd(16)} (${u.role})`);
}

try {
  await seed();
} catch (error) {
  console.error("❌ Error en el seed:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
