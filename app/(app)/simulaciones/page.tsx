import React from "react";
import { requireInternalProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PrecisionStopwatch } from "@/components/simulaciones/PrecisionStopwatch";
import { SupabaseNotice } from "@/components/ui/Primitives";

export const metadata = {
  title: "Simulaciones cortas · Club de Debate Tlatocan",
};

export default async function SimulacionesPage() {
  const configured = isSupabaseConfigured();
  if (configured) {
    await requireInternalProfile();
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 border-b border-marino/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/65">
            Módulo 2 · Práctica en aula (Solo miembros internos)
          </p>
          <h1 className="mt-1 text-3xl font-extralight uppercase tracking-[0.06em] text-marino sm:text-4xl">
            Simulaciones cortas
          </h1>
          <div className="mt-3 h-[2px] w-16 bg-dorado" aria-hidden="true" />
        </div>
        <p className="max-w-md text-sm font-light leading-relaxed text-marino/80">
          Espacio minimalista para ejercicios de oratoria, refutación rápida y defensa de postura
          durante las sesiones semanales en la FCA.
        </p>
      </header>

      {!configured ? (
        <SupabaseNotice context="Vista interactiva local: el cronómetro funciona completamente en el navegador con reloj monotónico y alerta acústica Web Audio. Al conectar Supabase, esta ruta queda bloqueada automáticamente para cuentas Externo MUN." />
      ) : null}

      <PrecisionStopwatch />
    </div>
  );
}
