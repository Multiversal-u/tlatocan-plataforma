"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SpiralTimerRing } from "@/components/brand/SpiralTimerRing";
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
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && boardRef.current) {
        await boardRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Navegador no permite fullscreen sin gesto o está bloqueado
    }
  };

  const progressRatio =
    state.timerDurationSec > 0
      ? Math.max(0, Math.min(1, state.timerRemainingSec / state.timerDurationSec))
      : 0;
  const progressPct = progressRatio * 100;

  const isParl = state.engine === "plenary";
  const qualifiedLabel = state.quorum.qualifiedLabel ?? (isParl ? "3/4" : "2/3");
  const totalSeats = committee.delegations.length;
  const absentCount = Math.max(0, totalSeats - state.quorum.presentTotal);

  return (
    <div
      ref={boardRef}
      className={`bg-navy-architectural flex flex-col justify-between gap-7 text-crema shadow-[0_28px_70px_rgba(17,34,66,0.38)] ${
        isFullscreen
          ? "min-h-screen p-8 sm:p-10"
          : "min-h-[calc(100vh-6.5rem)] rounded-[28px] p-5 sm:p-8"
      }`}
    >
      {/* Cabecera cápsula en vidrio esmerilado marino (Figma 7:43) */}
      <header className="glass-on-navy flex flex-wrap items-center justify-between gap-4 rounded-full px-5 py-3 sm:px-7">
        <div className="flex items-center gap-3">
          <TlatocanLogo variant="lockup" size="sm" priority />
        </div>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-normal text-crema sm:text-[15px]">
            {state.committeeName} · <span className="text-dorado">{state.acronym}</span>
          </p>
          <p className="truncate text-xs font-light text-crema/70">
            Sesión {state.sessionNumber} · {getEngineLabel(state.engine)} · {state.activeTopicTitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-dorado lg:inline-flex">
            <span className="live-dot" aria-hidden="true" />
            Vista de proyección
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="cursor-pointer rounded-full border border-crema/20 bg-crema/5 px-3 py-1.5 text-[11px] font-medium text-crema/85 transition-colors hover:bg-crema/15"
          >
            {isFullscreen ? "Ventana" : "Pantalla completa"}
          </button>
          <Link
            href={`/mun/${committee.slug}`}
            className="rounded-full border border-crema/20 px-3 py-1.5 text-[11px] font-medium text-crema/85 transition-colors hover:bg-crema/15"
          >
            Salir
          </Link>
        </div>
      </header>

      {/* Banner de Moción en Curso (interrupción parlamentaria) */}
      {state.activeMotionInterrupt ? (
        <div className="glass-on-navy flex flex-wrap items-center justify-between gap-3 rounded-[18px] border-dorado/60 bg-dorado/15 px-6 py-4 text-crema">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-dorado">
              Moción parlamentaria en atención · orador en pausa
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

      {/* Cuerpo principal asimétrico 8 / 4 (Figma 7:55) */}
      <div className="grid flex-1 grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* ZONA ORADOR (Figma 7:56 — limpio sobre marino profundo, sin caja pesada) */}
        <section className="flex flex-col justify-center space-y-6 px-2 pt-2 lg:col-span-8 lg:px-5">
          {/* Etiqueta de estado + señales */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.16em] text-dorado">
              <span className="live-dot" aria-hidden="true" />
              {state.activeCaucus
                ? `${state.activeCaucus.label} · ${state.activeCaucus.topic}`
                : isParl
                  ? `En tribuna · ${state.phaseLabel}`
                  : `En el uso de la palabra · ${state.phaseLabel}`}
            </span>
            {state.currentSpeakerBadge ? (
              <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold text-dorado">
                {state.currentSpeakerBadge}
              </span>
            ) : null}
            {state.historicalCutoff ? (
              <span className="rounded-full border border-crema/20 bg-crema/8 px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-crema/85">
                Corte histórico: {state.historicalCutoff}
              </span>
            ) : null}
            {state.electronicDevicesAuthorized ? (
              <span className="rounded-full border border-crema/20 bg-crema/8 px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-crema">
                Dispositivos autorizados
              </span>
            ) : null}
            {state.sessionStatus === "suspended" ? (
              <span className="rounded-full border border-dorado/50 bg-dorado/15 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                {isParl ? "Moción de Suspensión" : "Sesión pospuesta"}
              </span>
            ) : state.sessionStatus === "closed" ? (
              <span className="rounded-full bg-ladrillo px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-crema">
                {isParl ? "Sesión clausurada" : "Sesión cerrada"}
              </span>
            ) : null}
          </div>

          {/* Moción de Ilustración proyectada (Parlamentario) */}
          {state.activeIllustration ? (
            <div className="glass-on-navy rounded-[22px] border-dorado/45 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado">
                  Moción de Ilustración · Proyección en el foro
                </p>
                <span className="text-xs text-crema/75">
                  Presenta: <strong>{state.activeIllustration.presenter}</strong>
                </span>
              </div>
              <p className="text-xl font-light text-crema">{state.activeIllustration.title}</p>
              {state.activeIllustration.imageUrl ? (
                <div className="overflow-hidden rounded-[16px] border border-crema/15 bg-marino/70 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={state.activeIllustration.imageUrl}
                    alt={state.activeIllustration.title}
                    className="mx-auto max-h-[360px] w-auto rounded-[10px] object-contain"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Nombre monumental del orador (Figma 7:60 — Montserrat Thin) */}
          <h1 className="text-[clamp(2.8rem,7.6vw,6.8rem)] font-thin leading-[1.02] tracking-[-0.03em] text-crema">
            {state.currentSpeakerName ??
              (isParl ? "Tribuna en espera" : "En espera de orador")}
          </h1>

          {/* Cronómetro monumental + Anillo espiral de actividad (Figma 7:61) */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-9">
            <div className="flex items-baseline gap-5">
              <span
                className={`tabular-nums text-[clamp(4.2rem,9.2vw,8rem)] font-extralight leading-none tracking-[0.02em] ${
                  state.timerUrgent ? "text-ladrillo-suave" : "text-crema"
                }`}
              >
                {formatClock(state.timerRemainingSec)}
              </span>
              <span className="tabular-nums text-xl font-extralight text-crema/65 sm:text-3xl">
                de {formatClock(state.timerDurationSec)}
              </span>
            </div>

            <div className="hidden sm:block">
              <SpiralTimerRing
                progress={progressRatio}
                isUrgent={state.timerUrgent}
                isRunning={state.timerRunning}
                size={96}
              >
                <span
                  className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
                    state.timerUrgent ? "text-ladrillo-suave" : "text-dorado"
                  }`}
                >
                  {state.timerRunning ? "Activo" : "Pausa"}
                </span>
              </SpiralTimerRing>
            </div>
          </div>

          {/* Barra de progreso fina 6px (Figma 8:14) */}
          <div className="h-[6px] w-full overflow-hidden rounded-full bg-crema/14">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                state.timerUrgent ? "bg-ladrillo-suave" : "bg-dorado"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Siguientes turnos en chips de vidrio numerados (Figma 7:66) */}
          <div className="space-y-3 pt-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-crema/65">
              {isParl ? "Siguientes senadores" : "Siguientes"}
            </p>
            {state.upcomingSpeakers.length === 0 ? (
              <p className="text-sm font-light text-crema/50">
                {isParl ? "Sin legisladores en cola." : "Sin delegaciones en cola."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {state.upcomingSpeakers.slice(0, 6).map((name, idx) => (
                  <span
                    key={`${name}-${idx}`}
                    className="glass-on-navy inline-flex items-center gap-2.5 rounded-[14px] px-4 py-2.5 text-sm font-light text-crema"
                  >
                    <span className="tabular-nums text-xs font-medium text-dorado">
                      {idx + 2}
                    </span>
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ZONA ESTADO DERECHA: 3 paneles de vidrio esmerilado limpios (Figma 7:81) */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Panel 1: QUÓRUM (Figma 7:82) */}
          <div className="glass-on-navy rounded-[20px] p-6 space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-dorado">
              Quórum
            </p>
            <p
              className={`text-4xl font-extralight leading-tight ${
                state.quorum.hasQuorum ? "text-crema" : "text-ladrillo-suave"
              }`}
            >
              {state.quorum.hasQuorum ? "Hay quórum" : "Sin quórum"}
            </p>
            <div className="space-y-2.5 pt-1 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-light text-crema/70">
                  {isParl ? "Senadores presentes" : "Presentes"}
                </span>
                <span className="tabular-nums font-normal text-crema">
                  {totalSeats > 0
                    ? `${state.quorum.presentTotal} de ${totalSeats}`
                    : state.quorum.presentTotal}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-light text-crema/70">Con derecho a voto</span>
                <span className="tabular-nums font-normal text-crema">
                  {state.quorum.presentVoting}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-light text-crema/70">
                  {totalSeats > 0 ? "Ausentes" : "Quórum mínimo"}
                </span>
                <span className="tabular-nums font-normal text-crema">
                  {totalSeats > 0 ? absentCount : state.quorum.quorumRequired}
                </span>
              </div>
            </div>
          </div>

          {/* Panel 2: MAYORÍAS (Figma 7:94) */}
          <div className="glass-on-navy rounded-[20px] p-6 space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-dorado">
              Mayorías
            </p>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-light text-crema/70">
                  {isParl ? "Simple (50%+1)" : "Simple"}
                </span>
                <span className="tabular-nums font-normal text-crema">
                  {isParl
                    ? `${state.quorum.simpleRequired ?? state.quorum.absoluteHalfPlusOne} votos`
                    : "A favor > En contra"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-light text-crema/70">
                  Calificada ({qualifiedLabel})
                </span>
                <span className="tabular-nums font-medium text-dorado">
                  {state.quorum.qualifiedTwoThirds} votos
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-light text-crema/70">
                  {isParl ? "Desafuero (oblig.)" : "Absoluta (50%+1)"}
                </span>
                <span className="tabular-nums font-normal text-crema">
                  {isParl
                    ? `${state.quorum.qualifiedTwoThirds} votos (3/4)`
                    : `${state.quorum.absoluteHalfPlusOne} votos`}
                </span>
              </div>
            </div>
          </div>

          {/* Panel 3: VOTACIÓN / CAUCUS / ETAPA EN VIVO (Figma 7:105) */}
          {state.activeVote ? (
            <div className="glass-on-navy rounded-[20px] border-dorado/45 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-dorado">
                  {state.activeVote.mode === "economic"
                    ? "Votación económica"
                    : `Nominal · Ronda ${state.activeVote.roundNo}`}
                </p>
                <span className="text-[11px] font-light text-crema/70">
                  {state.activeVote.majorityLabel}
                </span>
              </div>

              <p className="text-sm font-normal text-crema">{state.activeVote.title}</p>

              {state.activeVote.currentVoterName && state.activeVote.result === "open" ? (
                <div className="rounded-[12px] border border-dorado/40 bg-dorado/15 px-3.5 py-2 text-xs text-dorado">
                  Turno alfabético: <strong>{state.activeVote.currentVoterName}</strong>
                </div>
              ) : null}

              {state.activeVote.isEconomicHandRaise ? (
                <div className="rounded-[12px] border border-crema/15 bg-marino/50 p-3.5 text-center text-xs font-light text-crema/85">
                  {state.activeVote.result === "open"
                    ? "Votación económica a mano alzada en curso. Esperando dictamen de la Presidencia."
                    : "Votación resuelta a mano alzada."}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[12px] bg-dorado p-2.5 text-marino">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em]">✓ A favor</p>
                    <p className="tabular-nums mt-0.5 text-2xl font-semibold">
                      {state.activeVote.votesFor}
                    </p>
                  </div>
                  <div className="rounded-[12px] border-2 border-crema/45 bg-marino/60 p-2.5 text-crema">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em]">✕ Contra</p>
                    <p className="tabular-nums mt-0.5 text-2xl font-semibold">
                      {state.activeVote.votesAgainst}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-dashed border-crema/35 bg-marino/40 p-2.5 text-crema/85">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em]">○ Abst.</p>
                    <p className="tabular-nums mt-0.5 text-2xl font-light">
                      {state.activeVote.votesAbstain}
                    </p>
                  </div>
                </div>
              )}

              {state.activeVote.abstentionsExceededHalf ? (
                <p className="rounded-[10px] border border-ladrillo-suave/40 bg-ladrillo/20 px-3 py-2 text-[11px] text-ladrillo-suave">
                  Aviso ONU: abstenciones &gt; 50% de posibles votos.
                </p>
              ) : null}

              {state.activeVote.result !== "open" ? (
                <div
                  className={`rounded-[12px] px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.12em] ${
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
          ) : state.activeCaucus ? (
            <div className="glass-on-navy rounded-[20px] p-6 space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-dorado">
                {state.activeCaucus.label}
              </p>
              <p className="tabular-nums text-4xl font-extralight text-crema">
                {formatClock(state.activeCaucus.remainingSec)}
              </p>
              <p className="text-xs font-light leading-relaxed text-crema/75">
                {state.activeCaucus.topic}
              </p>
            </div>
          ) : (
            <div className="glass-on-navy rounded-[20px] p-6 space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-dorado">
                {isParl ? "Etapa parlamentaria" : "Estado de sesión"}
              </p>
              <p className="text-lg font-extralight leading-snug text-crema">
                {state.phaseLabel}
              </p>
              <p className="text-xs font-light text-crema/65">
                Sincronización en vivo con la Consola de Mesa.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
