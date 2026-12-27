"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { scheduloRequest } from "./schedulo-api";

interface Professional {
  id: string;
  nombre: string;
  telefono: string;
  activo: boolean;
}

export function GestionPersonal({ onClose }: { onClose: () => void }) {
  const [profiles, setProfiles] = useState<Professional[]>([]);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    try {
      setProfiles(await scheduloRequest<Professional[]>("/users/admin/peluqueros"));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load staff.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const added = await scheduloRequest<Professional>("/users/admin/peluqueros", {
        method: "POST",
        body: JSON.stringify({ nombre, telefono }),
      });
      setProfiles((current) => [...current, added].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setNombre("");
      setTelefono("");
      setNotice("Professional profile created. Sign-in access is enabled in configuration.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create profile.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(profile: Professional) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await scheduloRequest<Professional>(`/users/admin/peluqueros/${encodeURIComponent(profile.id)}`, {
        method: "PUT",
        body: JSON.stringify({ nombre: profile.nombre, telefono: profile.telefono, activo: !profile.activo }),
      });
      setProfiles((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(updated.activo ? "Professional profile activated." : "Professional profile deactivated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="booking" aria-labelledby="staff-title">
      <header className="booking-header">
        <button className="back-button" aria-label="Back" onClick={onClose}>‹</button>
        <div><h2 id="staff-title">Professional staff</h2></div>
      </header>
      <form className="barber-profile barber-profile-wide" onSubmit={create}>
        <h3>Add professional</h3>
        <label htmlFor="new-staff-name">Name</label>
        <input id="new-staff-name" value={nombre} onChange={(event) => setNombre(event.target.value)} required />
        <label htmlFor="new-staff-phone">Phone</label>
        <input id="new-staff-phone" value={telefono} onChange={(event) => setTelefono(event.target.value)} />
        <button className="button" disabled={busy}>Create profile</button>
      </form>
      {loading ? <p role="status">Loading staff…</p> : profiles.length ? (
        <div className="barber-appointments">
          {profiles.map((profile) => (
            <article className="barber-appointment" key={profile.id}>
              <div><h3>{profile.nombre}</h3><p>{profile.telefono || "No phone number"}</p><p>{profile.activo ? "Active" : "Inactive"} · ID {profile.id}</p></div>
              <button className="button button-secondary" disabled={busy} onClick={() => void toggle(profile)}>{profile.activo ? "Deactivate" : "Reactivate"}</button>
            </article>
          ))}
        </div>
      ) : !error && <p className="status-note">No professionals yet.</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {notice && <p role="status" className="status-note">{notice}</p>}
    </section>
  );
}
