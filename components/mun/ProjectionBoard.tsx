"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  getBroadcastChannelName,
  getEngineLabel,
  type CommitteeDTO,
  type CommitteeLivePayload,
} from "@/lib/mun/demo";

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface ProjectionBoardProps {
  configured: boolean;
  committee: CommitteeDTO;
  initialPayload: CommitteeLivePayload | null;
}

export function ProjectionBoard({
  configured,
  committee,
  initialPayload,
}: ProjectionBoardProps) {
  const isParliament = committee.engine === "plenary";

  const [state, setState] = useState<CommitteeLivePayload>(
    initialPayload ?? {
      committeeSlug: committee.slug,
      committeeName: committee.name,
      acronym: committee.acronym,
      engine: committee.engine,
      sessionNumber: 1,
      activeTopicTitle: committee.topics[0]?.title ?? committee.description,
      phaseLabel: isParliament
        ? "1. Inicio de la sesión · Juramento e Himno Nacional"
        : "Sesión en espera de apertura por la Mesa",
      currentSpeakerName: null,
      currentSpeakerBadge: null,
      timerDurationSec: 120,
      timerRemainingSec: 120,
      timerRunning: false,
      timerUrgent: false,
      upcomingSpeakers: [],
      quorum: {
        presentTotal: 0,
        presentVoting: 0,
        quorumRequired: Math.floor(committee.delegations.length / 2) + 1,
        hasQuorum: false,
        qualifiedTwoThirds: isParliament
          ? Math.ceil((3 * committee.delegations.length) / 4)
          : Math.ceil((2 * committee.delegations.length) / 3),
        qualifiedLabel: isParliament ? "3/4" : "2/3",
        simpleRequired: isParliament
          ? Math.floor(committee.delegations.length / 2) + 1
          : null,
        absoluteHalfPlusOne: Math.floor(committee.delegations.length / 2) + 1,
      },
      activeCaucus: null,
      activeMotionInterrupt: null,
      activeIllustration: null,
      activeVote: null,
      updatedAt: new Date().toISOString(),
    }
  );

  // Sincronización inmediata entre pestañas locales vía BroadcastChannel
  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(getBroadcastChannelName(committee.slug));
    channel.onmessage = (event) => {
      if (event.data && event.data.committeeSlug === committee.slug) {
        setState(event.data as CommitteeLivePayload);
      }
    };
    return () => channel.close();
  }, [committee.slug]);

  // Suscripción Supabase Realtime a committee_state cuando hay backend configurado
  useEffect(() => {
    if (!configured) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`committee-state-${committee.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "committee_state",
          filter: `committee_id=eq.${committee.id}`,
        },
        (payload) => {
          const row = payload.new as { payload?: CommitteeLivePayload } | null;
          if (row?.payload) {
            setState(row.payload);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, committee.id]);

  const progressPct =
    state.timerDurationSec > 0
      ? Math.max(0, Math.min(100, (state.timerRemainingSec / state.timerDurationSec) * 100))
      : 0;

  const isParl = state.engine === "plenary";
  const qualifiedLabel = state.quorum.qualifiedLabel ?? (isParl ? "3/4" : "2/3");

  return (
    <div className="min-h-[calc(100vh-5rem)] rounded-[28px] bg-marino p-6 text-crema shadow-[0_28px_70px_rgba(17,34,66,0.35)] sm:p-10 flex flex-col justify-between gap-8">
      {/* Barra superior en vidrio esmerilado marino con logo claro */}
      <header className="glass-on-navy flex flex-wrap items-center justify-between gap-4 rounded-[20px] px-6 py-4">
        <div className="flex items-center gap-4">
          <TlatocanLogo variant="reverse-horizontal" size="sm" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado">
                {state.acronym} · Sesión {state.sessionNumber}
              </span>
              <span className="rounded-full border border-crema/20 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.1em] text-crema/80">
                {getEngineLabel(state.engine)}
              </span>
            </div>
            <h1 className="mt-0.5 text-lg font-light uppercase tracking-[0.05em] text-crema sm:text-xl">
              {state.committeeName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-xs font-light text-crema/70 md:inline">
            {state.phaseLabel}
          </span>
          <Link
            href={`/mun/${committee.slug}`}
            className="rounded-full border border-crema/25 px-3.5 py-1.5 text-xs text-crema/85 hover:bg-crema/10"
          >
            Salir de proyección
          </Link>
        </div>
      </header>

      {/* Banner de Moción en Curso (interrupción parlamentaria) */}
      {state.activeMotionInterrupt ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-dorado/60 bg-dorado/15 px-6 py-4 text-crema">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-dorado">
              Moción parlamentaria en atención (orador en pausa)
            </p>
            <p className="mt-0.5 text-lg font-medium text-crema">
              {state.activeMotionInterrupt.label} ·{" "}
              <span className="text-dorado">{state.activeMotionInterrupt.proposer}</span>
            </p>
            {state.activeMotionInterrupt.note ? (
              <p className="mt-0.5 text-xs text-crema/80">{state.activeMotionInterrupt.note}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Cuerpo principal asimétrico (8 columnas orador/reloj + 4 columnas métricas/votación) */}
      <div className="grid flex-1 grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <section className="space-y-8 lg:col-span-8">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado">
                {isParl ? "Iniciativa / Tema en discusión" : "Tópico en discusión"}
              </p>
              {state.historicalCutoff ? (
                <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                  Corte histórico: {state.historicalCutoff}
                </span>
              ) : null}
              {state.electronicDevicesAuthorized ? (
                <span className="rounded-full border border-crema/25 bg-crema/10 px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-crema">
                  Dispositivos autorizados para redacción
                </span>
              ) : null}
              {state.sessionStatus === "suspended" ? (
                <span className="rounded-full border border-dorado/50 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                  {isParl
                    ? "Moción de Suspensión · Pausa temporal"
                    : "Sesión pospuesta · Espacio no protocolario"}
                </span>
              ) : state.sessionStatus === "closed" ? (
                <span className="rounded-full bg-ladrillo px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-crema">
                  {isParl ? "Sesión clausurada" : "Sesión cerrada"}
                </span>
              ) : null}
            </div>
            <p className="text-base font-light text-crema/85 sm:text-lg">
              {state.activeTopicTitle}
            </p>
          </div>

          {/* Moción de Ilustración proyectada (Parlamentario) */}
          {state.activeIllustration ? (
            <div className="rounded-[24px] border border-dorado/45 bg-marino-elevado p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado">
                  Moción de Ilustración · Proyección en el foro
                </p>
                <span className="text-xs text-crema/75">
                  Presenta: <strong>{state.activeIllustration.presenter}</strong>
                </span>
              </div>
              <p className="text-lg font-medium text-crema">{state.activeIllustration.title}</p>
              {state.activeIllustration.imageUrl ? (
                <div className="overflow-hidden rounded-[16px] border border-crema/15 bg-marino/80 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={state.activeIllustration.imageUrl}
                    alt={state.activeIllustration.title}
                    className="mx-auto max-h-[380px] w-auto rounded-[10px] object-contain"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Orador actual + Reloj monumental */}
          <div className="rounded-[24px] border border-crema/12 bg-marino-elevado/65 p-8 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-crema/60">
                {state.activeCaucus
                  ? `${state.activeCaucus.label} · ${state.activeCaucus.topic}`
                  : isParl
                    ? `En tribuna · ${state.phaseLabel}`
                    : "En uso de la palabra"}
              </p>
              {state.currentSpeakerBadge ? (
                <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold text-dorado">
                  {state.currentSpeakerBadge}
                </span>
              ) : null}
            </div>

            <p className="mt-3 text-3xl font-light uppercase tracking-[0.04em] text-crema sm:text-5xl">
              {state.currentSpeakerName ??
                (isParl ? "Tribuna en espera de legislador" : "Lista de oradores en espera")}
            </p>

            <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
              <span
                className={`tabular-nums text-[78px] font-light leading-none tracking-[0.03em] sm:text-[112px] ${
                  state.timerUrgent ? "text-ladrillo-suave" : "text-crema"
                }`}
              >
                {formatClock(state.timerRemainingSec)}
              </span>
              <span className="pb-3 text-xs uppercase tracking-[0.16em] text-crema/60">
                {state.timerRunning
                  ? state.timerUrgent
                    ? "Últimos segundos"
                    : "Tiempo corriendo"
                  : "En pausa"}
              </span>
            </div>

            {/* Barra de progreso dorada / ladrillo suave */}
            <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-crema/12">
              <div
                className={`h-full transition-all duration-200 ${
                  state.timerUrgent ? "bg-ladrillo-suave" : "bg-dorado"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Próximos oradores */}
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-crema/60">
              {isParl ? "Siguientes senadores en turno" : "Siguientes en la lista de oradores"}
            </p>
            {state.upcomingSpeakers.length === 0 ? (
              <p className="text-sm font-light text-crema/55">
                {isParl ? "Sin legisladores en turno." : "Sin delegaciones en cola."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {state.upcomingSpeakers.slice(0, 6).map((name, idx) => (
                  <span
                    key={`${name}-${idx}`}
                    className="glass-on-navy rounded-full px-4 py-2 text-xs font-medium text-crema"
                  >
                    <span className="mr-2 text-dorado">{idx + 1}.</span>
                    {name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Columna derecha: Quórum, Mayorías y Votación / Dictamen en vivo */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="glass-on-navy rounded-[22px] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                Quórum y Mayorías
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  state.quorum.hasQuorum
                    ? "bg-dorado text-marino"
                    : "border border-ladrillo-suave/50 text-ladrillo-suave"
                }`}
              >
                {state.quorum.hasQuorum ? "Quórum alcanzado" : "Sin quórum"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[14px] border border-crema/10 bg-marino/50 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-crema/60">
                  {isParl ? "Senadores presentes" : "Presentes"}
                </p>
                <p className="tabular-nums mt-1 text-3xl font-light text-crema">
                  {state.quorum.presentTotal}
                </p>
                <p className="text-[11px] text-crema/55">
                  Quórum: {state.quorum.quorumRequired}
                </p>
              </div>
              <div className="rounded-[14px] border border-crema/10 bg-marino/50 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-crema/60">
                  {isParl ? "Simple (50%+1)" : "Con voto"}
                </p>
                <p className="tabular-nums mt-1 text-3xl font-light text-crema">
                  {isParl
                    ? state.quorum.simpleRequired ?? state.quorum.absoluteHalfPlusOne
                    : state.quorum.presentVoting}
                </p>
                <p className="text-[11px] text-crema/55">
                  {isParl ? "Mitad + 1 presentes" : "Simple: A favor > En contra"}
                </p>
              </div>
              <div className="rounded-[14px] border border-crema/10 bg-marino/50 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-crema/60">
                  Calificada ({qualifiedLabel})
                </p>
                <p className="tabular-nums mt-1 text-2xl font-medium text-dorado">
                  {state.quorum.qualifiedTwoThirds}
                </p>
                {isParl ? (
                  <p className="text-[10px] text-crema/55">Obligatoria en Desafuero</p>
                ) : null}
              </div>
              <div className="rounded-[14px] border border-crema/10 bg-marino/50 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-crema/60">
                  {isParl ? "Con voto" : "Absoluta (50%+1)"}
                </p>
                <p className="tabular-nums mt-1 text-2xl font-medium text-crema">
                  {isParl ? state.quorum.presentVoting : state.quorum.absoluteHalfPlusOne}
                </p>
              </div>
            </div>
          </div>

          {/* Tarjeta de votación / dictamen en vivo */}
          {state.activeVote ? (
            <div className="rounded-[22px] border border-dorado/40 bg-marino-elevado p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  {state.activeVote.mode === "economic"
                    ? "Votación Económica (Mano alzada)"
                    : `Votación Nominal · Ronda ${state.activeVote.roundNo}`}
                </p>
                <span className="text-[11px] text-crema/70">
                  {state.activeVote.majorityLabel}
                </span>
              </div>

              <p className="text-sm font-medium text-crema">{state.activeVote.title}</p>

              {state.activeVote.currentVoterName && state.activeVote.result === "open" ? (
                <div className="rounded-[12px] border border-dorado/40 bg-dorado/15 px-4 py-2.5 text-xs text-dorado">
                  Turno alfabético: <strong>{state.activeVote.currentVoterName}</strong>
                </div>
              ) : null}

              {/* En votación económica parlamentaria a mano alzada no se muestran ceros artificiales */}
              {state.activeVote.isEconomicHandRaise ? (
                <div className="rounded-[14px] border border-crema/15 bg-marino/60 p-4 text-center text-xs text-crema/80">
                  {state.activeVote.result === "open"
                    ? "Votación económica en curso a mano alzada (A favor / En contra). Esperando dictamen de la Presidencia."
                    : "Votación resuelta de forma económica a mano alzada."}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-[14px] bg-dorado p-3 text-marino">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em]">✓ A favor</p>
                    <p className="tabular-nums mt-1 text-3xl font-semibold">
                      {state.activeVote.votesFor}
                    </p>
                  </div>
                  <div className="rounded-[14px] border-2 border-crema/45 bg-marino p-3 text-crema">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em]">✕ En contra</p>
                    <p className="tabular-nums mt-1 text-3xl font-semibold">
                      {state.activeVote.votesAgainst}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-dashed border-crema/35 bg-marino/50 p-3 text-crema/85">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em]">○ Abst.</p>
                    <p className="tabular-nums mt-1 text-3xl font-light">
                      {state.activeVote.votesAbstain}
                    </p>
                  </div>
                </div>
              )}

              {state.activeVote.abstentionsExceededHalf ? (
                <div className="rounded-[10px] border border-ladrillo-suave/40 bg-ladrillo/20 px-3 py-2 text-[11px] text-ladrillo-suave">
                  Aviso ONU: las abstenciones superan el 50% de los posibles votos.
                </div>
              ) : null}

              {state.activeVote.result !== "open" ? (
                <div
                  className={`rounded-[12px] px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em] ${
                    state.activeVote.result === "approved"
                      ? "bg-dorado text-marino"
                      : "bg-ladrillo text-crema"
                  }`}
                >
                  {state.activeVote.result === "vetoed"
                    ? `Vetado por: ${state.activeVote.vetoedBy.join(", ")}`
                    : isParl
                      ? state.activeVote.result === "approved"
                        ? "Dictamen de Presidencia: Aprobada"
                        : "Dictamen de Presidencia: Rechazada"
                      : state.activeVote.result === "approved"
                        ? "Aprobado"
                        : "Rechazado"}
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
