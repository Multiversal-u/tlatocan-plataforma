"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";

const APPLE_EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export interface LandingNavLink {
  href: string;
  id: string;
  label: string;
}

const DEFAULT_LINKS: LandingNavLink[] = [
  { href: "#club", id: "club", label: "El club" },
  { href: "#protocolos", id: "protocolos", label: "Protocolos" },
  { href: "#programa", id: "programa", label: "Plan didáctico" },
  { href: "#comites", id: "comites", label: "Comités" },
  { href: "#entrar", id: "entrar", label: "Cómo entrar" },
];

/**
 * Barra superior cápsula flotante de vidrio marino que permanece oculta durante
 * el Hero full-bleed inicial y desciende suavemente cuando el usuario hace scroll
 * hacia el contenido de la página.
 */
export function ScrollRevealHeader({
  heroId = "inicio",
  links = DEFAULT_LINKS,
}: {
  heroId?: string;
  links?: LandingNavLink[];
}) {
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState<string>(links[0]?.id ?? "club");

  useEffect(() => {
    let rafId = 0;

    const evaluateScroll = () => {
      rafId = 0;
      const hero = document.getElementById(heroId);
      const heroHeight = hero ? hero.offsetHeight : window.innerHeight;
      const threshold = Math.max(240, heroHeight * 0.72);
      const y = window.scrollY;

      setVisible(y >= threshold);

      // Determinar sección activa con compensación para la cápsula flotante
      const marker = y + 180;
      let current = links[0]?.id ?? "club";
      for (const item of links) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= marker) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(evaluateScroll);
      }
    };

    evaluateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [heroId, links]);

  const tabIndex = visible ? 0 : -1;

  return (
    <motion.header
      initial={false}
      animate={{
        y: visible ? 0 : -28,
        opacity: visible ? 1 : 0,
      }}
      transition={{ duration: 0.34, ease: APPLE_EASE }}
      aria-hidden={!visible}
      className={`fixed inset-x-0 top-3 z-40 w-full px-3 sm:px-6 lg:px-10 ${
        visible ? "pointer-events-none" : "pointer-events-none select-none"
      }`}
    >
      <div
        className={`glass-navy mx-auto flex h-[64px] max-w-[1340px] items-center justify-between gap-4 rounded-full pl-5 pr-3 sm:pl-6 sm:pr-3.5 ${
          visible ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div className="flex shrink-0 items-center">
          <a
            href={`#${heroId}`}
            tabIndex={tabIndex}
            aria-label="Club de Debate Tlatocan — volver arriba"
            className="flex items-center transition-opacity hover:opacity-90"
          >
            <TlatocanLogo variant="lockup" size="sm" />
          </a>
        </div>

        <nav
          aria-label="Navegación principal"
          className="hidden flex-1 items-center justify-center gap-1 md:flex"
        >
          {links.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.href}
                href={item.href}
                tabIndex={tabIndex}
                aria-current={isActive ? "location" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-crema/10 font-medium text-dorado"
                    : "font-light text-crema/90 hover:bg-crema/8 hover:text-dorado"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/login"
            tabIndex={tabIndex}
            className="rounded-full bg-dorado px-4 py-2 text-xs font-medium text-marino transition-all hover:bg-[#d1ae68] active:scale-[0.98] sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Iniciar sesión
          </Link>
        </div>
      </div>

      {/* Tira móvil compacta que acompaña la cápsula solo al hacer scroll */}
      <div
        className={`mx-auto mt-2 max-w-[1340px] md:hidden ${
          visible ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <nav
          aria-label="Secciones de la página"
          className="glass-navy flex items-center gap-1 overflow-x-auto rounded-full px-2 py-1.5"
        >
          {links.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.href}
                href={item.href}
                tabIndex={tabIndex}
                aria-current={isActive ? "location" : undefined}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-colors ${
                  isActive
                    ? "bg-dorado font-semibold text-marino"
                    : "font-normal text-crema/90 hover:bg-crema/10 hover:text-dorado"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </motion.header>
  );
}
