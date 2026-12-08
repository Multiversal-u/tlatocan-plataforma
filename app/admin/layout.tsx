import React from "react";
import Link from "next/link";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { getCurrentProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const ADMIN_TABS = [
  { href: "/admin/solicitudes", label: "Solicitudes al club" },
  { href: "/admin/externos", label: "Externos MUN" },
  { href: "/admin/comites", label: "Comités MUN y Plenario" },
  { href: "/admin/archivo", label: "Archivo y oficios" },
  { href: "/dia-a-dia", label: "Gestión Día a día" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const profile = configured ? await requireClubAdminProfile() : await getCurrentProfile();

  return (
    <div className="min-h-screen bg-crema text-marino">
      <AppNavbar profile={profile} />
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-8">
        <div className="mb-8 rounded-[22px] bg-marino p-6 text-crema sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                Administración General · Mesa Directiva del Club
              </span>
              <h1 className="mt-1.5 text-3xl font-extralight text-crema">
                Panel de gobierno de la plataforma
              </h1>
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
