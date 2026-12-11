import React from "react";
import Link from "next/link";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { getCurrentProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import { getProfileBadgeLabel, isClubPresident } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const ADMIN_TABS = [
  { href: "/admin/miembros", label: "Miembros y KPIs" },
  { href: "/admin/solicitudes", label: "Solicitudes al club" },
  { href: "/admin/externos", label: "Externos MUN" },
  { href: "/admin/comites", label: "Comités MUN y Parlamentario" },
  { href: "/admin/archivo", label: "Bóveda y oficios" },
  { href: "/dia-a-dia", label: "Gestión Día a día" },
  { href: "/dia-a-dia/pase-de-lista", label: "Pase de lista" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const profile = configured ? await requireClubAdminProfile() : await getCurrentProfile();
  const roleLabel = profile ? getProfileBadgeLabel(profile) : "Presidencia";
  const president = configured ? isClubPresident(profile) : true;

  return (
    <div className="min-h-screen bg-crema text-marino">
      <AppNavbar profile={profile} />
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-8">
        <div className="mb-8 rounded-[22px] bg-marino p-6 text-crema sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                Mesa Directiva · {roleLabel}
                {president ? " · Acceso Maestro" : ""}
              </span>
              <h1 className="mt-1.5 text-3xl font-extralight text-crema">
                Panel de gobierno de la plataforma
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs font-light leading-relaxed text-crema/75">
                Toda la Mesa Directiva comparte las mismas facultades operativas.{" "}
                {president
                  ? "Como Presidencia, cuentas además con el control exclusivo para integrar, modificar cargos o relevar miembros de la Mesa Directiva."
                  : "Los cambios en la integración de la Mesa Directiva corresponden exclusivamente a la Presidencia."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {ADMIN_TABS.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className="glass-on-navy rounded-full px-4 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/15 hover:text-dorado"
                >
                  {t.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
