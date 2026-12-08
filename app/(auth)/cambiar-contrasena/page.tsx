"use client";

import React, { useActionState } from "react";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { Button, Input } from "@/components/ui/Primitives";
import { changePasswordAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export default function CambiarContrasenaPage() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    initialState
  );

  return (
    <div className="flex min-h-screen flex-col bg-crema text-marino">
      <header className="bg-marino py-5">
        <div className="mx-auto max-w-[960px] px-6">
          <TlatocanLogo variant="reverse-horizontal" size="sm" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-6 py-14">
        <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/65">
          Primer inicio de sesión
        </span>
        <h1 className="mt-2 text-4xl font-extralight text-marino">
          Actualiza tu contraseña
        </h1>
        <p className="mt-3 text-sm font-light leading-relaxed text-marino/80">
          La Mesa Directiva generó una contraseña temporal para tu cuenta. Elige una nueva
          contraseña personal para entrar a tu comité.
        </p>

        <form action={formAction} className="mt-8 space-y-5">
          {state.error && (
            <div className="rounded-[12px] border border-ladrillo/30 bg-ladrillo/10 px-4 py-3 text-sm text-ladrillo">
              {state.error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em]">
              Nueva contraseña (mín. 8 caracteres)
            </label>
            <Input name="password" type="password" minLength={8} required />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em]">
              Confirmar contraseña
            </label>
            <Input name="confirm" type="password" minLength={8} required />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Guardando..." : "Guardar y continuar"}
          </Button>
        </form>
      </main>
    </div>
  );
}
