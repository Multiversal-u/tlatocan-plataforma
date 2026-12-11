"use client";

import React, { useMemo, useState } from "react";
import type {
  AttendanceRecord,
  DelegationRecord,
  ProtocolEngine,
  RollCallStatus,
  SanctionRecord,
} from "@/lib/protocols/shared/types";
import { evaluateDelegationSanctions } from "@/lib/protocols/shared/calculations";

export interface DelegationSessionMetrics {
  sl: number; // Lista de Oradores
  mc: number; // Mano Alzada / Caucus Moderado / Debate Formal
  q: number; // Preguntas / Sesión Extraordinaria
  c: number; // Comentarios
}

export interface SessionHistoryRecord {
  id: number;
  startedAt: string | null;
  closedAt: string | null;
  attendance: AttendanceRecord[];
  metrics: Record<string, DelegationSessionMetrics>;
}

export interface BitacoraEventItem {
  id: string;
  sessionNumber: number;
  at: string;
  category: string;
  text: string;
}

type SortKey = "name" | "in" | "total" | "sl" | "mc" | "q" | "c" | "w";

export function MesaBitacoraPanel({
  engine,
  delegations,
  sessions,
  currentSessionNumber,
  sanctions,
  events,
  onUpdateAttendance,
}: {
  engine: ProtocolEngine;
  delegations: DelegationRecord[];
  sessions: SessionHistoryRecord[];
  currentSessionNumber: number;
  sanctions: SanctionRecord[];
  events: BitacoraEventItem[];
  onUpdateAttendance: (delegationId: string, status: RollCallStatus) => void;
}) {
  const [subTab, setSubTab] = useState<string>(String(currentSessionNumber));
  const [sortKey, setSortKey] = useState<SortKey>("total");
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const isParl = engine === "plenary";

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((v) => !v);
    } else {
      setSortKey(key);
      setSortDesc(key !== "name");
    }
  };

  const sessionRows = useMemo(() => {
    const sess = sessions.find((s) => String(s.id) === subTab);
    if (!sess) return [];
    const rows = delegations.map((d) => {
      const m = sess.metrics[d.id] ?? { sl: 0, mc: 0, q: 0, c: 0 };
      const att = sess.attendance.find((a) => a.delegationId === d.id)?.status ?? "absent";
      const present = att !== "absent";
      return {
        delegation: d,
        att,
        present,
        total: m.sl + m.mc + m.q + m.c,
        ...m,
      };
    });
    return [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.delegation.name.localeCompare(b.delegation.name, "es-MX");
      else if (sortKey === "in") cmp = Number(a.present) - Number(b.present);
      else if (sortKey === "total") cmp = a.total - b.total;
      else if (sortKey === "sl") cmp = a.sl - b.sl;
      else if (sortKey === "mc") cmp = a.mc - b.mc;
      else if (sortKey === "q") cmp = a.q - b.q;
      else if (sortKey === "c") cmp = a.c - b.c;
      return sortDesc ? -cmp : cmp;
    });
  }, [sessions, subTab, delegations, sortKey, sortDesc]);

  const generalRows = useMemo(() => {
    const rows = delegations.map((d) => {
      let sl = 0;
      let mc = 0;
      let q = 0;
      let c = 0;
      let sessionsPresent = 0;
      for (const s of sessions) {
        const m = s.metrics[d.id];
        if (m) {
          sl += m.sl;
          mc += m.mc;
          q += m.q;
          c += m.c;
        }
        const att = s.attendance.find((a) => a.delegationId === d.id)?.status ?? "absent";
        if (att !== "absent") sessionsPresent += 1;
      }
      const sancEval = evaluateDelegationSanctions({
        engine,
        sanctions: sanctions.filter((x) => x.delegationId === d.id),
      });
      return {
        delegation: d,
        sessionsPresent,
        total: sl + mc + q + c,
        sl,
        mc,
        q,
        c,
        warnings: sancEval.warningCalls,
        admonitions: sancEval.admonitions,
        summary: sancEval.summary,
        awardIneligible: d.awardIneligible || sancEval.awardIneligible,
      };
    });
    return [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.delegation.name.localeCompare(b.delegation.name, "es-MX");
      else if (sortKey === "total") cmp = a.total - b.total;
      else if (sortKey === "sl") cmp = a.sl - b.sl;
      else if (sortKey === "mc") cmp = a.mc - b.mc;
      else if (sortKey === "q") cmp = a.q - b.q;
      else if (sortKey === "c") cmp = a.c - b.c;
      else if (sortKey === "w") cmp = a.admonitions - b.admonitions;
      return sortDesc ? -cmp : cmp;
    });
  }, [delegations, sessions, engine, sanctions, sortKey, sortDesc]);

  const sortArrow = (k: SortKey) => (sortKey === k ? (sortDesc ? " ↓" : " ↑") : "");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extralight text-marino">Bitácora</h2>
          <p className="text-xs text-marino/70">
            Registro de participaciones por sesión y acumulado general del comité (clic en cualquier
            columna para ordenar).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubTab(String(s.id))}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                subTab === String(s.id)
                  ? "bg-marino text-dorado"
                  : "border border-marino/15 bg-crema-elevada text-marino hover:border-marino"
              }`}
            >
              Sesión {s.id}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSubTab("general")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              subTab === "general"
                ? "bg-marino text-dorado"
                : "border border-marino/15 bg-crema-elevada text-marino hover:border-marino"
            }`}
          >
            General
          </button>
          <button
            type="button"
            onClick={() => setSubTab("eventos")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              subTab === "eventos"
                ? "bg-marino text-dorado"
                : "border border-marino/15 bg-crema-elevada text-marino hover:border-marino"
            }`}
          >
            Historial ({events.length})
          </button>
        </div>
      </div>

      {subTab === "eventos" ? (
        <div className="divide-y divide-marino/10 overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
          {events.map((ev) => (
            <div key={ev.id} className="px-5 py-3 text-xs">
              <div className="flex items-center justify-between text-marino/60">
                <span className="font-semibold uppercase tracking-[0.08em] text-marino">
                  Sesión {ev.sessionNumber} · {ev.category}
                </span>
                <span className="tabular-nums">{ev.at}</span>
              </div>
              <p className="mt-0.5 text-marino/85">{ev.text}</p>
            </div>
          ))}
        </div>
      ) : subTab === "general" ? (
        <div className="overflow-x-auto rounded-[20px] border border-marino/12 bg-crema-elevada">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-marino/15 bg-marino text-[11px] uppercase tracking-[0.08em] text-crema">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort("name")} className="cursor-pointer">
                    {isParl ? "Senador / Bancada" : "Delegación"}{sortArrow("name")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">Asist.</th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("total")} className="cursor-pointer text-dorado">
                    Total{sortArrow("total")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("sl")} className="cursor-pointer">
                    {isParl ? "Iniciativa / Rondas" : "L. Oradores"}{sortArrow("sl")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("mc")} className="cursor-pointer">
                    {isParl ? "Réplicas" : "Mano Alzada"}{sortArrow("mc")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("q")} className="cursor-pointer">
                    Preguntas{sortArrow("q")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("c")} className="cursor-pointer">
                    {isParl ? "Mociones / Alus." : "Comentarios"}{sortArrow("c")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("w")} className="cursor-pointer">
                    Sanciones{sortArrow("w")}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marino/10">
              {generalRows.map((row, idx) => (
                <tr key={row.delegation.id} className="hover:bg-crema/70">
                  <td className="tabular-nums px-4 py-3 text-marino/60">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-marino">{row.delegation.name}</span>
                    {row.awardIneligible ? (
                      <span className="ml-2 rounded bg-ladrillo/15 px-1.5 py-0.5 text-[10px] font-semibold text-ladrillo">
                        Sin premio
                      </span>
                    ) : null}
                  </td>
                  <td className="tabular-nums px-3 py-3 text-center">
                    {row.sessionsPresent}/{sessions.length}
                  </td>
                  <td className="tabular-nums px-3 py-3 text-center font-bold text-marino">
                    {row.total}
                  </td>
                  <td className="tabular-nums px-3 py-3 text-center">{row.sl}</td>
                  <td className="tabular-nums px-3 py-3 text-center">{row.mc}</td>
                  <td className="tabular-nums px-3 py-3 text-center">{row.q}</td>
                  <td className="tabular-nums px-3 py-3 text-center">{row.c}</td>
                  <td className="px-3 py-3 text-center">
                    {row.admonitions > 0 || row.warnings > 0 ? (
                      <span className="font-medium text-ladrillo">
                        {row.warnings}L · {row.admonitions}A
                      </span>
                    ) : (
                      <span className="text-marino/45">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-marino/12 bg-crema-elevada">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-marino/15 bg-marino text-[11px] uppercase tracking-[0.08em] text-crema">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort("name")} className="cursor-pointer">
                    {isParl ? "Senador / Bancada" : "Delegación"}{sortArrow("name")}
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button type="button" onClick={() => toggleSort("in")} className="cursor-pointer">
                    Asistencia{sortArrow("in")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("total")} className="cursor-pointer text-dorado">
                    Total{sortArrow("total")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("sl")} className="cursor-pointer">
                    {isParl ? "Iniciativa / Rondas" : "L. Oradores"}{sortArrow("sl")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("mc")} className="cursor-pointer">
                    {isParl ? "Réplicas" : "Mano Alzada"}{sortArrow("mc")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("q")} className="cursor-pointer">
                    Preguntas{sortArrow("q")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("c")} className="cursor-pointer">
                    {isParl ? "Mociones / Alus." : "Comentarios"}{sortArrow("c")}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marino/10">
              {sessionRows.map((row, idx) => {
                const isCurrent = subTab === String(currentSessionNumber);
                const isObserver =
                  row.delegation.delegationType === "observer" ||
                  row.delegation.standing === "observer_temp";
                return (
                  <tr key={row.delegation.id} className="hover:bg-crema/70">
                    <td className="tabular-nums px-4 py-3 text-marino/60">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-marino">{row.delegation.name}</td>
                    <td className="px-3 py-3">
                      {isCurrent ? (
                        <select
                          value={row.att}
                          onChange={(e) =>
                            onUpdateAttendance(row.delegation.id, e.target.value as RollCallStatus)
                          }
                          className="rounded-[8px] border border-marino/20 bg-crema px-2 py-1 text-xs text-marino"
                        >
                          {!isObserver ? (
                            <option value="present_voting">
                              {engine === "un" ? "Presente c/voto" : "Presente y votando"}
                            </option>
                          ) : null}
                          <option value="present">
                            {engine === "un" ? "Presente" : "Solo presente"}
                          </option>
                          <option value="absent">Ausente</option>
                        </select>
                      ) : (
                        <span className={row.present ? "font-medium text-marino" : "text-ladrillo"}>
                          {row.att === "present_voting"
                            ? "Presente c/voto"
                            : row.att === "present"
                              ? "Presente"
                              : "Ausente"}
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-center font-bold text-marino">
                      {row.total}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-center">{row.sl}</td>
                    <td className="tabular-nums px-3 py-3 text-center">{row.mc}</td>
                    <td className="tabular-nums px-3 py-3 text-center">{row.q}</td>
                    <td className="tabular-nums px-3 py-3 text-center">{row.c}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function MesaEstadisticasPanel({
  engine = "un",
  delegations,
  sessions,
  currentSessionNumber,
}: {
  engine?: ProtocolEngine;
  delegations: DelegationRecord[];
  sessions: SessionHistoryRecord[];
  currentSessionNumber: number;
}) {
  const isParl = engine === "plenary";
  const perSessionTotals = useMemo(
    () =>
      sessions.map((s) => {
        let total = 0;
        let sl = 0;
        let mc = 0;
        let q = 0;
        let c = 0;
        for (const m of Object.values(s.metrics)) {
          sl += m.sl;
          mc += m.mc;
          q += m.q;
          c += m.c;
          total += m.sl + m.mc + m.q + m.c;
        }
        return { id: s.id, total, sl, mc, q, c };
      }),
    [sessions]
  );

  const currentTotals = perSessionTotals.find((x) => x.id === currentSessionNumber) ?? {
    id: currentSessionNumber,
    total: 0,
    sl: 0,
    mc: 0,
    q: 0,
    c: 0,
  };

  const overallTotals = useMemo(
    () =>
      perSessionTotals.reduce(
        (acc, cur) => ({
          total: acc.total + cur.total,
          sl: acc.sl + cur.sl,
          mc: acc.mc + cur.mc,
          q: acc.q + cur.q,
          c: acc.c + cur.c,
        }),
        { total: 0, sl: 0, mc: 0, q: 0, c: 0 }
      ),
    [perSessionTotals]
  );

  const delegationRanking = useMemo(() => {
    return delegations
      .map((d) => {
        let total = 0;
        for (const s of sessions) {
          const m = s.metrics[d.id];
          if (m) total += m.sl + m.mc + m.q + m.c;
        }
        return { delegation: d, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [delegations, sessions]);

  const maxDelTotal = Math.max(1, ...delegationRanking.map((r) => r.total));
  const maxSessionTotal = Math.max(1, ...perSessionTotals.map((s) => s.total));

  const renderDistribution = (
    title: string,
    subtitle: string,
    data: { total: number; sl: number; mc: number; q: number; c: number }
  ) => {
    const items = [
      { label: isParl ? "Iniciativa y Rondas" : "Lista de Oradores", val: data.sl, color: "bg-marino" },
      { label: isParl ? "Réplicas y Contrarréplicas" : "Mano Alzada / Caucus", val: data.mc, color: "bg-dorado" },
      { label: isParl ? "Preguntas Parlamentarias" : "Preguntas / Extraord.", val: data.q, color: "bg-marino/55" },
      { label: isParl ? "Mociones / Alusiones" : "Comentarios", val: data.c, color: "bg-marino/30" },
    ];
    return (
      <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
        <div>
          <h3 className="text-base font-medium text-marino">{title}</h3>
          <p className="text-xs text-marino/65">
            {subtitle} · Total: <strong className="tabular-nums">{data.total}</strong>
          </p>
        </div>
        <div className="space-y-3">
          {items.map((it) => {
            const pct = data.total > 0 ? Math.round((it.val / data.total) * 100) : 0;
            return (
              <div key={it.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-marino/85">{it.label}</span>
                  <span className="tabular-nums font-semibold text-marino">
                    {it.val} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-marino/10">
                  <div className={`h-full rounded-full ${it.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extralight text-marino">Estadísticas</h2>
        <p className="text-xs text-marino/70">
          Distribución de intervenciones por sesión, ranking acumulado y seguimiento para
          reconocimientos.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Por Sesión */}
        <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
          <h3 className="text-base font-medium text-marino">Participaciones por Sesión</h3>
          {sessions.length < 2 ? (
            <p className="py-10 text-center text-sm italic text-marino/60">
              Gráfica comparativa disponible a partir de la Sesión 2.
            </p>
          ) : (
            <div className="flex h-48 items-end gap-4 pt-4">
              {perSessionTotals.map((s) => {
                const hPct = Math.max(8, Math.round((s.total / maxSessionTotal) * 100));
                return (
                  <div key={s.id} className="flex flex-1 flex-col items-center gap-2">
                    <span className="tabular-nums text-xs font-semibold text-marino">
                      {s.total}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        className="w-full rounded-t-[10px] bg-marino transition-all"
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-marino/70">Sesión {s.id}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Acumulado por delegación / senador */}
        <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
          <h3 className="text-base font-medium text-marino">
            {isParl ? "Acumulado por Senador" : "Acumulado por Delegación"}
          </h3>
          <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
            {delegationRanking.map((r) => {
              const pct = r.total > 0 ? Math.max(6, Math.round((r.total / maxDelTotal) * 100)) : 0;
              return (
                <div key={r.delegation.id} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-marino">
                      {r.delegation.name}
                      {r.delegation.awardIneligible ? (
                        <span className="ml-1.5 text-[10px] font-semibold text-ladrillo">
                          (Sin premio)
                        </span>
                      ) : null}
                    </span>
                    <span className="tabular-nums font-semibold text-marino">{r.total}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-marino/10">
                    <div
                      className={`h-full rounded-full ${
                        r.delegation.awardIneligible ? "bg-ladrillo/60" : "bg-dorado"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {renderDistribution(
          "Distribución de Participaciones",
          `Sesión Actual (Sesión ${currentSessionNumber})`,
          currentTotals
        )}
        {renderDistribution(
          "Distribución de Participaciones",
          `Todas las Sesiones (${sessions.length})`,
          overallTotals
        )}
      </div>
    </div>
  );
}
