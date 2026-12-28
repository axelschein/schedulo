"use client";

import Image from "next/image";
import { useState } from "react";
import type { AuthenticatedUser } from "@schedulo/shared";
import { usePathname, useRouter } from "next/navigation";

import { API_URL } from "./schedulo-api";
import { CatalogoServicios } from "./catalogo-servicios";
import { ReservaTurno } from "./reserva-turno";
import { HorariosLaborales } from "./horarios-laborales";
import { GestionReservas } from "./gestion-reservas";
import { MisTurnos } from "./mis-turnos";
import { FlujoPeluquero } from "./flujo-peluquero";
import { GestionPersonal } from "./gestion-personal";
import { PaymentRecords } from "./cobros";
import { MisPagos } from "./mis-pagos";
import { Analytics } from "./indicadores";

type View =
  | "home"
  | "booking"
  | "hours"
  | "services"
  | "reservas"
  | "mis-turnos"
  | "peluquero"
  | "peluquero-perfil"
  | "peluquero-indicadores"
  | "personal"
  | "cobros"
  | "pagos"
  | "indicadores";

/**
 * Isla cliente del panel autenticado. Recibe el usuario ya resuelto en el
 * servidor (sin fetch de /auth/me tras el montaje) y solo maneja la
 * interacción: cambio de vista y cierre de sesión.
 */
