"use client";
import { useEffect, useState } from "react";
import type { PaymentReceipt } from "@schedulo/shared";
import { scheduloRequest, dateLabel, money } from "./schedulo-api";

const ESTADO_CLASE: Record<string, string> = {
  Recorded: "confirmado",
  Voided: "cancelado",
};

export function MisPagos({ onClose }: { onClose: () => void }) {
  const [pagos, setPagos] = useState<PaymentReceipt[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    scheduloRequest<PaymentReceipt[]>("/payments/mine")
      .then((r) => {
        if (active) setPagos(r);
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

  return (
    <section className="booking" aria-labelledby="mis-pagos-title">
      <header className="booking-header">
        <button className="back-button" aria-label="Back" onClick={onClose}>
          ‹
        </button>
        <h2 id="mis-pagos-title">My payments</h2>
      </header>
      <p className="form-help">Payment details for your appointments.</p>
      {loading && <p role="status">Loading your payments…</p>}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {!loading && !error && pagos.length === 0 && (
        <p>No payments recorded yet.</p>
      )}
      {pagos.map((p) => (
        <article className="receipt-card" key={p.id}>
          <span
            className={`state-badge estado-${ESTADO_CLASE[p.estado] ?? "confirmado"}`}
          >
            {p.estado}
          </span>
          <h3>{p.servicioNombre}</h3>
          <p>with {p.peluquero}</p>
          <p>
            {dateLabel(p.turnoFecha)} · {p.turnoHora}
          </p>
          <p>
            {p.metodo} · {money(p.monto)}
          </p>
          {p.motivoAnulacion && <p>Reason: {p.motivoAnulacion}</p>}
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
