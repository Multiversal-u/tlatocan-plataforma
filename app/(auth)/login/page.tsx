"use client";

import React, { useActionState } from "react";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { Button, Input } from "@/components/ui/Primitives";
import { loginAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Panel izquierdo marino institucional (diseño aprobado en Figma) */}
      <aside className="flex flex-col justify-between bg-marino p-8 text-crema sm:p-14 lg:col-span-5">
        <div>
          <Link href="/" className="inline-block">
            <TlatocanLogo variant="reverse-full" size="lg" />
          </Link>
        </div>

        <div className="mt-12 space-y-6">
          <h2 className="text-3xl font-extralight leading-snug text-crema">
            Cada cuenta ve solo lo que le corresponde.
          </h2>
          <p className="max-w-md text-[15px] font-light leading-relaxed text-crema/75">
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
        </div>
      </aside>

      {/* Panel derecho crema con formulario */}
      <main className="flex items-center justify-center bg-crema px-6 py-12 sm:px-14 lg:col-span-7">
        <div className="w-full max-w-[440px]">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/65">
            Acceso
          </span>
          <h1 className="mt-2 text-5xl font-extralight tracking-[-0.02em] text-marino">
            Iniciar sesión
          </h1>

          <form action={formAction} className="mt-9 space-y-5">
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
              <Input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••"
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={pending}>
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
            <p className="font-light leading-relaxed text-marino/75">
              Si participas como externo en un modelo, entra con el correo y la contraseña
              inicial que te proporcionó la Mesa Directiva.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
