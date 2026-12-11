"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TlatocanLogo } from "../brand/TlatocanLogo";
import { SiteHeader } from "./SiteHeader";
import { SlidingPill } from "@/components/motion/MotionPrimitives";
import { getProfileBadgeLabel, type UserProfile } from "@/lib/auth/types";
import { signOutAction } from "@/app/(auth)/actions";

interface AppNavbarProps {
  profile: UserProfile | null;
}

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
        ...(isAdmin ? [{ href: "/admin/miembros", label: "Mesa Directiva" }] : []),
      ];

  const isActive = (href: string) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href.startsWith("/admin") && pathname.startsWith("/admin"));

  return (
    <SiteHeader
      logo={
        <Link
          href={isExternal ? "/mun" : "/dia-a-dia"}
          aria-label="Club de Debate Tlatocan — inicio"
          className="flex items-center transition-opacity hover:opacity-90"
        >
          <TlatocanLogo variant="lockup" size="sm" priority />
        </Link>
      }
      center={navItems.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative rounded-full px-4 py-2 text-sm transition-colors ${
              active
                ? "font-medium text-dorado"
                : "font-light text-crema/85 hover:text-crema"
            }`}
          >
            {active ? (
              <SlidingPill
                layoutId="app-navbar-active-pill"
                className="absolute inset-0 rounded-full border border-crema/12 bg-crema/10"
              />
            ) : null}
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
      actions={
        profile ? (
          <>
            <span
              title={getProfileBadgeLabel(profile)}
              className="hidden max-w-[175px] truncate rounded-full border border-crema/15 bg-crema/6 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.09em] text-dorado sm:inline-block"
            >
              {getProfileBadgeLabel(profile)}
            </span>
            <span className="hidden max-w-[150px] truncate text-sm font-normal text-crema/90 lg:inline-block">
              {profile.full_name}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="cursor-pointer rounded-full border border-crema/20 bg-crema/5 px-3.5 py-1.5 text-xs font-medium text-crema/90 transition-all hover:bg-crema/15 active:scale-[0.98]"
              >
                Salir
              </button>
            </form>
          </>
        ) : (
          <Link
            href="/login"
            className="rounded-full bg-dorado px-4 py-2 text-xs font-medium text-marino transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
          >
            Iniciar sesión
          </Link>
        )
      }
      below={
        <div className="glass-navy flex gap-1 overflow-x-auto rounded-full px-2.5 py-1.5">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                  active
                    ? "bg-dorado font-semibold text-marino"
                    : "text-crema/85 hover:bg-crema/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      }
    />
  );
}
