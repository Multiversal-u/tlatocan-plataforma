import React from "react";
import Link from "next/link";
import { requireAuthenticatedProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { listAccessibleCommittees } from "@/lib/mun/queries";
import { SupabaseNotice } from "@/components/ui/Primitives";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/MotionPrimitives";

export const metadata = {
  title: "Modo MUN y Parlamentario · Club de Debate Tlatocan",
};

export default async function MunCommitteesPage() {
  const configured = isSupabaseConfigured();
  const profile = configured ? await requireAuthenticatedProfile() : null;
  const committees = await listAccessibleCommittees(profile);

  return (
    <div className="space-y-8">
      <Reveal>
        <header className="flex flex-col gap-3 border-b border-marino/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/65">
              Módulo 3 · Arquitectura multi-comité aislada
            </p>
            <h1 className="mt-1 text-3xl font-extralight uppercase tracking-[0.06em] text-marino sm:text-4xl">
              Modo MUN y Parlamentario
            </h1>
            <div className="mt-3 h-[2px] w-16 bg-dorado" aria-hidden="true" />
          </div>
          <p className="max-w-md text-sm font-light leading-relaxed text-marino/80">
            Selecciona el comité asignado para consultar handbooks y guías PDF, subir tu entrega o
            acceder a la consola proyectable de Mesa Directiva cuando te corresponda.
          </p>
        </header>
      </Reveal>

      {!configured ? (
        <SupabaseNotice context="Vista previa multi-comité con dos instancias simultáneas independientes: Consejo de Seguridad (Protocolo ONU con veto habilitado) y Cámara de Senadores (Protocolo Parlamentario). Abre la Consola Mesa y la Proyección en dos pestañas para probar la sincronización en vivo." />
      ) : null}

      {committees.length === 0 ? (
        <div className="glass-cream rounded-[22px] p-10 text-center">
          <p className="text-lg font-medium text-marino">
            Aún no tienes comités asignados en este periodo.
          </p>
          <p className="mt-2 text-sm font-light text-marino/75">
            Cuando la Mesa Directiva del Club te asigne como Delegado, Senador o Mesa de Comité,
            aparecerá automáticamente en esta vista.
          </p>
        </div>
      ) : (
        <StaggerGroup className="grid grid-cols-1 gap-6 lg:grid-cols-2" stagger={0.08}>
          {committees.map((committee) => (
            <StaggerItem key={committee.id}>
              <article className="glass-cream flex h-full flex-col justify-between overflow-hidden rounded-[24px] transition-transform duration-200 hover:-translate-y-0.5">
                {/* Encabezado marino institucional del comité con esquina escalonada */}
                <div className="stepped-corner-sm bg-navy-architectural p-6 text-crema">
                  <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                    <span className="inline-flex items-center gap-2 rounded-[8px] bg-dorado px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-marino">
                      {committee.engine === "un" ? "Protocolo ONU" : "Protocolo Parlamentario"}
                      {committee.vetoEnabled ? " · Veto" : ""}
                    </span>
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                      {committee.acronym}
                    </span>
                  </div>

                  <h2 className="mt-4 text-2xl font-extralight tracking-[-0.01em] text-crema">
                    {committee.name}
                  </h2>
                  <p className="mt-2 text-sm font-light leading-relaxed text-crema/75">
                    {committee.description}
                  </p>
                </div>

                {/* Pie editorial con rol del usuario y acciones estrictamente filtradas */}
                <div className="flex flex-col gap-5 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-marino/10 pb-4 text-xs">
                    <div>
                      <span className="uppercase tracking-[0.1em] text-marino/55">Tu rol: </span>
                      <span className="font-semibold text-marino">{committee.roleLabel}</span>
                      {committee.delegationName ? (
                        <span className="text-marino/75"> · {committee.delegationName}</span>
                      ) : null}
                    </div>
                    <span className="text-marino/60">
                      {committee.topicCount} {committee.topicCount === 1 ? "tópico" : "tópicos"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/mun/${committee.slug}`}
                      className="rounded-[12px] bg-marino px-4 py-2.5 text-xs font-medium text-crema transition-colors hover:bg-marino-elevado"
                    >
                      Entrar al comité
                    </Link>

                    <Link
                      href={`/mun/${committee.slug}/documentos`}
                      className="rounded-[12px] border border-marino/20 bg-crema/80 px-4 py-2.5 text-xs font-medium text-marino transition-colors hover:border-marino"
                    >
                      Documentos PDF
                    </Link>

                    {committee.canOperateMesa ? (
                      <Link
                        href={`/mun/${committee.slug}/mesa`}
                        className="rounded-[12px] bg-dorado px-4 py-2.5 text-xs font-semibold text-marino transition-colors hover:bg-[#d1ae68]"
                      >
                        Sesiones · Consola Mesa
                      </Link>
                    ) : null}

                    <Link
                      href={`/mun/${committee.slug}/proyeccion`}
                      className="rounded-[12px] border border-marino/20 px-4 py-2.5 text-xs font-medium text-marino transition-colors hover:bg-marino/5"
                    >
                      Proyección ↗
                    </Link>
                  </div>
                </div>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      )}
    </div>
  );
}
