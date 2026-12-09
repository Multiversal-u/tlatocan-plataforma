import React from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import { isClubPresident, type AccountLevel } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SupabaseNotice } from "@/components/ui/Primitives";
import {
  MembersGovernanceClient,
  type ClubKpiDTO,
  type MemberRowDTO,
} from "@/components/admin/MembersGovernanceClient";

export const metadata = {
  title: "Miembros, Mesa Directiva y KPIs · Tlatocan",
};

const DEMO_MEMBERS: MemberRowDTO[] = [
  {
    id: "demo-pres",
    full_name: "Pablo Enrique Mora Carlos",
    email: "pablo.mora.carlos@comunidad.unam.mx",
    phone: "55 0000 0001",
    account_level: "club_admin",
    is_president: true,
    board_title: "Presidencia",
    is_active: true,
    must_change_password: false,
    account_number: "324255889",
    degree: "Informática",
    semester: 1,
    shift: "matutino",
    attendance_pct: 100,
    attendance_sessions: 4,
    docs_count: 2,
  },
  {
    id: "demo-sec-1",
    full_name: "Samantha García Bahena",
    email: "samantha.garcia@ejemplo.unam.mx",
    phone: "55 0000 0002",
    account_level: "club_admin",
    is_president: false,
    board_title: "Secretaría Académica y de Investigación",
    is_active: true,
    must_change_password: false,
    account_number: "324167920",
    degree: "Negocios Internacionales",
    semester: 1,
    shift: "matutino",
    attendance_pct: 100,
    attendance_sessions: 4,
    docs_count: 3,
  },
  {
    id: "demo-sec-2",
    full_name: "Jaqueline Adamari Jurado Pérez",
    email: "jaqueline.jurado@ejemplo.unam.mx",
    phone: "55 0000 0003",
    account_level: "club_admin",
    is_president: false,
    board_title: "Secretaría de Logística",
    is_active: true,
    must_change_password: false,
    account_number: "324176139",
    degree: "Negocios Internacionales",
    semester: 1,
    shift: "matutino",
    attendance_pct: 95,
    attendance_sessions: 4,
    docs_count: 2,
  },
  {
    id: "demo-sec-3",
    full_name: "Estefanía Carreño Mosqueda",
    email: "estefania.carreno@ejemplo.unam.mx",
    phone: "55 0000 0004",
    account_level: "club_admin",
    is_president: false,
    board_title: "Secretaría de Vinculación",
    is_active: true,
    must_change_password: false,
    account_number: "324067923",
    degree: "Administración",
    semester: 1,
    shift: "matutino",
    attendance_pct: 90,
    attendance_sessions: 4,
    docs_count: 2,
  },
  {
    id: "demo-m1",
    full_name: "Valeria Mendoza Ríos",
    email: "valeria.mendoza@ejemplo.unam.mx",
    phone: "55 0000 0005",
    account_level: "member",
    is_president: false,
    board_title: null,
    is_active: true,
    must_change_password: false,
    account_number: "321000123",
    degree: "Contaduría",
    semester: 5,
    shift: "matutino",
    attendance_pct: 85,
    attendance_sessions: 4,
    docs_count: 2,
  },
];

function computeKpis(members: MemberRowDTO[], committeesCount: number): ClubKpiDTO {
  const active = members.filter((m) => m.is_active);
  const degreeCounts: Record<string, number> = {
    Administración: 0,
    Contaduría: 0,
    Informática: 0,
    "Negocios Internacionales": 0,
  };

  for (const m of active) {
    if (m.degree && m.degree in degreeCounts) {
      degreeCounts[m.degree] += 1;
    }
  }

  const degreesCovered = Object.values(degreeCounts).filter((n) => n > 0).length;

  const withAttendance = active.filter(
    (m) => m.attendance_sessions > 0 && m.attendance_pct !== null
  );
  const avgAttendancePct =
    withAttendance.length > 0
      ? Math.round(
          withAttendance.reduce((acc, m) => acc + (m.attendance_pct ?? 0), 0) /
            withAttendance.length
        )
      : 0;

  const totalDocsProduced = active.reduce((acc, m) => acc + m.docs_count, 0);
  const avgDocsPerMember =
    active.length > 0 ? totalDocsProduced / active.length : 0;

  return {
    activeInternalCount: active.length,
    degreeCounts,
    degreesCovered,
    avgAttendancePct,
    avgDocsPerMember,
    totalDocsProduced,
    committeesCount,
  };
}

