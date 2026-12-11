import React from "react";
import { requireInternalProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DiaADiaClient,
  type ActivityDTO,
  type LearningSessionDTO,
  type MaterialDTO,
  type MyAttendanceDTO,
  type RubricDTO,
} from "@/components/dia-a-dia/DiaADiaClient";
import { SupabaseNotice } from "@/components/ui/Primitives";

export const metadata = {
  title: "Día a día · Club de Debate Tlatocan",
};

const DEMO_RUBRICS: RubricDTO[] = [
  {
    id: "demo-rubric-1",
    title: "Evaluación de Hoja de Postura y Argumentación FCA",
    description: "Rúbrica base para entregas semanales de investigación diplomática y legislativa.",
    criteria: [
      {
        id: "crit-1",
        title: "Rigor fáctico y fuentes oficiales",
        description: "Uso de documentos de ONU, DOF o informes económicos verificables.",
        max_points: 40,
        levels: [
          { id: "l1", label: "Sobresaliente", description: "Fuentes primarias citadas con precisión", points: 40 },
          { id: "l2", label: "Competente", description: "Fuentes pertinentes con lagunas menores", points: 30 },
          { id: "l3", label: "En proceso", description: "Afirmaciones generales sin sustento", points: 18 },
        ],
      },
      {
        id: "crit-2",
        title: "Coherencia con política exterior o bancada",
        description: "Fidelidad a la postura oficial asignada sin contradicciones.",
        max_points: 35,
        levels: [
          { id: "l4", label: "Sobresaliente", description: "Postura sólida y matizada", points: 35 },
          { id: "l5", label: "Competente", description: "Mantiene la línea general", points: 25 },
          { id: "l6", label: "En proceso", description: "Se desvía a opinión personal", points: 14 },
        ],
      },
      {
        id: "crit-3",
        title: "Propuestas operativas viables",
        description: "Cláusulas claras con alcance financiero, jurídico o técnico.",
        max_points: 25,
        levels: [
          { id: "l7", label: "Sobresaliente", description: "Mecanismos concretos y medibles", points: 25 },
          { id: "l8", label: "Competente", description: "Propuestas viables pero amplias", points: 18 },
          { id: "l9", label: "En proceso", description: "Sin propuestas concretas", points: 10 },
        ],
      },
    ],
  },
];

const DEMO_SESSIONS: LearningSessionDTO[] = [
  {
    id: "demo-session-2",
    title: "Arquitectura de resoluciones ONU y cláusulas operativas",
    session_date: "2026-09-18",
    description:
      "Distinción entre cláusulas preambulatorias y operativas, requisitos de patrocinadores y firmantes, y diseño de enmiendas.",
    published: true,
    materials: [
      {
        id: "mat-1",
        session_id: "demo-session-2",
        title: "Manual de verbos preambulatorios y operativos (Tlatocan)",
        url: "https://docs.google.com/document/d/demo-tlatocan-verbos",
        kind: "docs",
      },
      {
        id: "mat-2",
        session_id: "demo-session-2",
        title: "Presentación: Del papel de trabajo a la resolución oficial",
        url: "https://www.canva.com/design/demo-tlatocan-resolucion",
        kind: "canva",
      },
    ],
    activities: [
      {
        id: "act-1",
        session_id: "demo-session-2",
        title: "Borrador de 3 cláusulas operativas sobre financiamiento climático",
        instructions:
          "Redacta en Google Docs o Notion tres cláusulas operativas viables desde la postura de tu país asignado. Habilita el acceso de lectura en tu enlace antes de entregar.",
        due_at: "2026-09-24T23:59:00Z",
        external_url: "https://notion.so/tlatocan-guia-clausulas",
        rubric_id: "demo-rubric-1",
        max_points: 100,
        submissions: [
          {
            id: "sub-1",
            activity_id: "act-1",
            student_id: "demo-student-1",
            student_name: "Valeria Mendoza Ríos (Contaduría)",
            url: "https://docs.google.com/document/d/entrega-valeria",
            link_kind: "docs",
            comment: "Incluye referencia al Fondo Verde para el Clima.",
            submitted_at: "2026-09-21T18:20:00Z",
            feedback:
              "Excelente precisión en el financiamiento; afinar el verbo operativo de la cláusula 2 para no invadir soberanía fiscal.",
            score: 92,
            feedback_released: true,
          },
        ],
      },
    ],
  },
  {
    id: "demo-session-1",
    title: "Fundamentos del Protocolo Parlamentario y técnica legislativa",
    session_date: "2026-09-11",
    description:
      "Estructura de la Mesa Directiva en Cámara de Senadores, etapas del parlamento, 13 mociones, desafuero con carpeta previa y mayorías (50% + 1 y 3/4).",
    published: true,
    materials: [
      {
        id: "mat-3",
        session_id: "demo-session-1",
        title: "Carpeta de lecturas introductorias · FCA UNAM",
        url: "https://drive.google.com/drive/folders/demo-tlatocan-parlamentario",
        kind: "drive",
      },
    ],
    activities: [
      {
        id: "act-2",
        session_id: "demo-session-1",
        title: "Posicionamiento de apertura (1 min 30 s)",
        instructions:
          "Comparte el enlace a tu guion de posicionamiento inicial para práctica en aula.",
        due_at: "2026-09-17T23:59:00Z",
        external_url: null,
        rubric_id: null,
        max_points: 50,
        submissions: [],
      },
    ],
  },
];

