import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { ReservationAdminView } from "@schedulo/shared";
import { ScheduloDatabase } from "../../../persistence/schedulo-database.js";
import { CatalogoControl } from "../../services/index.js";
import { PersonalControl } from "../../users/index.js";
import { minutosAHora, validarFecha, ZONA_HORARIA } from "../../availability/index.js";

/** Motivo fijo definido en el criterio de aceptación de PP2-13. */
export const MOTIVO_RECHAZO = "rejected by the business";

export interface FiltrosReservas {
  desde?: string;
  hasta?: string;
  peluquero?: string;
  cliente?: string;
  estado?: string;
}

const ESTADOS_RESERVA = ["Pending", "Confirmed", "In progress", "Completed", "Cancelled"] as const;

interface TurnoAdminRow {
  id: string;
  servicio_id: string;
  peluquero_id: string;
  cliente_email: string;
  fecha: string;
  inicio: number;
  duracion_minutos: number;
  precio_centavos: number;
  servicio_nombre: string;
  servicio_duracion_minutos: number;
  estado: ReservationAdminView["estado"];
  motivo_cancelacion: string;
}

/** Gestión de reservas del negocio (Panel del Admin/Peluquero). */
@Injectable()
export class GestionReservasControl {
  constructor(
    private readonly database: ScheduloDatabase,
    private readonly catalogo: CatalogoControl,
    private readonly personal: PersonalControl,
  ) {}

  private readonly seleccion = `
    SELECT t.id, t.servicio_id, t.peluquero_id, c.email AS cliente_email,
           t.fecha, t.inicio, t.duracion_minutos, t.precio_centavos,
           t.servicio_nombre, t.servicio_duracion_minutos, t.estado, t.motivo_cancelacion
    FROM turno t JOIN cliente c ON c.id = t.cliente_id`;

  consultarTodas(filtros: FiltrosReservas = {}): ReservationAdminView[] {
    const condiciones: string[] = [];
    const parametros: string[] = [];
    const desde = this.validarFechaFiltro(filtros.desde, "desde");
    const hasta = this.validarFechaFiltro(filtros.hasta, "hasta");
    if (desde && hasta && desde > hasta)
      throw new BadRequestException("Start date cannot be after the end date.");
    if (desde) { condiciones.push("t.fecha >= ?"); parametros.push(desde); }
    if (hasta) { condiciones.push("t.fecha <= ?"); parametros.push(hasta); }
    if (filtros.peluquero?.trim()) {
      condiciones.push("lower(p.nombre) LIKE lower(?) ESCAPE '\\'");
      parametros.push(`%${this.escaparLike(filtros.peluquero.trim())}%`);
    }
    if (filtros.cliente?.trim()) {
      condiciones.push("lower(c.email) LIKE lower(?) ESCAPE '\\'");
      parametros.push(`%${this.escaparLike(filtros.cliente.trim())}%`);
    }
    if (filtros.estado?.trim()) {
      if (!ESTADOS_RESERVA.includes(filtros.estado as (typeof ESTADOS_RESERVA)[number]))
        throw new BadRequestException("Invalid status.");
      condiciones.push("t.estado = ?");
      parametros.push(filtros.estado);
    }
    const where = condiciones.length ? ` WHERE ${condiciones.join(" AND ")}` : "";
    const rows = this.database.db
      .prepare(`${this.seleccion} JOIN peluquero p ON p.id = t.peluquero_id${where} ORDER BY t.fecha, t.inicio`)
      .all(...parametros) as unknown as TurnoAdminRow[];
    return rows.map((row) => this.vista(row));
  }

