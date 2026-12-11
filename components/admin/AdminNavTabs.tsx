"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SlidingPill } from "@/components/motion/MotionPrimitives";

const ADMIN_TABS = [
  { href: "/admin/miembros", label: "Miembros y KPIs" },
  { href: "/admin/solicitudes", label: "Solicitudes al club" },
  { href: "/admin/externos", label: "Externos MUN" },
  { href: "/admin/comites", label: "Comités MUN y Parlamentario" },
  { href: "/admin/archivo", label: "Bóveda y oficios" },
  { href: "/dia-a-dia", label: "Gestión Día a día" },
  { href: "/dia-a-dia/pase-de-lista", label: "Pase de lista" },
];

export function AdminNavTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Secciones de gobierno" className="flex flex-wrap gap-2">
      {ADMIN_TABS.map((t) => {
        const active =
          pathname === t.href ||
          (t.href.startsWith("/admin/") && pathname.startsWith(`${t.href}/`));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`relative rounded-full px-4 py-2 text-xs font-medium transition-colors ${
              active
                ? "text-marino"
                : "glass-on-navy text-crema hover:bg-crema/15 hover:text-dorado"
            }`}
          >
            {active ? (
              <SlidingPill
                layoutId="admin-active-tab-pill"
                className="absolute inset-0 rounded-full bg-dorado shadow-[0_6px_16px_rgba(197,160,89,0.28)]"
              />
            ) : null}
            <span className="relative z-10">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
