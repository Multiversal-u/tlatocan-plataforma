import React from "react";
import Link from "next/link";
import { requireClubAdminProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  PaseDeListaClient,
  type AttendanceSessionDTO,
  type AttendanceStatDTO,
  type ClubAttendanceStatus,
  type MemberAttendanceRow,
} from "@/components/dia-a-dia/PaseDeListaClient";
import { SupabaseNotice } from "@/components/ui/Primitives";

export const metadata = {
  title: "Pase de lista del club · Club de Debate Tlatocan",
};

const DEMO_MEMBERS: MemberAttendanceRow[] = [
  { member_id: "m1", full_name: "Valeria Mendoza Ríos", degree: "Contaduría · 5° sem." },
  { member_id: "m2", full_name: "Diego Alejandro Torres", degree: "Administración · 7° sem." },
  { member_id: "m3", full_name: "Sofía Castellanos Vega", degree: "Negocios Internacionales · 3° sem." },
  { member_id: "m4", full_name: "Emiliano Paredes Cruz", degree: "Informática · 6° sem." },
];

const DEMO_SESSIONS: AttendanceSessionDTO[] = [
  { id: "att-2", session_date: "2026-09-18", title: "Sesión 02 · Resoluciones ONU" },
  { id: "att-1", session_date: "2026-09-11", title: "Sesión 01 · Protocolo Parlamentario" },
];

const DEMO_RECORDS: Record<string, Record<string, ClubAttendanceStatus>> = {
  "att-2": { m1: "present", m2: "present", m3: "late", m4: "absent" },
  "att-1": { m1: "present", m2: "excused", m3: "present", m4: "present" },
};

export default async function PaseDeListaPage() {
  const configured = isSupabaseConfigured();

  let sessions = DEMO_SESSIONS;
  let members = DEMO_MEMBERS;
  let recordsBySession = DEMO_RECORDS;
  let stats: AttendanceStatDTO[] = [];

  if (configured) {
    await requireClubAdminProfile();
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const [sessionsRes, membersRes, recordsRes, statsRes] = await Promise.all([
        supabase
          .from("attendance_sessions")
          .select("id, session_date, title")
          .order("session_date", { ascending: false }),
        supabase
          .from("profiles")
          .select("id, full_name, member_details(degree, semester)")
          .in("account_level", ["member", "club_admin"])
          .eq("is_active", true)
          .order("full_name"),
        supabase
          .from("attendance_records")
          .select("attendance_session_id, member_id, status"),
        supabase.from("attendance_stats").select("*").order("full_name"),
      ]);

      sessions = sessionsRes.data ?? [];
      members = (membersRes.data ?? []).map((m) => {
        const detail = Array.isArray(m.member_details) ? m.member_details[0] : m.member_details;
        const typedDetail = detail as { degree?: string; semester?: number } | null;
        return {
          member_id: m.id,
          full_name: m.full_name,
          degree: typedDetail?.degree
            ? `${typedDetail.degree} · ${typedDetail.semester ?? ""}° sem.`
            : undefined,
        };
      });

      const mapped: Record<string, Record<string, ClubAttendanceStatus>> = {};
      for (const r of recordsRes.data ?? []) {
        if (!mapped[r.attendance_session_id]) mapped[r.attendance_session_id] = {};
        mapped[r.attendance_session_id][r.member_id] = r.status as ClubAttendanceStatus;
      }
      recordsBySession = mapped;
      stats = (statsRes.data ?? []) as AttendanceStatDTO[];
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-marino/10 pb-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/65">
            Mesa Directiva del Club · Control interno
          </p>
          <h1 className="mt-1 text-3xl font-light uppercase tracking-[0.06em] text-marino sm:text-4xl">
            Pase de lista del club
          </h1>
        </div>
        <Link
          href="/dia-a-dia"
          className="rounded-[12px] border border-marino/25 px-4 py-2 text-xs font-medium text-marino hover:bg-marino/5"
        >
          ← Volver a Día a día
        </Link>
      </header>

      {!configured ? (
        <SupabaseNotice context="Vista previa local del pase de lista: puedes marcar asistencia y ver las estadísticas recalcularse en vivo. Al conectar Supabase, solo la Mesa Directiva puede acceder a esta vista." />
      ) : null}

      <PaseDeListaClient
        configured={configured}
        initialSessions={sessions}
        members={members}
        initialRecordsBySession={recordsBySession}
        initialStats={stats}
      />
    </div>
  );
}