export function Dashboard({ user }: { user: AuthenticatedUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const view = viewForPath(user.role, pathname);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const items = navigation[user.role];
  const roleLabel = user.role === "ADMIN" ? "Administration" : user.role === "BARBER" ? "Professional" : "Client";
  const current = items.find((item) => item.view === view);

  function navigate(nextView: View) {
    const nextPath = pathForView(user.role, nextView);
    if (user.role === "BARBER" && nextView.startsWith("peluquero")) {
      if (pathname !== nextPath) window.history.pushState(null, "", nextPath);
      return;
    }
    router.push(nextPath);
  }

  async function handleLogout() {
    setError("");
    setLoggingOut(true);
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not sign out.");
      router.push("/");
      router.refresh();
    } catch {
      setError("Could not sign out. Please try again.");
      setLoggingOut(false);
    }
  }

  return (
    <main className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-brand"><Image src="/schedulo-mark.svg" alt="" width={38} height={38} priority /><div><strong>Schedulo</strong><small>Appointment workspace</small></div></div>
        <nav aria-label="Workspace navigation">
          <p className="workspace-nav-label">Workspace</p>
          {[{view: "home" as View, title: "Overview", glyph: "▦"}, ...items].map((item) => (
            <button key={item.view} type="button" className={view === item.view ? "workspace-nav active" : "workspace-nav"} aria-current={view === item.view ? "page" : undefined} onClick={() => navigate(item.view)}>
              <span aria-hidden="true" className="workspace-glyph">{item.glyph}</span>{item.title}
            </button>
          ))}
        </nav>
        <div className="workspace-account"><span className="workspace-avatar" aria-hidden="true">{user.email.slice(0,1).toUpperCase()}</span><div><strong>{roleLabel}</strong><small>{user.email}</small></div></div>
      </aside>
      <section className="dashboard workspace-main" aria-labelledby="page-title">
        <header className="dashboard-header workspace-header">
          <div><p className="eyebrow dashboard-eyebrow">{roleLabel} / {current?.title ?? "Overview"}</p><h1 id="page-title">{current?.title ?? "Welcome back"}</h1></div>
          <button className="button button-secondary" disabled={loggingOut} onClick={handleLogout}>{loggingOut ? "Signing out…" : "Sign out"}</button>
        </header>
        {view === "booking" && user.role === "CLIENT" ? (
          <ReservaTurno onClose={() => navigate("home")} />
        ) : view === "hours" && user.role === "ADMIN" ? (
          <HorariosLaborales onClose={() => navigate("home")} />
        ) : view === "services" && user.role === "ADMIN" ? (
          <CatalogoServicios onClose={() => navigate("home")} />
        ) : view === "reservas" && user.role === "ADMIN" ? (
          <GestionReservas onClose={() => navigate("home")} />
        ) : view === "mis-turnos" && user.role === "CLIENT" ? (
          <MisTurnos onClose={() => navigate("home")} />
        ) : (view === "peluquero" || view === "peluquero-perfil" || view === "peluquero-indicadores") &&
          user.role === "BARBER" ? (
          <FlujoPeluquero
            onClose={() => navigate("home")}
            initialSection={view === "peluquero-perfil" ? "perfil" : view === "peluquero-indicadores" ? "indicadores" : "schedule"}
            onSectionChange={(section) => navigate(section === "perfil" ? "peluquero-perfil" : section === "indicadores" ? "peluquero-indicadores" : "peluquero")}
          />
        ) : view === "personal" && user.role === "ADMIN" ? (
          <GestionPersonal onClose={() => navigate("home")} />
        ) : view === "cobros" && user.role === "ADMIN" ? (
          <PaymentRecords onClose={() => navigate("home")} />
        ) : view === "pagos" && user.role === "CLIENT" ? (
          <MisPagos onClose={() => navigate("home")} />
        ) : view === "indicadores" && user.role === "ADMIN" ? (
          <Analytics onClose={() => navigate("home")} />
        ) : (
          <>
            <section className="workspace-welcome">
              <div><p className="workspace-welcome-label">{roleLabel} workspace</p><h2>{user.role === "ADMIN" ? "Keep your business on schedule." : user.role === "BARBER" ? "Your workday, organized." : "Make time for yourself."}</h2><p>{user.role === "ADMIN" ? "Manage appointments, team availability and business performance in one place." : user.role === "BARBER" ? "See your upcoming appointments and keep your professional profile up to date." : "Book an appointment and manage your visit at your convenience."}</p></div>
              <button className="button workspace-hero-button" onClick={() => navigate(user.role === "ADMIN" ? "reservas" : user.role === "BARBER" ? "peluquero" : "booking")}>{user.role === "ADMIN" ? "View reservations" : user.role === "BARBER" ? "View schedule" : "Book appointment"}</button>
            </section>
            <h2 className="workspace-section-title">Quick actions</h2>
            <div className="role-grid workspace-actions" aria-label="Quick actions">
              {items.map(item => <button key={item.view} className="role-card role-card-action" onClick={() => navigate(item.view)}><span aria-hidden="true" className="action-icon">{item.glyph}</span><h2>{item.title}</h2><p>{item.description}</p><span className="action-link">Open {item.title.toLowerCase()}</span></button>)}
            </div>
          </>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

const navigation: Record<AuthenticatedUser["role"], {view: View; title: string; glyph: string; description: string}[]> = {
  ADMIN: [
    {view:"reservas",title:"Reservations",glyph:"◫",description:"Review and manage upcoming appointments."},
    {view:"hours",title:"Availability",glyph:"◷",description:"Configure working days and bookable hours."},
    {view:"services",title:"Services",glyph:"◇",description:"Manage the service catalog, prices and durations."},
    {view:"personal",title:"Staff",glyph:"♙",description:"Create and update professional profiles."},
    {view:"cobros",title:"Payment records",glyph:"▤",description:"Record payments for confirmed appointments."},
    {view:"indicadores",title:"Analytics",glyph:"▥",description:"Explore appointments and business performance."},
  ],
  BARBER: [
    {view:"peluquero",title:"My schedule",glyph:"◫",description:"Manage your assigned appointments."},
    {view:"peluquero-perfil",title:"My profile",glyph:"♙",description:"Update your professional details."},
    {view:"peluquero-indicadores",title:"Analytics",glyph:"▥",description:"Review completed appointments and earnings."},
  ],
  CLIENT: [
    {view:"booking",title:"Book appointment",glyph:"+",description:"Choose a service, professional and available time."},
    {view:"mis-turnos",title:"My appointments",glyph:"◫",description:"Review or cancel eligible bookings."},
    {view:"pagos",title:"My payments",glyph:"▤",description:"View payment records for your visits."},
  ],
};

const homePath: Record<AuthenticatedUser["role"], string> = {
  ADMIN: "/admin",
  BARBER: "/professional",
  CLIENT: "/client",
};

const pathsByRole: Record<AuthenticatedUser["role"], Partial<Record<View, string>>> = {
  ADMIN: {
    services: "/admin/services",
    hours: "/admin/availability",
    reservas: "/admin/reservations",
    personal: "/admin/staff",
    cobros: "/admin/payments",
    indicadores: "/admin/analytics",
  },
  BARBER: {
    peluquero: "/professional/schedule",
    "peluquero-perfil": "/professional/profile",
    "peluquero-indicadores": "/professional/analytics",
  },
  CLIENT: {
    booking: "/client/book",
    "mis-turnos": "/client/appointments",
    pagos: "/client/payments",
  },
};

const viewsByPath = Object.fromEntries(
  Object.entries(pathsByRole).flatMap(([, routes]) =>
    Object.entries(routes).map(([view, path]) => [path, view as View]),
  ),
) as Record<string, View>;

function viewForPath(role: AuthenticatedUser["role"], pathname: string): View {
  if (pathname === homePath[role]) return "home";
  return viewsByPath[pathname] ?? "home";
}

function pathForView(role: AuthenticatedUser["role"], view: View): string {
  return view === "home" ? homePath[role] : pathsByRole[role][view] ?? homePath[role];
}
