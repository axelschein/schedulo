import type { PanelIndicadores } from "@schedulo/shared";

const TIME_ZONE = "America/Argentina/Buenos_Aires";

export function fechaGeneracionLabel(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

function celdaCsv(value: string | number): string {
  const printable =
    typeof value === "number"
      ? String(value)
      : /^[\t\r\n ]*[=+\-@]/.test(value)
        ? `'${value}`
        : value;
  return `"${printable.replaceAll('"', '""')}"`;
}

function filaCsv(values: Array<string | number>): string {
  return values.map(celdaCsv).join(",");
}

export function generarCsvReportes(data: PanelIndicadores): string {
  const { resumen } = data;
  const turnosServicios = data.serviciosMasPedidos.reduce(
    (total, servicio) => total + servicio.cantidad,
    0,
  );
  const turnosPeluqueros = data.rendimientoPorPeluquero.reduce(
    (total, peluquero) => total + peluquero.turnos,
    0,
  );
  const ingresosPeluqueros = data.rendimientoPorPeluquero.reduce(
    (total, peluquero) => total + peluquero.ingresos,
    0,
  );
  const turnosDiarios = data.turnosPorDia.reduce(
    (total, dia) => total + dia.cantidad,
    0,
  );

  const filas: Array<Array<string | number>> = [
    ["Schedulo — Business reports"],
    ["Generated on", fechaGeneracionLabel(data.generadoEn)],
    ["Time zone", TIME_ZONE],
    ["Selected period", `${resumen.desde} to ${resumen.hasta}`],
    [],
    ["Period summary"],
    ["Metric", "Value"],
    ["Recorded appointments", resumen.turnos],
    ...resumen.porEstado.map(({ estado, cantidad }) => [
      `Appointments: ${estado.toLocaleLowerCase("en-US")}`,
      cantidad,
    ]),
    ["Active clients", resumen.clientesActivos],
    ["Professionals with appointments", resumen.peluquerosActivos],
    ["Recorded payments", resumen.cobros],
    ["Collected revenue (ARS)", resumen.ingresos],
    ["Average transaction (ARS)", resumen.ticketPromedio],
    [],
    ["Most booked services"],
    ["Service", "Appointments"],
    ...data.serviciosMasPedidos.map(({ servicio, cantidad }) => [
      servicio,
      cantidad,
    ]),
    ["Total included appointments", turnosServicios],
    [],
    ["Performance by professional"],
    ["Professional", "Non-cancelled appointments", "Collected revenue (ARS)"],
    ...data.rendimientoPorPeluquero.map(({ peluquero, turnos, ingresos }) => [
      peluquero,
      turnos,
      ingresos,
    ]),
    ["Totals", turnosPeluqueros, ingresosPeluqueros],
    [],
    ["Appointments per day"],
    ["Date", "Non-cancelled appointments"],
    ...data.turnosPorDia.map(({ fecha, cantidad }) => [fecha, cantidad]),
    ["Total included appointments", turnosDiarios],
  ];

  return `\uFEFF${filas
    .map((fila) => (fila.length ? filaCsv(fila) : ""))
    .join("\r\n")}`;
}

export function descargarCsvReportes(data: PanelIndicadores): void {
  const blob = new Blob([generarCsvReportes(data)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `schedulo-reportes-${data.resumen.desde}-${data.resumen.hasta}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
