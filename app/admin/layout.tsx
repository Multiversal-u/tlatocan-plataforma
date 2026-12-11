import React from "react";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { AdminNavTabs } from "@/components/admin/AdminNavTabs";
import { getCurrentProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import { getProfileBadgeLabel, isClubPresident } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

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
    <div className="min-h-screen bg-editorial-grid text-marino">
      <AppNavbar profile={profile} />
      <div className="mx-auto max-w-[1360px] px-4 pt-7 pb-12 sm:px-8">
        <div className="stepped-corner-sm bg-navy-architectural mb-8 rounded-[24px] p-6 text-crema shadow-[0_20px_50px_rgba(17,34,66,0.2)] sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                <span className="live-dot" aria-hidden="true" />
                Mesa Directiva · {roleLabel}
                {president ? " · Acceso Maestro" : ""}
              </span>
              <h1 className="mt-2 text-3xl font-extralight tracking-[-0.01em] text-crema">
                Panel de gobierno de la plataforma
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs font-light leading-relaxed text-crema/75">
                Toda la Mesa Directiva comparte las mismas facultades operativas.{" "}
                {president
                  ? "Como Presidencia, cuentas además con el control exclusivo para integrar, modificar cargos o relevar miembros de la Mesa Directiva."
                  : "Los cambios en la integración de la Mesa Directiva corresponden exclusivamente a la Presidencia."}
              </p>
            </div>
            <AdminNavTabs />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
