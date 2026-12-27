"use client";
import { useEffect, useState } from "react";
import type {
  MetodoPago,
  PaymentReceipt,
  PendingCharge,
} from "@schedulo/shared";
import { scheduloRequest, dateLabel, money } from "./schedulo-api";

export function PaymentRecords({ onClose }: { onClose: () => void }) {
  const [pendientes, setPendientes] = useState<PendingCharge[]>([]);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [elegido, setElegido] = useState<Record<string, MetodoPago>>({});
  const [constancia, setConstancia] = useState<PaymentReceipt | null>(null);
  const [loading, setLoading] = useState(true),
    [busyId, setBusyId] = useState(""),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      scheduloRequest<PendingCharge[]>("/payments/pending"),
      scheduloRequest<MetodoPago[]>("/payments/methods"),
    ])
      .then(([p, m]) => {
        if (active) {
          setPendientes(p);
          setMetodos(m);
        }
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

  async function cobrar(turno: PendingCharge) {
    if (busyId) return;
    const metodo = elegido[turno.turnoId] ?? metodos[0];
    if (!metodo) return;
    setBusyId(turno.turnoId);
    setError("");
    try {
      const recibo = await scheduloRequest<PaymentReceipt>("/payments", {
        method: "POST",
        body: JSON.stringify({
          turnoId: turno.turnoId,
          metodo,
          solicitudId: crypto.randomUUID(),
        }),
      });
      setConstancia(recibo);
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record payment.");
    } finally {
      setBusyId("");
    }
  }

  async function anular(id: string) {
    if (busyId) return;
    if (!window.confirm("Void this payment? The appointment will be awaiting payment again.")) return;
    setBusyId(id);
    setError("");
    try {
      const recibo = await scheduloRequest<PaymentReceipt>(
        `/payments/${encodeURIComponent(id)}/void`,
        { method: "PATCH" },
      );
      setConstancia(recibo);
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not void payment.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="booking" aria-labelledby="cobros-title">
      <header className="booking-header">
        <button className="back-button" aria-label="Back" onClick={onClose}>
          ‹
        </button>
        <h2 id="cobros-title">Payment records</h2>
      </header>
      <p className="form-help">
        Record payments for confirmed or completed appointments. The amount equals the appointment price.
      </p>
      {constancia && (
        <article className="receipt-card" aria-live="polite">
          <span
            className={`state-badge estado-${constancia.estado === "Voided" ? "cancelado" : "confirmado"}`}
          >
            {constancia.estado === "Voided" ? "Payment voided" : "Payment recorded"}
          </span>
          <h3>Receipt · {constancia.servicioNombre}</h3>
          <p>with {constancia.peluquero}</p>
          <p>
            {dateLabel(constancia.turnoFecha)} · {constancia.turnoHora}
          </p>
          <p>
            {constancia.metodo} · {money(constancia.monto)}
          </p>
          <small>Payment {constancia.id}</small>
          {constancia.estado === "Recorded" && (
            <div className="service-actions">
              <button
                className="button button-danger"
                type="button"
                disabled={busyId === constancia.id}
                onClick={() => void anular(constancia.id)}
              >
                {busyId === constancia.id ? "Voiding…" : "Void payment"}
              </button>
            </div>
          )}
        </article>
      )}
      <section className="payment-list" aria-labelledby="pending-payments-title">
        <h3
          className="booking-label payment-list-heading"
          id="pending-payments-title"
        >
          Appointments awaiting payment
        </h3>
        {loading && <p role="status">Loading pending payments…</p>}
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        {!loading && !error && pendientes.length === 0 && (
          <p className="payment-empty">No appointments awaiting payment.</p>
        )}
        {pendientes.map((t) => (
          <article className="receipt-card" key={t.turnoId}>
            <span className="state-badge estado-confirmado">{t.estadoTurno}</span>
            <h3>{t.servicioNombre}</h3>
            <p>Client: {t.clienteEmail}</p>
            <p>with {t.peluquero}</p>
            <p>
              {dateLabel(t.fecha)} · {t.horaInicio} · {money(t.monto)}
            </p>
            <div className="service-actions">
              <label className="sr-only" htmlFor={`metodo-${t.turnoId}`}>
                Payment method
              </label>
              <select
                id={`metodo-${t.turnoId}`}
                value={elegido[t.turnoId] ?? metodos[0] ?? ""}
                disabled={busyId === t.turnoId}
                onChange={(e) =>
                  setElegido((prev) => ({
                    ...prev,
                    [t.turnoId]: e.target.value as MetodoPago,
                  }))
                }
              >
                {metodos.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                className="button"
                type="button"
                disabled={busyId === t.turnoId}
                onClick={() => void cobrar(t)}
              >
                {busyId === t.turnoId ? "Recording…" : "Record payment"}
              </button>
            </div>
          </article>
        ))}
      </section>
      {error && (
        <button className="button" onClick={() => setReload((n) => n + 1)}>
          Try again
        </button>
      )}
    </section>
  );
}
