"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { SpiralTimerRing } from "@/components/brand/SpiralTimerRing";
import { Button } from "@/components/ui/Primitives";

const PRESETS = [
  { label: "0:30", seconds: 30, note: "Réplica breve" },
  { label: "1:00", seconds: 60, note: "Intervención rápida" },
  { label: "1:30", seconds: 90, note: "Round Robin / postura" },
  { label: "2:00", seconds: 120, note: "Discurso estándar" },
];

function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playBellChime(kind: "warning" | "end") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(kind === "end" ? 587.33 : 440, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(kind === "end" ? 0.18 : 0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "end" ? 1.15 : 0.35));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (kind === "end" ? 1.2 : 0.4));

    if (kind === "end") {
      // Segundo armónico breve tipo campana de mesa
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(880, now + 0.18);
      gain2.gain.setValueAtTime(0.001, now + 0.18);
      gain2.gain.exponentialRampToValueAtTime(0.14, now + 0.2);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.18);
      osc2.stop(now + 1.35);
    }
  } catch {
    // El navegador bloqueó audio sin interacción o no soporta Web Audio.
  }
}

export function PrecisionStopwatch() {
  const [totalMs, setTotalMs] = useState<number>(90_000);
  const [remainingMs, setRemainingMs] = useState<number>(90_000);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [customMin, setCustomMin] = useState<string>("1");
  const [customSec, setCustomSec] = useState<string>("30");
  const [warningPlayed, setWarningPlayed] = useState<boolean>(false);
  const [finished, setFinished] = useState<boolean>(false);

  const endTimestampRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const warningPlayedRef = useRef<boolean>(warningPlayed);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    warningPlayedRef.current = warningPlayed;
  }, [warningPlayed]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    if (endTimestampRef.current === null) return;
    const now = performance.now();
    const nextRemaining = Math.max(0, endTimestampRef.current - now);
    setRemainingMs(nextRemaining);

    if (nextRemaining <= 15_000 && nextRemaining > 0 && !warningPlayedRef.current) {
      warningPlayedRef.current = true;
      setWarningPlayed(true);
      if (soundEnabledRef.current) {
        playBellChime("warning");
      }
    }

    if (nextRemaining <= 0) {
      endTimestampRef.current = null;
      setIsRunning(false);
      setFinished(true);
      if (soundEnabledRef.current) {
        playBellChime("end");
      }
      return;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const handleStartPause = useCallback(() => {
    if (isRunning) {
      stopLoop();
      if (endTimestampRef.current !== null) {
        const left = Math.max(0, endTimestampRef.current - performance.now());
        setRemainingMs(left);
      }
      endTimestampRef.current = null;
      setIsRunning(false);
      return;
    }

    const base = remainingMs <= 0 ? totalMs : remainingMs;
    if (base <= 0) return;

    setFinished(false);
    if (base > 15_000) {
      warningPlayedRef.current = false;
      setWarningPlayed(false);
    }
    endTimestampRef.current = performance.now() + base;
    setIsRunning(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [isRunning, remainingMs, totalMs, stopLoop, tick]);

  const handleReset = useCallback(() => {
    stopLoop();
    endTimestampRef.current = null;
    setIsRunning(false);
    setFinished(false);
    warningPlayedRef.current = false;
    setWarningPlayed(false);
    setRemainingMs(totalMs);
  }, [stopLoop, totalMs]);

  const selectPreset = useCallback(
    (seconds: number) => {
      stopLoop();
      endTimestampRef.current = null;
      const ms = seconds * 1000;
      setIsRunning(false);
      setFinished(false);
      warningPlayedRef.current = false;
      setWarningPlayed(false);
      setTotalMs(ms);
      setRemainingMs(ms);
      setCustomMin(String(Math.floor(seconds / 60)));
      setCustomSec(String(seconds % 60).padStart(2, "0"));
    },
    [stopLoop]
  );

  const applyCustomTime = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.min(59, Number.parseInt(customMin || "0", 10) || 0));
    const secs = Math.max(0, Math.min(59, Number.parseInt(customSec || "0", 10) || 0));
    const total = mins * 60 + secs;
    if (total < 5) return;
    selectPreset(total);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        handleStartPause();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleReset();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopLoop();
    };
  }, [handleStartPause, handleReset, stopLoop]);

  const progress = totalMs > 0 ? remainingMs / totalMs : 0;
  const isUrgent = remainingMs > 0 && remainingMs <= 15_000;

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Superficie principal oscura enfocada en el reloj */}
      <div className="relative overflow-hidden rounded-[26px] bg-marino p-8 text-crema shadow-[0_24px_60px_rgba(17,34,66,0.22)] sm:p-12 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado">
              Cronómetro de precisión · Aula FCA
            </p>
            <p className="mt-1 text-sm font-light text-crema/70">
              {finished
                ? "Tiempo agotado"
                : isUrgent
                  ? "Últimos 15 segundos de intervención"
                  : isRunning
                    ? "Intervención en curso"
                    : "Listo para iniciar"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="glass-on-navy inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-crema transition-colors hover:bg-crema/10 cursor-pointer"
            aria-pressed={soundEnabled}
          >
            <span
              className={`h-2 w-2 rounded-full ${soundEnabled ? "bg-dorado" : "bg-crema/35"}`}
            />
            {soundEnabled ? "Alerta sonora activa" : "Alerta sonora silenciada"}
          </button>
        </div>

        <div className="my-10 flex flex-col items-center justify-center">
          <SpiralTimerRing
            progress={progress}
            isUrgent={isUrgent || finished}
            isRunning={isRunning}
            size={310}
          >
            <span
              className={`tabular-nums text-[68px] font-light leading-none tracking-[0.04em] transition-colors sm:text-[76px] ${
                finished || isUrgent ? "text-ladrillo-suave" : "text-crema"
              }`}
              aria-live="off"
            >
              {formatClock(remainingMs)}
            </span>
            <span className="mt-2.5 text-[11px] uppercase tracking-[0.16em] text-crema/60">
              de {formatClock(totalMs)}
            </span>
          </SpiralTimerRing>

          {isUrgent && !finished ? (
            <div className="mt-5 rounded-full border border-ladrillo-suave/40 bg-ladrillo/25 px-4 py-1.5 text-xs font-medium text-ladrillo-suave">
              Cierre de intervención · últimos segundos
            </div>
          ) : null}

          {finished ? (
            <div className="mt-5 rounded-full border border-ladrillo-suave/50 bg-ladrillo/35 px-4 py-1.5 text-xs font-medium text-crema">
              Tiempo concluido · cede la palabra
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleStartPause}
            className="min-w-[160px]"
          >
            {isRunning ? "Pausar" : remainingMs < totalMs && remainingMs > 0 ? "Reanudar" : "Iniciar"}
          </Button>
          <Button type="button" variant="glass" size="lg" onClick={handleReset}>
            Reiniciar
          </Button>
        </div>

        <p className="mt-6 text-center text-[11px] font-light tracking-wide text-crema/50">
          Atajos de teclado: <kbd className="rounded border border-crema/20 px-1.5 py-0.5 text-crema/80">Espacio</kbd> iniciar / pausar ·{" "}
          <kbd className="rounded border border-crema/20 px-1.5 py-0.5 text-crema/80">R</kbd> reiniciar
        </p>
      </div>

      {/* Columna lateral editorial de tiempos preestablecidos y personalizado */}
      <aside className="flex flex-col justify-between gap-6 lg:col-span-4">
        <div className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
            Accesos rápidos
          </p>
          <p className="mt-1 text-sm font-normal text-marino/80">
            Tiempos habituales en prácticas cortas del club.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            {PRESETS.map((preset) => {
              const active = totalMs === preset.seconds * 1000;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => selectPreset(preset.seconds)}
                  className={`rounded-[14px] border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? "border-marino bg-marino text-crema"
                      : "border-marino/15 bg-crema text-marino hover:border-marino/40"
                  }`}
                >
                  <span className="tabular-nums block text-2xl font-light tracking-wide">
                    {preset.label}
                  </span>
                  <span
                    className={`mt-1 block text-[11px] font-normal ${
                      active ? "text-dorado" : "text-marino/65"
                    }`}
                  >
                    {preset.note}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={applyCustomTime}
          className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
            Tiempo personalizado
          </p>
          <p className="mt-1 text-sm font-normal text-marino/80">
            Define minutos y segundos exactos (mínimo 5 s).
          </p>

          <div className="mt-4 flex items-end gap-3">
            <label className="flex-1">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/70">
                Minutos
              </span>
              <input
                type="number"
                min={0}
                max={59}
                value={customMin}
                onChange={(e) => setCustomMin(e.target.value)}
                className="tabular-nums w-full rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-lg font-normal text-marino focus:border-marino focus:outline-none"
              />
            </label>
            <span className="pb-3 text-xl font-light text-marino/50">:</span>
            <label className="flex-1">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/70">
                Segundos
              </span>
              <input
                type="number"
                min={0}
                max={59}
                value={customSec}
                onChange={(e) => setCustomSec(e.target.value)}
                className="tabular-nums w-full rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-lg font-normal text-marino focus:border-marino focus:outline-none"
              />
            </label>
          </div>

          <Button type="submit" variant="secondary" className="mt-4 w-full">
            Aplicar duración
          </Button>
        </form>
      </aside>
    </section>
  );
}
