import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ScheduloDatabase } from "../../persistence/schedulo-database.js";
import type {
  ServiceInput as SharedServiceInput,
  ServiceOption,
} from "@schedulo/shared";

export type ServiceInput = { [K in keyof SharedServiceInput]: unknown };

@Injectable()
export class CatalogoControl {
  constructor(private readonly database: ScheduloDatabase) {}

  consultar(incluirInactivos = false): ServiceOption[] {
    const where = incluirInactivos ? "" : "WHERE activo = 1";
    const rows = this.database.db
      .prepare(
        `SELECT id, nombre, duracion_minutos AS duracionMinutos, precio_centavos / 100.0 AS precio, activo = 1 AS activo FROM servicio ${where} ORDER BY nombre`,
      )
      .all() as unknown as (Omit<ServiceOption, "activo"> & {
      activo: number;
    })[];
    return rows.map((service) => ({ ...service, activo: Boolean(service.activo) }));
  }

  obtener(id: string): ServiceOption {
    const servicio = this.buscar(id, false);
    if (!servicio)
      throw new NotFoundException(
        "The service is no longer available. Choose another.",
      );
    return servicio;
  }

  obtenerHistorico(id: string): ServiceOption {
    const servicio = this.buscar(id, true);
    if (!servicio)
      throw new NotFoundException("The service for this booking was not found.");
    return servicio;
  }

  crear(input: ServiceInput): ServiceOption {
    const values = this.validar(input);
    const id = crypto.randomUUID();
    this.database.db
      .prepare(
        "INSERT INTO servicio(id,nombre,duracion_minutos,precio_centavos,activo) VALUES (?,?,?,?,1)",
      )
      .run(id, values.nombre, values.duracionMinutos, values.precioCentavos);
    return this.obtener(id);
  }

  modificar(id: string, input: ServiceInput): ServiceOption {
    this.exigirExistente(id);
    const values = this.validar(input);
    this.database.db
      .prepare(
        "UPDATE servicio SET nombre=?, duracion_minutos=?, precio_centavos=? WHERE id=?",
      )
      .run(values.nombre, values.duracionMinutos, values.precioCentavos, id);
    return this.buscar(id, true)!;
  }

  reactivar(id: string): ServiceOption {
    this.exigirExistente(id);
    const result = this.database.db
      .prepare("UPDATE servicio SET activo=1 WHERE id=?")
      .run(id);
    if (Number(result.changes) === 0)
      throw new ConflictException("Could not reactivate the service.");
    return this.buscar(id, true)!;
  }

  eliminar(id: string): void {
    this.exigirExistente(id);
    const result = this.database.db
      .prepare("UPDATE servicio SET activo=0 WHERE id=? AND activo=1")
      .run(id);
    if (Number(result.changes) === 0)
      throw new ConflictException("The service was already deactivated.");
  }

  private buscar(
    id: string,
    incluirInactivo: boolean,
  ): ServiceOption | undefined {
    const service = this.database.db
      .prepare(
        `SELECT id, nombre, duracion_minutos AS duracionMinutos, precio_centavos / 100.0 AS precio, activo = 1 AS activo FROM servicio WHERE id=? ${incluirInactivo ? "" : "AND activo=1"}`,
      )
      .get(id) as unknown as
      | (Omit<ServiceOption, "activo"> & { activo: number })
      | undefined;
    return service ? { ...service, activo: Boolean(service.activo) } : undefined;
  }

  private exigirExistente(id: string): void {
    if (!this.buscar(id, true))
      throw new NotFoundException("Service not found.");
  }

  private validar(input: ServiceInput) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new BadRequestException("Complete the service details.");
    const keys = Object.keys(input);
    if (
      keys.some(
        (key) => !["nombre", "duracionMinutos", "precio"].includes(key),
      )
    )
      throw new BadRequestException("The service contains unsupported fields.");
    const nombre = typeof input.nombre === "string" ? input.nombre.trim() : "";
    const duracionMinutos = input.duracionMinutos;
    const precio = input.precio;
    if (!nombre || nombre.length > 120)
      throw new BadRequestException(
        "Name is required and must be at most 120 characters.",
      );
    if (
      typeof duracionMinutos !== "number" ||
      !Number.isInteger(duracionMinutos) ||
      duracionMinutos < 1 ||
      duracionMinutos > 1440
    )
      throw new BadRequestException(
        "Estimated duration must be between 1 and 1440 minutes.",
      );
    if (
      typeof precio !== "number" ||
      !Number.isFinite(precio) ||
      precio < 0 ||
      precio > 1_000_000_000 ||
      Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-7
    )
      throw new BadRequestException(
        "Price must be a valid amount with up to two decimal places.",
      );
    return {
      nombre,
      duracionMinutos,
      precioCentavos: Math.round(precio * 100),
    };
  }
}
