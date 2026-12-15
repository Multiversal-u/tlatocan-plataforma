"use client";

import React, { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { Button, Input, PasswordInput } from "@/components/ui/Primitives";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { loginAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

function LoginQueryContext() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const registered = params.get("registered") === "1";
  const passwordUpdated = params.get("passwordUpdated") === "1";

  return (
    <>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {registered ? (
        <div
          role="status"
          className="rounded-[12px] border border-dorado/45 bg-dorado/12 px-4 py-3 text-sm text-marino"
        >
          Recibimos tu solicitud de ingreso. Inicia sesión con tu correo y contraseña para
          consultar el estado de revisión.
        </div>
      ) : null}
      {passwordUpdated ? (
        <div
          role="status"
          className="rounded-[12px] border border-dorado/45 bg-dorado/12 px-4 py-3 text-sm text-marino"
        >
          Tu contraseña se actualizó correctamente. Inicia sesión con tu nueva contraseña.
        </div>
      ) : null}
    </>
  );
}

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Panel izquierdo marino institucional con profundidad arquitectónica (Figma 7:10) */}
      <aside className="bg-navy-architectural relative flex flex-col justify-between overflow-hidden p-8 text-crema sm:p-14 lg:col-span-5">
        <Reveal>
          <Link href="/" className="inline-block transition-opacity hover:opacity-90">
            <TlatocanLogo variant="reverse-full" size="lg" priority />
          </Link>
        </Reveal>

        <Reveal delay={0.08} className="mt-12 space-y-6">
          <div className="h-[2px] w-14 bg-dorado" aria-hidden="true" />
          <h2 className="text-3xl font-extralight leading-snug text-crema sm:text-[34px]">
            Cada cuenta ve solo lo que le corresponde.
          </h2>
          <p className="max-w-md text-[15px] font-light leading-relaxed text-crema/80">
            Día a día, simulaciones y Modo MUN para miembros del club. Modo MUN
            únicamente para quienes participan como externos en un modelo.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            {["Miembro", "Mesa Directiva", "Externo MUN"].map((tag) => (
              <span
                key={tag}
                className="glass-on-navy rounded-full px-4 py-1.5 text-xs font-normal text-crema"
              >
                {tag}
              </span>
            ))}
          </div>
        </Reveal>
      </aside>

      {/* Panel derecho crema editorial con formulario (Figma 7:26) */}
      <main className="bg-editorial-grid flex items-center justify-center px-6 py-12 sm:px-14 lg:col-span-7">
        <Reveal className="w-full max-w-[460px] rounded-[24px] border border-marino/10 bg-crema/92 p-7 shadow-[0_18px_50px_rgba(17,34,66,0.07)] backdrop-blur-md sm:p-10">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
            Acceso
          </span>
          <h1 className="mt-2 text-4xl font-extralight tracking-[-0.02em] text-marino sm:text-5xl">
            Iniciar sesión
          </h1>
          <div className="mt-3.5 h-[2px] w-16 bg-dorado" aria-hidden="true" />

          <form action={formAction} className="mt-8 space-y-5">
            <Suspense fallback={null}>
              <LoginQueryContext />
            </Suspense>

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
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-medium text-marino"
              >
                Correo electrónico
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nombre@correo.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-medium text-marino"
              >
                Contraseña
              </label>
              <PasswordInput
                id="password"
                name="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full shadow-[0_8px_22px_rgba(197,160,89,0.28)]"
              disabled={pending}
            >
              {pending ? "Verificando acceso..." : "Entrar"}
            </Button>
          </form>

          <div className="mt-8 space-y-2.5 border-t border-marino/10 pt-6 text-sm">
            <p className="font-normal text-marino">
              ¿Aún no eres miembro?{" "}
              <Link
                href="/inscripcion"
                className="font-medium underline decoration-dorado decoration-2 underline-offset-4"
              >
                Inscríbete al club.
              </Link>
            </p>
            <p className="font-light leading-relaxed text-marino/80">
              ¿Olvidaste tu contraseña o no puedes entrar? Solicita a la{" "}
              <strong className="font-medium text-marino">Mesa Directiva</strong> una contraseña
              temporal desde el padrón del club.
            </p>
            <p className="font-light leading-relaxed text-marino/75">
              Si participas como externo en un modelo, entra con el correo y la contraseña
              inicial que te proporcionó la Mesa Directiva.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs text-marino/75">
              <Link href="/privacidad" className="underline underline-offset-4 hover:text-marino">
                Aviso de Privacidad
              </Link>
              <Link href="/terminos" className="underline underline-offset-4 hover:text-marino">
                Términos y Condiciones
              </Link>
            </div>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