export default async function AdminMiembrosPage() {
  const configured = isSupabaseConfigured();
  const profile = configured ? await requireClubAdminProfile() : await getCurrentProfile();
  const isPresident = configured ? isClubPresident(profile) : true;
  const currentUserId = profile?.id ?? "demo-pres";

  let members: MemberRowDTO[] = DEMO_MEMBERS;
  let committeesCount = 2;

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      // Consultar profiles con respaldo automático si 0008 aún no se ejecuta
      type RawProfile = {
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
        account_level: string;
        is_president?: boolean;
        board_title?: string | null;
        is_active: boolean;
        must_change_password: boolean;
      };

      const profWithGov = await supabase
        .from("profiles")
        .select(
          "id, full_name, email, phone, account_level, is_president, board_title, is_active, must_change_password"
        )
        .in("account_level", ["member", "club_admin"])
        .order("full_name");

      let rawProfiles: RawProfile[] = [];
      if (!profWithGov.error && profWithGov.data) {
        rawProfiles = profWithGov.data as RawProfile[];
      } else {
        const profLegacy = await supabase
          .from("profiles")
          .select(
            "id, full_name, email, phone, account_level, is_active, must_change_password"
          )
          .in("account_level", ["member", "club_admin"])
          .order("full_name");
        rawProfiles = ((profLegacy.data ?? []) as RawProfile[]).map((p) => ({
          ...p,
          is_president: p.account_level === "club_admin",
          board_title: p.account_level === "club_admin" ? "Presidencia" : null,
        }));
      }

      const [detailsRes, statsRes, subsRes, munDocsRes, committeesRes] = await Promise.all([
        supabase
          .from("member_details")
          .select("user_id, account_number, degree, semester, shift"),
        supabase
          .from("attendance_stats")
          .select("member_id, total_sessions, attendance_pct"),
        supabase.from("submissions").select("student_id"),
        supabase
          .from("mun_documents")
          .select("uploaded_by")
          .in("category", ["position_paper", "draft_resolution"]),
        supabase.from("committees").select("id", { count: "exact", head: true }),
      ]);

      const detailsByUser = new Map<
        string,
        { account_number: string; degree: string; semester: number; shift: string }
      >();
      for (const d of detailsRes.data ?? []) {
        detailsByUser.set(d.user_id, d);
      }

      const statsByUser = new Map<string, { total_sessions: number; attendance_pct: number }>();
      for (const s of statsRes.data ?? []) {
        statsByUser.set(s.member_id, {
          total_sessions: Number(s.total_sessions ?? 0),
          attendance_pct: Number(s.attendance_pct ?? 0),
        });
      }

      const docsByUser = new Map<string, number>();
      for (const sub of subsRes.data ?? []) {
        docsByUser.set(sub.student_id, (docsByUser.get(sub.student_id) ?? 0) + 1);
      }
      for (const md of munDocsRes.data ?? []) {
        if (md.uploaded_by) {
          docsByUser.set(md.uploaded_by, (docsByUser.get(md.uploaded_by) ?? 0) + 1);
        }
      }

      committeesCount = committeesRes.count ?? 0;

      members = rawProfiles.map((p) => {
        const det = detailsByUser.get(p.id);
        const st = statsByUser.get(p.id);
        return {
          id: p.id,
          full_name: p.full_name,
          email: p.email,
          phone: p.phone,
          account_level: p.account_level as AccountLevel,
          is_president: p.account_level === "club_admin" ? Boolean(p.is_president) : false,
          board_title: p.account_level === "club_admin" ? (p.board_title ?? null) : null,
          is_active: p.is_active,
          must_change_password: p.must_change_password,
          account_number: det?.account_number ?? null,
          degree: det?.degree ?? null,
          semester: det?.semester ?? null,
          shift: det?.shift ?? null,
          attendance_pct: st ? st.attendance_pct : null,
          attendance_sessions: st ? st.total_sessions : 0,
          docs_count: docsByUser.get(p.id) ?? 0,
        };
      });
    }
  }

  const kpis = computeKpis(members, committeesCount);

  return (
    <div className="space-y-6">
      {!configured ? (
        <SupabaseNotice context="Vista previa del padrón confidencial, Mesa Directiva y KPIs del semestre. Al conectar Supabase, Presidencia podrá promover/relevar integrantes y editar cargos libremente." />
      ) : null}

      <MembersGovernanceClient
        configured={configured}
        currentUserId={currentUserId}
        isCurrentUserPresident={isPresident}
        initialMembers={members}
        kpis={kpis}
      />
    </div>
  );
}
