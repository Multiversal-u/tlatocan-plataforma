"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "tlatocan_cookie_notice_v1";

/**
 * Aviso discreto sobre uso exclusivo de cookies técnicas esenciales de sesión
 * (Supabase Auth) y ausencia de cookies publicitarias o rastreadores de terceros.
 */
export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // Navegador restringe localStorage
    }
  }, []);

  if (!visible) return null;

  const accept = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "ok");
    } catch {
      // Ignorar si no está disponible
    }
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label="Aviso de cookies técnicas"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md sm:left-5 sm:right-auto sm:mx-0"
    >
      <div className="glass-navy rounded-[18px] p-4 text-xs text-crema">
        <p className="font-semibold uppercase tracking-[0.12em] text-dorado">
          Cookies técnicas esenciales
        </p>
        <p className="mt-1.5 font-light leading-relaxed text-crema/85">
          Esta plataforma utiliza únicamente cookies técnicas necesarias para iniciar sesión con
          seguridad. No empleamos cookies publicitarias ni rastreadores de terceros.
        </p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <Link
            href="/privacidad"
            className="text-crema/80 underline decoration-dorado/70 underline-offset-4 hover:text-dorado"
          >
            Ver privacidad
          </Link>
          <button
            type="button"
            onClick={accept}
            className="cursor-pointer rounded-full bg-dorado px-4 py-1.5 text-xs font-semibold text-marino transition-colors hover:bg-[#d1ae68]"
          >
            Entendido
          </button>
        </div>
      </div>
    </aside>
  );
}
