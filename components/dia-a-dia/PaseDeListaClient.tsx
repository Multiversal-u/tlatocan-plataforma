"use client";

import React, { useMemo, useState, useTransition } from "react";
import { Button, Input } from "@/components/ui/Primitives";
import {
  createAttendanceSessionAction,
  deleteAttendanceSessionAction,
  saveAttendanceRecordsAction,
} from "@/app/(app)/dia-a-dia/actions";

export type ClubAttendanceStatus = "present" | "late" | "absent" | "excused";

export interface AttendanceSessionDTO {
  id: string;
  session_date: string;
  title: string;
}

export interface MemberAttendanceRow {
  member_id: string;
  full_name: string;
  degree?: string;
}

export interface AttendanceStatDTO {
  member_id: string;
  full_name: string;
  total_sessions: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  excused_count: number;
  attendance_pct: number;
}

interface PaseDeListaClientProps {
  configured: boolean;
  initialSessions: AttendanceSessionDTO[];
  members: MemberAttendanceRow[];
  initialRecordsBySession: Record<string, Record<string, ClubAttendanceStatus>>;
  initialStats: AttendanceStatDTO[];
}

const STATUS_META: Record<
  ClubAttendanceStatus,
  { label: string; short: string; activeClass: string }
> = {
  present: {
    label: "Presente",
    short: "P",
    activeClass: "bg-marino text-dorado border-marino",
  },
  late: {
    label: "Retardo",
    short: "R",
    activeClass: "bg-dorado text-marino border-dorado",
  },
  excused: {
    label: "Justificada",
    short: "J",
    activeClass: "bg-marino/15 text-marino border-marino/40",
  },
  absent: {
    label: "Falta",
    short: "F",
    activeClass: "bg-ladrillo text-crema border-ladrillo",
  },
};