export default async function DiaADiaPage() {
  const configured = isSupabaseConfigured();

  let isAdmin = true;
  let currentUserId = "demo-user";
  let sessions: LearningSessionDTO[] = DEMO_SESSIONS;
  let standaloneMaterials: MaterialDTO[] = [];
  let standaloneActivities: ActivityDTO[] = [];
  let rubrics: RubricDTO[] = DEMO_RUBRICS;
  let myAttendance: MyAttendanceDTO | null = {
    total_sessions: 4,
    present_count: 3,
    late_count: 1,
    excused_count: 0,
    absent_count: 0,
    attendance_pct: 100,
  };

  if (configured) {
    const profile = await requireInternalProfile();
    isAdmin = profile.account_level === "club_admin";
    currentUserId = profile.id;
    myAttendance = null;

    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const [
        sessionsRes,
        materialsRes,
        activitiesRes,
        rubricsRes,
        criteriaRes,
        levelsRes,
        submissionsRes,
        myAttRes,
      ] = await Promise.all([
          supabase
            .from("learning_sessions")
            .select("id, title, session_date, description, published")
            .order("session_date", { ascending: false }),
          supabase
            .from("materials")
            .select("id, session_id, title, url, kind, published")
            .order("position"),
          supabase
            .from("activities")
            .select(
              "id, session_id, title, instructions, due_at, external_url, rubric_id, max_points, published"
            )
            .order("created_at", { ascending: false }),
          supabase.from("rubrics").select("id, title, description").order("created_at", { ascending: false }),
          supabase
            .from("rubric_criteria")
            .select("id, rubric_id, title, description, max_points, position")
            .order("position"),
          supabase
            .from("rubric_levels")
            .select("id, criterion_id, label, description, points, position")
            .order("position"),
          supabase
            .from("submissions")
            .select(
              "id, activity_id, student_id, url, link_kind, comment, submitted_at, feedback, score, feedback_released, profiles!submissions_student_id_fkey(full_name)"
            ),
          supabase
            .from("attendance_stats")
            .select(
              "total_sessions, present_count, late_count, excused_count, absent_count, attendance_pct"
            )
            .eq("member_id", profile.id)
            .maybeSingle(),
        ]);

      if (myAttRes.data) {
        myAttendance = {
          total_sessions: Number(myAttRes.data.total_sessions ?? 0),
          present_count: Number(myAttRes.data.present_count ?? 0),
          late_count: Number(myAttRes.data.late_count ?? 0),
          excused_count: Number(myAttRes.data.excused_count ?? 0),
          absent_count: Number(myAttRes.data.absent_count ?? 0),
          attendance_pct: Number(myAttRes.data.attendance_pct ?? 0),
        };
      } else {
        myAttendance = {
          total_sessions: 0,
          present_count: 0,
          late_count: 0,
          excused_count: 0,
          absent_count: 0,
          attendance_pct: 0,
        };
      }

      const levelsByCriterion = new Map<string, RubricDTO["criteria"][number]["levels"]>();
      for (const l of levelsRes.data ?? []) {
        const list = levelsByCriterion.get(l.criterion_id) ?? [];
        list.push({
          id: l.id,
          label: l.label,
          description: l.description,
          points: Number(l.points),
        });
        levelsByCriterion.set(l.criterion_id, list);
      }

      const criteriaByRubric = new Map<string, RubricDTO["criteria"]>();
      for (const c of criteriaRes.data ?? []) {
        const list = criteriaByRubric.get(c.rubric_id) ?? [];
        list.push({
          id: c.id,
          title: c.title,
          description: c.description,
          max_points: Number(c.max_points),
          levels: levelsByCriterion.get(c.id) ?? [],
        });
        criteriaByRubric.set(c.rubric_id, list);
      }

      rubrics = (rubricsRes.data ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        criteria: criteriaByRubric.get(r.id) ?? [],
      }));

      const subsByActivity = new Map<string, LearningSessionDTO["activities"][number]["submissions"]>();
      for (const sub of submissionsRes.data ?? []) {
        const prof = Array.isArray(sub.profiles) ? sub.profiles[0] : sub.profiles;
        const list = subsByActivity.get(sub.activity_id) ?? [];
        const canSeeGrade = isAdmin || sub.feedback_released;
        list.push({
          id: sub.id,
          activity_id: sub.activity_id,
          student_id: sub.student_id,
          student_name: (prof as { full_name?: string } | null)?.full_name ?? "Miembro",
          url: sub.url,
          link_kind: sub.link_kind,
          comment: sub.comment,
          submitted_at: sub.submitted_at,
          feedback: canSeeGrade ? sub.feedback : null,
          score: canSeeGrade && sub.score !== null ? Number(sub.score) : null,
          feedback_released: sub.feedback_released,
        });
        subsByActivity.set(sub.activity_id, list);
      }

      const matsBySession = new Map<string, LearningSessionDTO["materials"]>();
      standaloneMaterials = [];
      for (const m of materialsRes.data ?? []) {
        const dto: MaterialDTO = {
          id: m.id,
          session_id: m.session_id ?? null,
          title: m.title,
          url: m.url,
          kind: m.kind,
          published: m.published ?? true,
        };
        if (m.session_id) {
          const list = matsBySession.get(m.session_id) ?? [];
          list.push(dto);
          matsBySession.set(m.session_id, list);
        } else {
          standaloneMaterials.push(dto);
        }
      }

      const actsBySession = new Map<string, LearningSessionDTO["activities"]>();
      standaloneActivities = [];
      for (const a of activitiesRes.data ?? []) {
        const dto: ActivityDTO = {
          id: a.id,
          session_id: a.session_id ?? null,
          title: a.title,
          instructions: a.instructions,
          due_at: a.due_at,
          external_url: a.external_url,
          rubric_id: a.rubric_id,
          max_points: Number(a.max_points),
          published: a.published ?? true,
          submissions: subsByActivity.get(a.id) ?? [],
        };
        if (a.session_id) {
          const list = actsBySession.get(a.session_id) ?? [];
          list.push(dto);
          actsBySession.set(a.session_id, list);
        } else {
          standaloneActivities.push(dto);
        }
      }

      sessions = (sessionsRes.data ?? []).map((s) => ({
        id: s.id,
        title: s.title,
        session_date: s.session_date,
        description: s.description,
        published: s.published,
        materials: matsBySession.get(s.id) ?? [],
        activities: actsBySession.get(s.id) ?? [],
      }));
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 border-b border-marino/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/65">
            Módulo 1 · Formación interna (Solo miembros del club)
          </p>
          <h1 className="mt-1 text-3xl font-extralight uppercase tracking-[0.06em] text-marino sm:text-4xl">
            Día a día
          </h1>
          <div className="mt-3 h-[2px] w-16 bg-dorado" aria-hidden="true" />
        </div>
        <p className="max-w-md text-sm font-light leading-relaxed text-marino/80">
          Sesiones semanales, lecturas de preparación, entregas mediante enlace externo, rúbricas
          transparentes y control de asistencia del club.
        </p>
      </header>

      {!configured ? (
        <SupabaseNotice context="Vista interactiva local con sesiones de demostración. Puedes alternar entre vista de Mesa Directiva y Estudiante para probar rúbricas, materiales y entregas por enlace." />
      ) : null}

      <DiaADiaClient
        configured={configured}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        initialSessions={sessions}
        initialStandaloneMaterials={standaloneMaterials}
        initialStandaloneActivities={standaloneActivities}
        initialRubrics={rubrics}
        myAttendance={myAttendance}
      />
    </div>
  );
}
