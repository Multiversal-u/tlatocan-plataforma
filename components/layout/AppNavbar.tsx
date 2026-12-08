"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TlatocanLogo } from "../brand/TlatocanLogo";
import { SiteHeader } from "./SiteHeader";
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

  const isActive = (href: string) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === "/admin/solicitudes" && pathname.startsWith("/admin"));

  return (
    <SiteHeader
      logo={
        <Link
          href={isExternal ? "/mun" : "/dia-a-dia"}
          aria-label="Club de Debate Tlatocan — inicio"
          className="flex items-center"
        >
          <TlatocanLogo variant="lockup" size="md" priority />
        </Link>
      }
      center={navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? "page" : undefined}
          className={`rounded-full px-4 py-2 text-sm transition-colors ${
            isActive(item.href)
              ? "bg-crema/10 font-medium text-dorado"
              : "font-light text-crema/85 hover:text-crema"
          }`}
        >
          {item.label}
        </Link>
      ))}
      actions={
        profile ? (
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
                className="cursor-pointer rounded-full border border-crema/25 px-3.5 py-1.5 text-xs font-medium text-crema/90 transition-colors hover:bg-crema/10"
              >
                Salir
              </button>
            </form>
          </>
        ) : (
          <Link
            href="/login"
            className="rounded-full bg-dorado px-4 py-2 text-xs font-medium text-marino hover:bg-[#d1ae68]"
          >
            Iniciar sesión
          </Link>
        )
      }
      below={
        <div className="border-t border-crema/10 md:hidden">
          <div className="mx-auto flex max-w-[1360px] gap-1 overflow-x-auto px-4 py-2 sm:px-8">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs ${
                  isActive(item.href)
                    ? "bg-dorado font-semibold text-marino"
                    : "text-crema/85 hover:bg-crema/10"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      }
    />
  );
}
