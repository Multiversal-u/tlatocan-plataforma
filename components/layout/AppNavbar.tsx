"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TlatocanLogo } from "../brand/TlatocanLogo";
import type { UserProfile } from "@/lib/auth/types";
import { signOutAction } from "@/app/(auth)/actions";

interface AppNavbarProps {
  profile: UserProfile | null;
}

const LEVEL_LABELS: Record<string, string> = {
  external: "Externo MUN",
  member: "Miembro",
  club_admin: "Mesa Directiva",
  pending: "Pendiente",
  rejected: "Rechazada",
};

export function AppNavbar({ profile }: AppNavbarProps) {
  const pathname = usePathname();
  const level = profile?.account_level ?? "club_admin";
  const isExternal = level === "external";
  const isAdmin = level === "club_admin";

  // Externo MUN tiene ocultos por completo Día a día y Simulaciones cortas
  const navItems = isExternal
    ? [{ href: "/mun", label: "Modo MUN" }]
    : [
        { href: "/dia-a-dia", label: "Día a día" },
        { href: "/simulaciones", label: "Simulaciones cortas" },
        { href: "/mun", label: "Modo MUN" },
        ...(isAdmin ? [{ href: "/admin/solicitudes", label: "Administración" }] : []),
      ];

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-8">
      <nav
        aria-label="Navegación principal"
        className="glass-navy mx-auto flex h-16 max-w-[1360px] items-center justify-between rounded-full px-5 sm:px-6"
      >
        <Link href={isExternal ? "/mun" : "/dia-a-dia"} className="shrink-0">
          <TlatocanLogo variant="reverse-horizontal" size="sm" />
        </Link>

        <div className="hidden items-center gap-2 md:flex">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(`${item.href}/`)) ||
              (item.href === "/admin/solicitudes" && pathname.startsWith("/admin"));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                  active
                    ? "bg-crema/10 font-medium text-dorado"
                    : "font-light text-crema/85 hover:text-crema"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {profile ? (
            <>
              <span className="hidden rounded-full border border-crema/15 bg-crema/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-dorado sm:inline-block">
                {LEVEL_LABELS[level] ?? level}
              </span>
              <span className="hidden max-w-[160px] truncate text-sm font-normal text-crema/90 lg:inline-block">
                {profile.full_name}
              </span>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="rounded-full border border-crema/20 px-3.5 py-1.5 text-xs font-medium text-crema/90 transition-colors hover:bg-crema/10 cursor-pointer"
                >
                  Salir
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-dorado px-4 py-1.5 text-xs font-medium text-marino hover:bg-[#d1ae68]"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </nav>

      {/* Navegación móvil compacta */}
      <div className="mx-auto mt-2 flex max-w-[1360px] flex-wrap justify-center gap-1.5 md:hidden">
        {navItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                active
                  ? "bg-marino text-dorado"
                  : "border border-marino/15 bg-crema-elevada text-marino"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
