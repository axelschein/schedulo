"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { ReservationAdminView } from "@schedulo/shared";
import { scheduloRequest, dateLabel, money } from "./schedulo-api";

const ESTADO_CLASE: Record<string, string> = {
  Pending: "pendiente",
  Confirmed: "confirmado",
  "In progress": "encurso",
  Completed: "completado",
  Cancelled: "cancelado",
};

export function GestionReservas({ onClose }: { onClose: () => void }) {
  const [reservas, setReservas] = useState<ReservationAdminView[]>([]);
  const [valores, setValores] = useState({ desde: "", hasta: "", peluquero: "", cliente: "", estado: "" });
  const [filtros, setFiltros] = useState(valores);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busyId, setBusyId] = useState(""),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([key, value]) => { if (value) params.set(key, value); });
    const query = params.size ? `?${params.toString()}` : "";
    scheduloRequest<ReservationAdminView[]>(`/reservations/all${query}`)
      .then((r) => {
        if (active) setReservas(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filtros, reload]);

  function aplicarFiltros(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFiltros({ ...valores });
  }

  function limpiarFiltros() {
    const vacios = { desde: "", hasta: "", peluquero: "", cliente: "", estado: "" };
    setValores(vacios);
    setFiltros(vacios);
  }

  async function rechazar(reserva: ReservationAdminView) {
    if (busyId) return;
    if (
      !window.confirm(
        `Reject the appointment for ${reserva.clienteEmail} on ${dateLabel(reserva.fecha)} at ${reserva.horaInicio}? The client will see that the business rejected it.`,
      )
    )
      return;
    setBusyId(reserva.id);
    setError("");
    try {
      const actualizada = await scheduloRequest<ReservationAdminView>(
        `/reservations/${encodeURIComponent(reserva.id)}/reject`,
        { method: "PATCH" },
      );
      setReservas((todas) =>
        todas.map((t) => (t.id === actualizada.id ? actualizada : t)),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not reject the reservation.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function avanzar(reserva: ReservationAdminView, endpoint: string) {
    if (busyId) return;
    setBusyId(reserva.id);
    setError("");
    try {
      const actualizada = await scheduloRequest<ReservationAdminView>(
        `/reservations/${encodeURIComponent(reserva.id)}/${endpoint}`,
        { method: "PATCH" },
      );
      setReservas((todas) =>
        todas.map((t) => (t.id === actualizada.id ? actualizada : t)),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update the appointment.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="booking" aria-labelledby="reservas-title">
      <header className="booking-header">
        <button className="back-button" aria-label="Back" onClick={onClose}>
          ‹
        </button>
        <h2 id="reservas-title">Business reservations</h2>
      </header>
      <form className="reservation-filters" onSubmit={aplicarFiltros}>
        <div className="service-form-fields">
          <div><label htmlFor="reservas-desde">From</label><input id="reservas-desde" type="date" value={valores.desde} onChange={(event) => setValores({ ...valores, desde: event.target.value })} /></div>
          <div><label htmlFor="reservas-hasta">To</label><input id="reservas-hasta" type="date" value={valores.hasta} onChange={(event) => setValores({ ...valores, hasta: event.target.value })} /></div>
          <div><label htmlFor="reservas-peluquero">Professional</label><input id="reservas-peluquero" type="search" placeholder="Search by name" value={valores.peluquero} onChange={(event) => setValores({ ...valores, peluquero: event.target.value })} /></div>
          <div><label htmlFor="reservas-cliente">Client</label><input id="reservas-cliente" type="search" placeholder="Search by email" value={valores.cliente} onChange={(event) => setValores({ ...valores, cliente: event.target.value })} /></div>
          <div>
            <label htmlFor="reservas-estado">Status</label>
            <select id="reservas-estado" value={valores.estado} onChange={(event) => setValores({ ...valores, estado: event.target.value })}>
              <option value="">All statuses</option>
              {Object.keys(ESTADO_CLASE).map((estado) => <option key={estado} value={estado}>{estado}</option>)}
            </select>
          </div>
        </div>
        <div className="service-form-actions">
          <button className="button" type="submit" disabled={loading}>Apply filters</button>
          <button className="button button-secondary" type="button" onClick={limpiarFiltros} disabled={loading}>Clear</button>
        </div>
      </form>
      <p className="form-help">
        Review reservations and reject those the business cannot accommodate. Rejected time slots become available again.
      </p>
      {loading && <p role="status">Loading reservations…</p>}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {!loading && !error && reservas.length === 0 && (
        <p role="status">{Object.values(filtros).some(Boolean) ? "No reservations match these filters." : "No reservations yet."}</p>
      )}
      {reservas.map((r) => (
        <article className="receipt-card" key={r.id}>
          <span
            className={`state-badge estado-${ESTADO_CLASE[r.estado] ?? "pendiente"}`}
          >
            {r.estado}
          </span>
          <h3>{r.servicio.nombre}</h3>
          <p>Client: {r.clienteEmail}</p>
          <p>with {r.peluquero.nombre}</p>
          <p>
            {dateLabel(r.fecha)} · {r.horaInicio} · {money(r.total)}
          </p>
          {r.motivoCancelacion && <p>Reason: {r.motivoCancelacion}</p>}
          {(r.estado === "Pending" || r.estado === "Confirmed") && (
            <div className="service-actions">
              {r.estado === "Pending" && (
                <button
                  className="button"
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void avanzar(r, "admin-confirm")}
                >
                  {busyId === r.id ? "Processing…" : "Confirm"}
                </button>
              )}
              {r.estado === "Confirmed" && (
                <button
                  className="button"
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void avanzar(r, "admin-complete")}
                >
                  {busyId === r.id ? "Processing…" : "Mark completed"}
                </button>
              )}
              {r.estado === "Pending" && (
                <button
                  className="button button-danger"
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void rechazar(r)}
                >
                  {busyId === r.id ? "Rejecting…" : "Reject"}
                </button>
              )}
            </div>
          )}
        </article>
      ))}
      {error && (
        <button className="button" onClick={() => setReload((n) => n + 1)}>
          Try again
        </button>
      )}
    </section>
  );
}
