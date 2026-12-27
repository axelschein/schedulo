"use client";
import { useEffect, useState } from "react";
import type {
  ScheduleSettings,
  BarberOption,
  WorkingWindow,
} from "@schedulo/shared";
import { scheduloRequest } from "./schedulo-api";
const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export function HorariosLaborales({ onClose }: { onClose: () => void }) {
  const [block, setBlock] = useState<number | null>(null),
    [blockInput, setBlockInput] = useState(""),
    [blockSaving, setBlockSaving] = useState(false);
  const [barbers, setBarbers] = useState<BarberOption[]>([]),
    [barber, setBarber] = useState("");
  const [windows, setWindows] = useState<WorkingWindow[]>([]),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    scheduloRequest<ScheduleSettings>("/availability/settings")
      .then((r) => {
        if (active) {
          setBlock(r.duracionBloqueMinutos);
          setBlockInput(String(r.duracionBloqueMinutos / 60));
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    scheduloRequest<BarberOption[]>("/reservations/barbers")
      .then((r) => {
        if (active) setBarbers(r);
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
  }, []);
  useEffect(() => {
    setLoaded(false);
    setWindows([]);
    setError("");
    setNotice("");
    if (!barber) return;
    let active = true;
    setLoading(true);
    scheduloRequest<WorkingWindow[]>(
      "/availability/working-hours/" + encodeURIComponent(barber),
    )
      .then((r) => {
        if (active) {
          setWindows(r);
          setLoaded(true);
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
  }, [barber, reload]);
  async function saveBlock() {
    setBlockSaving(true);
    setError("");
    setNotice("");
    try {
      const minutes = Number(blockInput) * 60;
      if (
        !Number.isFinite(minutes) ||
        minutes < 1 ||
        minutes > 1440 ||
        Math.abs(minutes - Math.round(minutes)) > 1e-7
      )
        throw new Error(
          "Enter a duration of up to 24 hours in whole minutes.",
        );
      const result = await scheduloRequest<ScheduleSettings>(
        "/availability/settings",
        {
          method: "PUT",
          body: JSON.stringify({ duracionBloqueMinutos: Math.round(minutes) }),
        },
      );
      setBlock(result.duracionBloqueMinutos);
      setBlockInput(String(result.duracionBloqueMinutos / 60));
      setNotice(
        "Slot duration saved. New bookings use this duration; existing bookings are unchanged.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the slot duration.",
      );
    } finally {
      setBlockSaving(false);
    }
  }
  function update(index: number, key: keyof WorkingWindow, value: string) {
    setNotice("");
    setWindows((ws) =>
      ws.map((w, i) =>
        i === index
          ? { ...w, [key]: key === "dia" ? Number(value) : value }
          : w,
      ),
    );
  }
  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const r = await scheduloRequest<WorkingWindow[]>(
        "/availability/working-hours/" + encodeURIComponent(barber),
        { method: "PUT", body: JSON.stringify({ franjas: windows }) },
      );
      setWindows(r);
      setNotice("Working hours saved and available for new bookings.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save working hours.",
      );
    } finally {
      setSaving(false);
    }
  }
  const noFit =
    block !== null &&
    windows.length > 0 &&
    windows.every((w) => {
      const start =
        Number(w.inicio.slice(0, 2)) * 60 + Number(w.inicio.slice(3));
      const end = Number(w.fin.slice(0, 2)) * 60 + Number(w.fin.slice(3));
      return end - start < block;
    });
  return (
    <section className="booking" aria-labelledby="hours-title">
      <header className="booking-header">
        <button
          className="back-button"
          aria-label="Back"
          disabled={saving}
          onClick={onClose}
        >
          ‹
        </button>
        <h2 id="hours-title">Working hours</h2>
      </header>
      <p className="form-help">
        Configure weekly working hours for each professional. The system offers time slots of the business-defined length. Non-working days are unavailable.
      </p>
      <div className="booking-note">
        <label className="booking-label date-field" htmlFor="block-hours">
          Booking slot duration (hours)
          <input
            id="block-hours"
            type="number"
            min={1 / 60}
            max="24"
            step="any"
            value={blockInput}
            disabled={block === null || blockSaving}
            onChange={(e) => setBlockInput(e.target.value)}
          />
        </label>
        <p>
          Default: 1 hour. Enter 1.5 for 90 minutes. This setting applies to all professionals and does not change existing bookings.
        </p>
        <button
          className="button"
          disabled={block === null || blockSaving || saving || !blockInput}
          onClick={saveBlock}
        >
          {blockSaving ? "Saving…" : "Save slot duration"}
        </button>
      </div>
      <label className="booking-label date-field">
        Professional
        <select
          className="professional-select"
          value={barber}
          disabled={saving}
          onChange={(e) => setBarber(e.target.value)}
        >
          <option value="">Choose a professional</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nombre}
            </option>
          ))}
        </select>
      </label>
      {loading && <p role="status">Loading working hours…</p>}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="availability-success-note">
          <span aria-hidden="true">✓</span>
          {notice}
        </p>
      )}
      {barber && loaded && !loading && noFit && (
        <p role="alert" className="error-message">
          No working window for this professional is long enough for a slot of{" "}
          {block! / 60} hours. Shorten the slot or extend the working hours.
        </p>
      )}
      {barber && loaded && !loading && (
        <>
          <div className="working-windows">
            {windows.map((w, i) => (
              <div className="working-window" key={i}>
                <label>
                  Day
                  <select
                    aria-label={"Working day " + (i + 1)}
                    value={w.dia}
                    disabled={saving}
                    onChange={(e) => update(i, "dia", e.target.value)}
                  >
                    {days.map((d, n) => (
                      <option value={n} key={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  From
                  <input
                    type="time"
                    value={w.inicio}
                    disabled={saving}
                    onChange={(e) => update(i, "inicio", e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    type="time"
                    value={w.fin}
                    disabled={saving}
                    onChange={(e) => update(i, "fin", e.target.value)}
                  />
                </label>
                <button
                  className="text-button"
                  aria-label={"Remove time window " + (i + 1)}
                  disabled={saving}
                  onClick={() => {
                    setWindows((ws) => ws.filter((_, n) => n !== i));
                    setNotice("");
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          {windows.length === 0 && (
            <p>No working hours are available for this professional.</p>
          )}
          <button
            className="button button-secondary"
            disabled={
              saving || blockSaving || block === null || windows.length >= 28
            }
            onClick={() =>
              setWindows((ws) => [
                ...ws,
                {
                  dia: 1,
                  inicio: "09:00",
                  fin:
                    block !== null && block <= 840
                      ? String(Math.floor((540 + block) / 60)).padStart(
                          2,
                          "0",
                        ) +
                        ":" +
                        String((540 + block) % 60).padStart(2, "0")
                      : "23:00",
                },
              ])
            }
          >
            Add working hours
          </button>
          <button
            className="button booking-primary"
            disabled={saving}
            onClick={save}
          >
            {saving ? "Saving…" : "Save working hours"}
          </button>
          <p className="form-help">
            Working hours define when each professional is available. Bookings use the configured slot length. Changes do not cancel existing appointments. Demo staff and services are preloaded.
          </p>
        </>
      )}
      {barber && !loaded && !loading && (
        <button className="button" onClick={() => setReload((n) => n + 1)}>
          Try again
        </button>
      )}
    </section>
  );
}
