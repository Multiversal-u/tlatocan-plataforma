"use client";

import React, { useActionState } from "react";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button, PasswordInput } from "@/components/ui/Primitives";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { changePasswordAction, signOutAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export default function CambiarContrasenaPage() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    initialState
  );

  return (
    <div className="flex min-h-screen flex-col bg-editorial-grid text-marino">
      <SiteHeader
        logo={
          <Link href="/" aria-label="Club de Debate Tlatocan — inicio" className="flex items-center">
            <TlatocanLogo variant="lockup" size="sm" priority />
          </Link>
        }
        actions={
          <form action={signOutAction}>
            <button
              type="submit"
              className="cursor-pointer rounded-full border border-crema/25 bg-crema/5 px-4 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/15"
            >
              Cerrar sesión
            </button>
          </form>
        }
      />

      <main className="mx-auto flex w-full max-w-[500px] flex-1 flex-col justify-center px-6 py-12">
        <Reveal className="rounded-[24px] border border-marino/12 bg-crema/95 p-7 shadow-[0_18px_50px_rgba(17,34,66,0.07)] sm:p-10">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
            Seguridad de cuenta
          </span>
          <h1 className="mt-2 text-3xl font-extralight text-marino sm:text-4xl">
            Actualiza tu contraseña
          </h1>
          <div className="mt-3 h-[2px] w-16 bg-dorado" aria-hidden="true" />
          <p className="mt-4 text-sm font-light leading-relaxed text-marino/80">
            Tu cuenta tiene activa una contraseña temporal generada por la Mesa Directiva. Elige
            una nueva contraseña personal (distinta a la temporal) para acceder a la plataforma.
          </p>

          <form action={formAction} className="mt-7 space-y-5">
            {state.error && (
              <div
                role="alert"
                className="rounded-[12px] border border-ladrillo/30 bg-ladrillo/10 px-4 py-3 text-sm text-ladrillo"
              >
                {state.error}
              </div>
            )}

            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80"
              >
                Nueva contraseña (mín. 8 caracteres)
              </label>
              <PasswordInput
                id="new-password"
                name="password"
                minLength={8}
                maxLength={72}
                required
                autoComplete="new-password"
                placeholder="••••••••••"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80"
              >
                Confirmar contraseña
              </label>
              <PasswordInput
                id="confirm-password"
                name="confirm"
                minLength={8}
                maxLength={72}
                required
                autoComplete="new-password"
                placeholder="••••••••••"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full shadow-[0_8px_22px_rgba(197,160,89,0.28)]"
              disabled={pending}
            >
              {pending ? "Guardando..." : "Guardar y continuar"}
            </Button>
          </form>
        </Reveal>
      </main>
    </div>
  );
}