export function PaseDeListaClient({
  configured,
  initialSessions,
  members,
  initialRecordsBySession,
  initialStats,
}: PaseDeListaClientProps) {
  const [sessions, setSessions] = useState<AttendanceSessionDTO[]>(initialSessions);
  const [selectedId, setSelectedId] = useState<string>(initialSessions[0]?.id ?? "");
  const [recordsBySession, setRecordsBySession] = useState(initialRecordsBySession);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentMap = recordsBySession[selectedId] ?? {};

  const setMemberStatus = (memberId: string, status: ClubAttendanceStatus) => {
    if (!selectedId) return;
    setRecordsBySession((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? {}),
        [memberId]: status,
      },
    }));
  };

  const computedStats = useMemo(() => {
    if (configured && initialStats.length > 0) return initialStats;
    return members.map((m) => {
      let total = 0;
      let present = 0;
      let late = 0;
      let absent = 0;
      let excused = 0;
      for (const s of sessions) {
        const st = recordsBySession[s.id]?.[m.member_id];
        if (!st) continue;
        total += 1;
        if (st === "present") present += 1;
        if (st === "late") late += 1;
        if (st === "absent") absent += 1;
        if (st === "excused") excused += 1;
      }
      const pct = total === 0 ? 0 : Math.round(((present + late) * 1000) / total) / 10;
      return {
        member_id: m.member_id,
        full_name: m.full_name,
        total_sessions: total,
        present_count: present,
        late_count: late,
        absent_count: absent,
        excused_count: excused,
        attendance_pct: pct,
      };
    });
  }, [configured, initialStats, members, sessions, recordsBySession]);

  const handleCreateSession = (formData: FormData) => {
    const title = String(formData.get("title") ?? "").trim();
    const sessionDate = String(formData.get("sessionDate") ?? "").trim();
    if (!title || !sessionDate) return;

    if (!configured) {
      const id = `att-${Date.now()}`;
      setSessions((prev) => [{ id, title, session_date: sessionDate }, ...prev]);
      setSelectedId(id);
      setNotice("Sesión de pase de lista abierta localmente.");
      return;
    }

    startTransition(async () => {
      const res = await createAttendanceSessionAction(formData);
      if (res.ok && res.sessionId) {
        setSelectedId(res.sessionId);
        setNotice(res.message ?? "Sesión creada.");
      } else {
        setNotice(res.error ?? "No se pudo crear la sesión.");
      }
    });
  };

  const handleSaveRecords = () => {
    if (!selectedId) return;
    const records = members.map((m) => ({
      memberId: m.member_id,
      status: currentMap[m.member_id] ?? ("absent" as ClubAttendanceStatus),
    }));

    if (!configured) {
      setNotice("Asistencia actualizada en la estadística local.");
      return;
    }

    startTransition(async () => {
      const res = await saveAttendanceRecordsAction({
        attendanceSessionId: selectedId,
        records,
      });
      setNotice(res.ok ? res.message ?? "Asistencia guardada." : res.error ?? "Error al guardar.");
    });
  };

  return (
    <div className="space-y-8">
      {/* Crear nueva fecha de pase de lista */}
      <form
        action={handleCreateSession}
        className="grid grid-cols-1 gap-3 rounded-[20px] bg-marino p-5 text-crema md:grid-cols-12 md:items-end"
      >
        <div className="md:col-span-5">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
            Nueva sesión semanal
          </label>
          <input
            name="title"
            placeholder="Ej. Sesión ordinaria · Semana 05"
            required
            className="w-full rounded-[12px] border border-crema/20 bg-marino-elevado px-3.5 py-2.5 text-sm text-crema placeholder:text-crema/45 focus:border-dorado focus:outline-none"
          />
        </div>
        <div className="md:col-span-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-crema/70">
            Fecha
          </label>
          <input
            name="sessionDate"
            type="date"
            required
            className="w-full rounded-[12px] border border-crema/20 bg-marino-elevado px-3.5 py-2.5 text-sm text-crema focus:border-dorado focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <Button type="submit" disabled={isPending} className="w-full">
            Abrir pase de lista
          </Button>
        </div>
      </form>

      {notice ? (
        <div className="rounded-[14px] border border-marino/15 bg-crema-elevada px-4 py-3 text-sm text-marino">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Registro de la sesión activa */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    selectedId === s.id
                      ? "border-marino bg-marino text-crema"
                      : "border-marino/20 bg-crema-elevada text-marino hover:border-marino"
                  }`}
                >
                  {s.session_date} · {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
            <div className="flex items-center justify-between border-b border-marino/10 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-marino/70">
                Miembros activos ({members.length})
              </p>
              <div className="flex items-center gap-2">
                {selectedId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    className="!border-ladrillo/35 !text-ladrillo hover:!bg-ladrillo/10"
                    onClick={() => {
                      if (!window.confirm("¿Eliminar esta sesión de pase de lista?")) return;
                      if (!configured) {
                        const rem = sessions.filter((s) => s.id !== selectedId);
                        setSessions(rem);
                        setSelectedId(rem[0]?.id ?? "");
                        setNotice("Pase de lista eliminado localmente.");
                        return;
                      }
                      startTransition(async () => {
                        const res = await deleteAttendanceSessionAction(selectedId);
                        if (res.ok) {
                          const rem = sessions.filter((s) => s.id !== selectedId);
                          setSessions(rem);
                          setSelectedId(rem[0]?.id ?? "");
                        }
                        setNotice(res.ok ? res.message ?? "Eliminado." : res.error ?? "Error.");
                      });
                    }}
                  >
                    Eliminar lista
                  </Button>
                ) : null}
                <Button type="button" size="sm" onClick={handleSaveRecords} disabled={isPending}>
                  Guardar asistencia
                </Button>
              </div>
            </div>

            <div className="divide-y divide-marino/10">
              {members.map((member) => {
                const current = currentMap[member.member_id] ?? "absent";
                return (
                  <div
                    key={member.member_id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-marino">{member.full_name}</p>
                      {member.degree ? (
                        <p className="text-xs text-marino/60">{member.degree}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(["present", "late", "excused", "absent"] as ClubAttendanceStatus[]).map(
                        (st) => {
                          const meta = STATUS_META[st];
                          const active = current === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setMemberStatus(member.member_id, st)}
                              className={`rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? meta.activeClass
                                  : "border-marino/15 bg-crema text-marino/70 hover:border-marino/40"
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Estadísticas acumuladas por miembro */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Estadística acumulada por miembro
            </p>
            <p className="mt-1 text-xs text-marino/70">
              Presentes y retardos cuentan como asistencia efectiva sobre sesiones registradas.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-marino/15 text-[10px] uppercase tracking-[0.1em] text-marino/60">
                    <th className="py-2 pr-2">Miembro</th>
                    <th className="py-2 px-1.5 text-center">P</th>
                    <th className="py-2 px-1.5 text-center">R</th>
                    <th className="py-2 px-1.5 text-center">F</th>
                    <th className="py-2 pl-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-marino/10">
                  {computedStats.map((row) => (
                    <tr key={row.member_id}>
                      <td className="py-2.5 pr-2 font-medium text-marino">{row.full_name}</td>
                      <td className="tabular-nums py-2.5 px-1.5 text-center">
                        {row.present_count}
                      </td>
                      <td className="tabular-nums py-2.5 px-1.5 text-center">{row.late_count}</td>
                      <td className="tabular-nums py-2.5 px-1.5 text-center text-ladrillo">
                        {row.absent_count}
                      </td>
                      <td className="tabular-nums py-2.5 pl-2 text-right font-semibold text-marino">
                        {row.attendance_pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
