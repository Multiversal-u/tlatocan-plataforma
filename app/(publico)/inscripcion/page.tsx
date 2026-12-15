"use client";

import React, { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button, Input, PasswordInput, Select, Textarea } from "@/components/ui/Primitives";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { FCA_DEGREES } from "@/lib/validators";
import {
  submitClubApplicationAction,
  type ApplicationActionState,
} from "./actions";

const initialState: ApplicationActionState = {};

export default function InscripcionPage() {
  const [state, formAction, pending] = useActionState(
    submitClubApplicationAction,
    initialState
  );
  const [loadedAt, setLoadedAt] = useState<string>("");

  useEffect(() => {
    setLoadedAt(String(Date.now()));
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-editorial-grid text-marino">
      <SiteHeader
        logo={
          <Link href="/" aria-label="Club de Debate Tlatocan — inicio" className="flex items-center">
            <TlatocanLogo variant="lockup" size="sm" priority />
          </Link>
        }
        actions={
          <Link
            href="/login"
            className="rounded-full border border-crema/25 bg-crema/5 px-4 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/15"
          >
            Ya tengo cuenta
          </Link>
        }
      />

      <main className="mx-auto grid max-w-[1180px] grid-cols-1 gap-12 px-6 pt-10 pb-16 lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
            Inscripción estudiantil · FCA UNAM
          </span>
          <h1 className="mt-3 text-4xl font-extralight leading-tight text-marino">
            Solicitud de ingreso al club
          </h1>
          <div className="mt-4 h-[2px] w-20 bg-dorado" />
          <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
            Registro abierto durante todo el ciclo lectivo para estudiantes vigentes de cualquier
            semestre de la FCA UNAM (incluidas etapas terminales o segunda carrera): Administración,
            Contaduría, Informática y Negocios Internacionales.
          </p>
          <ul className="glass-cream mt-5 space-y-2.5 rounded-[18px] p-5 text-xs leading-relaxed text-marino/80">
            <li>
              <strong className="text-marino">100% gratuito y bisemanal:</strong> dos sesiones
              presenciales de 2 horas (Clínica Metodológica y Laboratorio Deliberativo), acreditable
              en Actividades de Formación Integral.
            </li>
            <li>
              <strong className="text-marino">Sin filtro de experiencia:</strong> dos rutas
              paralelas en el aula (Fundamentos y Profundización), sin sanciones ni bajas
              automáticas por inasistencia.
            </li>
            <li>
              <strong className="text-marino">Apartidismo y confidencialidad:</strong> tus datos son
              de uso estrictamente confidencial de la Mesa Directiva bajo los artículos 2º, 3º y 95
              del Estatuto General y el Código de Ética de la UNAM.
            </li>
          </ul>
          <div className="stepped-corner-sm bg-navy-architectural mt-6 rounded-[18px] p-5 text-crema shadow-[0_14px_34px_rgba(17,34,66,0.18)]">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-dorado">
              ¿Participas como externo en un MUN?
            </p>
            <p className="mt-2 text-sm font-light leading-relaxed text-crema/80">
              No necesitas llenar este formulario. La Mesa Directiva da de alta tu cuenta
              directamente y te entrega tus credenciales de acceso al Modelo.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.06} className="lg:col-span-8">
          <form
            action={formAction}
            className="relative space-y-6 rounded-[24px] border border-marino/12 bg-crema/95 p-6 shadow-[0_18px_48px_rgba(17,34,66,0.06)] sm:p-9"
          >
            {state.error && (
              <div
                role="alert"
                className="rounded-[12px] border border-ladrillo/30 bg-ladrillo/10 px-4 py-3 text-sm font-normal text-ladrillo"
              >
                {state.error}
              </div>
            )}

            {/* Campos antispam silenciosos (honeypot invisible + marca temporal) */}
            <input type="hidden" name="loadedAt" value={loadedAt} />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
            >
              <label htmlFor="website-field">Sitio web</label>
              <input
                id="website-field"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Nombre completo
                </label>
                <Input
                  name="fullName"
                  required
                  placeholder="Apellido paterno, materno y nombre(s)"
                />
                {state.fieldErrors?.fullName && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Número de cuenta UNAM (9 dígitos)
                </label>
                <Input
                  name="accountNumber"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{9}"
                  title="Ingresa exactamente los 9 dígitos de tu número de cuenta UNAM"
                  maxLength={9}
                  placeholder="319000000"
                />
                {state.fieldErrors?.accountNumber && (
                  <p className="mt-1 text-xs text-ladrillo">
                    {state.fieldErrors.accountNumber}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Licenciatura FCA
                </label>
                <Select name="degree" required defaultValue="">
                  <option value="" disabled>
                    Selecciona tu carrera
                  </option>
                  {FCA_DEGREES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
                {state.fieldErrors?.degree && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.degree}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Semestre actual
                </label>
                <Input
                  name="semester"
                  type="number"
                  min={1}
                  max={12}
                  required
                  placeholder="Ej. 4"
                />
                {state.fieldErrors?.semester && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.semester}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Turno
                </label>
                <Select name="shift" required defaultValue="matutino">
                  <option value="matutino">Matutino</option>
                  <option value="vespertino">Vespertino</option>
                  <option value="mixto">Mixto</option>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Correo electrónico personal
                </label>
                <Input
                  name="email"
                  type="email"
                  required
                  placeholder="nombre@correo.com"
                />
                {state.fieldErrors?.email && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Teléfono (WhatsApp / contacto)
                </label>
                <Input
                  name="phone"
                  type="tel"
                  required
                  placeholder="55 1234 5678"
                />
                {state.fieldErrors?.phone && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.phone}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Experiencia previa en debate (opcional)
                </label>
                <Textarea
                  name="priorExperience"
                  rows={3}
                  placeholder="Cuéntanos si has participado en modelos ONU, Parlamento Juvenil o debate académico. No es requisito tener experiencia previa."
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Contraseña (mín. 8 caracteres)
                </label>
                <PasswordInput
                  name="password"
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                  placeholder="••••••••••"
                />
                {state.fieldErrors?.password && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-marino/80">
                  Confirmar contraseña
                </label>
                <PasswordInput
                  name="confirmPassword"
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                  placeholder="••••••••••"
                />
                {state.fieldErrors?.confirmPassword && (
                  <p className="mt-1 text-xs text-ladrillo">
                    {state.fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-marino/12 bg-crema-elevada/70 p-4 text-xs leading-relaxed text-marino/85">
                  <input
                    type="checkbox"
                    name="acceptLegal"
                    required
                    className="mt-0.5 h-4 w-4 shrink-0 accent-marino cursor-pointer"
                  />
                  <span>
                    He leído y acepto el{" "}
                    <Link
                      href="/privacidad"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-marino underline decoration-dorado underline-offset-4"
                    >
                      Aviso de Privacidad
                    </Link>{" "}
                    y los{" "}
                    <Link
                      href="/terminos"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-marino underline decoration-dorado underline-offset-4"
                    >
                      Términos y Condiciones
                    </Link>{" "}
                    del Club de Debate Tlatocan (FCA UNAM).
                  </span>
                </label>
                {state.fieldErrors?.acceptLegal && (
                  <p className="mt-1 text-xs text-ladrillo">{state.fieldErrors.acceptLegal}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-marino/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-normal text-marino/70">
                Tu cuenta permanecerá en estado pendiente hasta la aprobación de la Mesa Directiva.
              </p>
              <Button type="submit" size="lg" disabled={pending}>
                {pending ? "Enviando solicitud..." : "Enviar solicitud"}
              </Button>
            </div>
          </form>
        </Reveal>
      </main>
    </div>
  );
}