  private validarFechaFiltro(value: string | undefined, campo: string): string | undefined {
    if (value === undefined || value === "") return undefined;
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value)
      throw new BadRequestException(`Invalid date (${campo}).`);
    return value;
  }

  private escaparLike(value: string): string {
    return value.replace(/[\\%_]/g, "\\$&");
  }

  rechazar(id: string): ReservationAdminView {
    return this.database.transaction(() => {
      const turno = this.buscar(id);
      if (turno.estado !== "Pending")
        throw new BadRequestException(
          "Only pending appointments can be rejected.",
        );
      this.database.db
        .prepare(
          "UPDATE turno SET estado='Cancelled', motivo_cancelacion=? WHERE id=?",
        )
        .run(MOTIVO_RECHAZO, id);
      this.database.db
        .prepare(
          "INSERT INTO auditoria_turno(turno_id,accion,ocurrido_en) VALUES (?,'RESERVA_RECHAZADA',?)",
        )
        .run(id, new Date().toISOString());
      return this.vista(this.buscar(id));
    });
  }

  consultarAsignadas(peluqueroId: string, desdeValue: unknown, hastaValue: unknown): ReservationAdminView[] {
    const desde = validarFecha(desdeValue);
    const hasta = validarFecha(hastaValue);
    const dias = (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000;
    if (dias < 0 || dias > 6) {
      throw new BadRequestException("The schedule must cover a period of one to seven days.");
    }
    const rows = this.database.db
      .prepare(`${this.seleccion} WHERE t.peluquero_id=? AND t.fecha>=? AND t.fecha<=? ORDER BY t.fecha, t.inicio`)
      .all(peluqueroId, desde, hasta) as unknown as TurnoAdminRow[];
    return rows.map((row) => this.vista(row));
  }

  confirmarAsignado(id: string, peluqueroId: string): ReservationAdminView {
    return this.database.transaction(() => {
      const turno = this.buscar(id);
      if (turno.peluquero_id !== peluqueroId) throw new ForbiddenException("You can only manage appointments assigned to your profile.");
      if (turno.estado !== "Pending") throw new BadRequestException("Only pending appointments can be confirmed.");
      this.database.db.prepare("UPDATE turno SET estado='Confirmed' WHERE id=?").run(id);
      this.database.db.prepare("INSERT INTO auditoria_turno(turno_id,accion,ocurrido_en) VALUES (?,'TURNO_CONFIRMADO_PELUQUERO',?)").run(id, new Date().toISOString());
      return this.vista(this.buscar(id));
    });
  }

  rechazarAsignado(id: string, peluqueroId: string): ReservationAdminView {
    return this.database.transaction(() => {
      const turno = this.buscar(id);
      if (turno.peluquero_id !== peluqueroId) throw new ForbiddenException("You can only manage appointments assigned to your profile.");
      if (turno.estado !== "Pending") throw new BadRequestException("Only pending appointments can be rejected.");
      this.database.db.prepare("UPDATE turno SET estado='Cancelled', motivo_cancelacion=? WHERE id=?").run(MOTIVO_RECHAZO, id);
      this.database.db.prepare("INSERT INTO auditoria_turno(turno_id,accion,ocurrido_en) VALUES (?,'TURNO_RECHAZADO_PELUQUERO',?)").run(id, new Date().toISOString());
      return this.vista(this.buscar(id));
    });
  }

  /** El Admin confirma cualquier turno pendiente (habilita el cobro). */
  confirmar(id: string): ReservationAdminView {
    return this.transicion(id, "Pending", "Confirmed", "TURNO_CONFIRMADO");
  }

  /** El Admin marca completado un turno confirmado (habilita el cobro). */
  completar(id: string): ReservationAdminView {
    return this.transicion(id, "Confirmed", "Completed", "TURNO_COMPLETADO");
  }

  private transicion(
    id: string,
    desde: ReservationAdminView["estado"],
    hacia: ReservationAdminView["estado"],
    accion: string,
  ): ReservationAdminView {
    return this.database.transaction(() => {
      const turno = this.buscar(id);
      if (turno.estado !== desde)
        throw new BadRequestException(
          `Only ${desde.toLowerCase()} appointments can be marked as ${hacia.toLowerCase()} (this one is ${turno.estado.toLowerCase()}).`,
        );
      this.database.db
        .prepare("UPDATE turno SET estado=? WHERE id=?")
        .run(hacia, id);
      this.database.db
        .prepare(
          "INSERT INTO auditoria_turno(turno_id,accion,ocurrido_en) VALUES (?,?,?)",
        )
        .run(id, accion, new Date().toISOString());
      return this.vista(this.buscar(id));
    });
  }

  private buscar(id: string): TurnoAdminRow {
    const row = this.database.db
      .prepare(`${this.seleccion} WHERE t.id = ?`)
      .get(id) as unknown as TurnoAdminRow | undefined;
    if (!row) throw new NotFoundException("Reservation not found.");
    return row;
  }

  private vista(row: TurnoAdminRow): ReservationAdminView {
    const servicio = {
      ...this.catalogo.obtenerHistorico(row.servicio_id),
      nombre: row.servicio_nombre,
      duracionMinutos: row.servicio_duracion_minutos,
      precio: row.precio_centavos / 100,
    };
    return {
      id: row.id,
      estado: row.estado,
      clienteEmail: row.cliente_email,
      servicioId: row.servicio_id,
      peluqueroId: row.peluquero_id,
      servicio,
      peluquero: this.personal.obtener(row.peluquero_id, true),
      fecha: row.fecha,
      horaInicio: minutosAHora(row.inicio),
      total: servicio.precio,
      duracionBloqueMinutos: row.duracion_minutos,
      zonaHoraria: ZONA_HORARIA,
      ...(row.motivo_cancelacion
        ? { motivoCancelacion: row.motivo_cancelacion }
        : {}),
    };
  }
}
