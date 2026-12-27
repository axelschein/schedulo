import { redirect } from "next/navigation";
import type { AuthenticatedUser } from "@schedulo/shared";
import { getSession } from "../../lib/session";
import { LoginView } from "../../components/login-view";
import { Dashboard } from "../../components/dashboard";

export const dynamic = "force-dynamic";

type RouteView =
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

const routeViews: Record<string, RouteView> = {
  admin: "home",
  "admin/services": "services",
  "admin/availability": "hours",
  "admin/reservations": "reservas",
  "admin/staff": "personal",
  "admin/payments": "cobros",
  "admin/analytics": "indicadores",
  professional: "home",
  "professional/schedule": "peluquero",
  "professional/profile": "peluquero-perfil",
  "professional/analytics": "peluquero-indicadores",
  client: "home",
  "client/book": "booking",
  "client/appointments": "mis-turnos",
  "client/payments": "pagos",
};

const roleHomes: Record<AuthenticatedUser["role"], string> = {
  ADMIN: "/admin",
  BARBER: "/professional",
  CLIENT: "/client",
};

const rolePrefixes: Record<AuthenticatedUser["role"], string> = {
  ADMIN: "admin",
  BARBER: "professional",
  CLIENT: "client",
};

export default async function AppPage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments = [] } = await params;
  const path = segments.join("/");
  const user = await getSession();

  if (!user) {
    if (path) redirect("/");
    return <LoginView />;
  }

  if (!path) redirect(roleHomes[user.role]);

  const view = routeViews[path];
  if (!view || !path.startsWith(rolePrefixes[user.role])) {
    redirect(roleHomes[user.role]);
  }

  return <Dashboard user={user} />;
}
