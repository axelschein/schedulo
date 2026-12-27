"use client";
import { useEffect, useState } from "react";
import type { ReservationReceipt } from "@schedulo/shared";
import { scheduloRequest, dateLabel, money } from "./schedulo-api";

const ESTADO_CLASE: Record<string, string> = {
  Pending: "pendiente",
  Confirmed: "confirmado",
  "In progress": "encurso",
  Completed: "completado",
  Cancelled: "cancelado",
};
const CANCELABLES = ["Pending", "Confirmed"];

export function MisTurnos({ onClose }: { onClose: () => void }) {
  const [turnos, setTurnos] = useState<ReservationReceipt[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busyId, setBusyId] = useState(""),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    scheduloRequest<ReservationReceipt[]>("/reservations/mine")
      .then((r) => {
        if (active) setTurnos(r);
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
  }, [reload]);

  async function cancelar(turno: ReservationReceipt) {
    if (busyId) return;
    if (
      !window.confirm(
        `Cancel your appointment on ${dateLabel(turno.fecha)} at ${turno.horaInicio}? The time slot will become available to others.`,
      )
    )
      return;
    setBusyId(turno.id);
    setError("");
    try {
      const actualizado = await scheduloRequest<ReservationReceipt>(
        `/reservations/${encodeURIComponent(turno.id)}/cancel`,
        { method: "PATCH" },
      );
      setTurnos((todos) =>
        todos.map((t) => (t.id === actualizado.id ? actualizado : t)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel the appointment.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="booking" aria-labelledby="mis-turnos-title">
      <header className="booking-header">
        <button className="back-button" aria-label="Back" onClick={onClose}>
          ‹
        </button>
        <h2 id="mis-turnos-title">My appointments</h2>
      </header>
      <p className="form-help">
        Review your bookings and cancel appointments you cannot attend at least 24 hours in advance.
      </p>
      {loading && <p role="status">Loading your appointments…</p>}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {!loading && !error && turnos.length === 0 && (
        <p>You have no appointments yet.</p>
      )}
      {turnos.map((t) => (
        <article className="receipt-card" key={t.id}>
          <span
            className={`state-badge estado-${ESTADO_CLASE[t.estado] ?? "pendiente"}`}
          >
            {t.estado}
          </span>
          <h3>{t.servicio.nombre}</h3>
          <p>with {t.peluquero.nombre}</p>
          <p>
            {dateLabel(t.fecha)} · {t.horaInicio} · {money(t.total)}
          </p>
          {t.motivoCancelacion && <p>Reason: {t.motivoCancelacion}</p>}
          {CANCELABLES.includes(t.estado) && (
            <div className="service-actions">
              <button
                className="button button-danger"
                type="button"
                disabled={busyId === t.id}
                onClick={() => void cancelar(t)}
              >
                {busyId === t.id ? "Cancelling…" : "Cancel appointment"}
              </button>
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
