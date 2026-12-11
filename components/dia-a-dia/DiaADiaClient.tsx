"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { classifyExternalLink } from "@/lib/links";
import { Button, Input, Select, Textarea } from "@/components/ui/Primitives";
import {
  addMaterialAction,
  createActivityAction,
  createLearningSessionAction,
  createRubricAction,
  deleteActivityAction,
  deleteLearningSessionAction,
  deleteMaterialAction,
  deleteRubricAction,
  gradeSubmissionAction,
  submitActivityLinkAction,
  toggleActivityPublishedAction,
  toggleLearningSessionPublishedAction,
  toggleMaterialPublishedAction,
} from "@/app/(app)/dia-a-dia/actions";

export interface RubricLevelDTO {
  id: string;
  label: string;
  description: string;
  points: number;
}

export interface RubricCriterionDTO {
  id: string;
  title: string;
  description: string;
  max_points: number;
  levels: RubricLevelDTO[];
}

export interface RubricDTO {
  id: string;
  title: string;
  description: string;
  criteria: RubricCriterionDTO[];
}

export interface MaterialDTO {
  id: string;
  session_id: string | null;
  title: string;
  url: string;
  kind: string;
  published?: boolean;
}

export interface SubmissionDTO {
  id: string;
  activity_id: string;
  student_id: string;
  student_name: string;
  url: string;
  link_kind: string;
  comment: string;
  submitted_at: string;
  feedback: string | null;
  score: number | null;
  feedback_released: boolean;
}

export interface ActivityDTO {
  id: string;
  session_id: string | null;
  title: string;
  instructions: string;
  due_at: string | null;
  external_url: string | null;
  rubric_id: string | null;
  max_points: number;
  published?: boolean;
  submissions: SubmissionDTO[];
}

export interface LearningSessionDTO {
  id: string;
  title: string;
  session_date: string;
  description: string;
  published: boolean;
  materials: MaterialDTO[];
  activities: ActivityDTO[];
}

export interface MyAttendanceDTO {
  total_sessions: number;
  present_count: number;
  late_count: number;
  excused_count: number;
  absent_count: number;
  attendance_pct: number;
}

interface DiaADiaClientProps {
  configured: boolean;
  isAdmin: boolean;
  currentUserId: string;
  initialSessions: LearningSessionDTO[];
  initialStandaloneMaterials?: MaterialDTO[];
  initialStandaloneActivities?: ActivityDTO[];
  initialRubrics: RubricDTO[];
  myAttendance?: MyAttendanceDTO | null;
}

const VIEW_ALL = "__all__";
const VIEW_GENERAL = "__general__";

const LINK_LABELS: Record<string, string> = {
  drive: "Google Drive",
  docs: "Google Docs",
  notion: "Notion",
  canva: "Canva",
  other: "Enlace externo",
};

export function DiaADiaClient({
  configured,
  isAdmin: initialIsAdmin,
  currentUserId,
  initialSessions,
  initialStandaloneMaterials = [],
  initialStandaloneActivities = [],
  initialRubrics,
  myAttendance,
}: DiaADiaClientProps) {
  const router = useRouter();
  const [sessions, setSessions] = useState<LearningSessionDTO[]>(initialSessions);
  const [standaloneMaterials, setStandaloneMaterials] = useState<MaterialDTO[]>(
    initialStandaloneMaterials
  );
  const [standaloneActivities, setStandaloneActivities] = useState<ActivityDTO[]>(
    initialStandaloneActivities
  );
  const [rubrics, setRubrics] = useState<RubricDTO[]>(initialRubrics);
  const [selectedView, setSelectedView] = useState<string>(VIEW_ALL);
  const [previewAsAdmin, setPreviewAsAdmin] = useState<boolean>(initialIsAdmin);
  const [activeAdminDrawer, setActiveAdminDrawer] = useState<
    null | "session" | "material" | "activity" | "rubric"
  >(null);
  const [expandedRubricId, setExpandedRubricId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setSessions(initialSessions);
  }, [initialSessions]);

  useEffect(() => {
    setStandaloneMaterials(initialStandaloneMaterials);
  }, [initialStandaloneMaterials]);

  useEffect(() => {
    setStandaloneActivities(initialStandaloneActivities);
  }, [initialStandaloneActivities]);

  useEffect(() => {
    setRubrics(initialRubrics);
  }, [initialRubrics]);

  const isAdmin = configured ? initialIsAdmin : previewAsAdmin;

  const selectedSession = useMemo(
    () =>
      selectedView !== VIEW_ALL && selectedView !== VIEW_GENERAL
        ? sessions.find((s) => s.id === selectedView) ?? null
        : null,
    [sessions, selectedView]
  );

  const sessionTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) map.set(s.id, s.title);
    return map;
  }, [sessions]);

  const allMaterials = useMemo(
    () => [...standaloneMaterials, ...sessions.flatMap((s) => s.materials)],
    [standaloneMaterials, sessions]
  );

  const allActivities = useMemo(
    () => [...standaloneActivities, ...sessions.flatMap((s) => s.activities)],
    [standaloneActivities, sessions]
  );

  const activeMaterials = useMemo(() => {
    if (selectedView === VIEW_ALL) return allMaterials;
    if (selectedView === VIEW_GENERAL) return standaloneMaterials;
    return selectedSession?.materials ?? [];
  }, [selectedView, allMaterials, standaloneMaterials, selectedSession]);

  const activeActivities = useMemo(() => {
    if (selectedView === VIEW_ALL) return allActivities;
    if (selectedView === VIEW_GENERAL) return standaloneActivities;
    return selectedSession?.activities ?? [];
  }, [selectedView, allActivities, standaloneActivities, selectedSession]);

  const rubricMap = useMemo(() => {
    const map = new Map<string, RubricDTO>();
    for (const r of rubrics) map.set(r.id, r);
    return map;
  }, [rubrics]);

  // Estado para constructor rápido de rúbrica
  const [rubricTitle, setRubricTitle] = useState("");
  const [rubricDesc, setRubricDesc] = useState("");
  const [rubricCriteria, setRubricCriteria] = useState([
    {
      title: "Estructura y rigor argumentativo",
      description: "Claridad de premisas, evidencia FCA y pertinencia diplomática.",
      maxPoints: 40,
      levels: [
        { label: "Sobresaliente", description: "Sólido y verificable", points: 40 },
        { label: "Competente", description: "Claro con áreas menores", points: 30 },
        { label: "En proceso", description: "Requiere sustento adicional", points: 18 },
      ],
    },
    {
      title: "Apego al protocolo y postura",
      description: "Uso correcto del lenguaje formal y fidelidad a la política asignada.",
      maxPoints: 35,
      levels: [
        { label: "Sobresaliente", description: "Dominio pleno del protocolo", points: 35 },
        { label: "Competente", description: "Cumple las reglas centrales", points: 25 },
        { label: "En proceso", description: "Imprecisiones de formato", points: 15 },
      ],
    },
    {
      title: "Capacidad de propuesta y redacción",
      description: "Viabilidad de cláusulas operativas o propuestas ejecutivas.",
      maxPoints: 25,
      levels: [
        { label: "Sobresaliente", description: "Propuestas accionables", points: 25 },
        { label: "Competente", description: "Propuestas generales", points: 18 },
        { label: "En proceso", description: "Sin cierre operativo", points: 10 },
      ],
    },
  ]);

  const handleSubmitLink = (activityId: string, formData: FormData) => {
    const url = String(formData.get("url") ?? "").trim();
    const comment = String(formData.get("comment") ?? "").trim();
    const classified = classifyExternalLink(url);

    if (!url.startsWith("https://")) {
      setStatusMessage({
        type: "error",
        text: "El enlace debe iniciar con https:// (Drive, Docs, Notion, Canva).",
      });
      return;
    }

    if (!configured) {
      const updateActivityList = (list: ActivityDTO[]) =>
        list.map((a) => {
          if (a.id !== activityId) return a;
          const others = a.submissions.filter((sub) => sub.student_id !== currentUserId);
          return {
            ...a,
            submissions: [
              ...others,
              {
                id: `local-${Date.now()}`,
                activity_id: activityId,
                student_id: currentUserId,
                student_name: "Miembro en vista local",
                url,
                link_kind: classified.kind,
                comment,
                submitted_at: new Date().toISOString(),
                feedback: null,
                score: null,
                feedback_released: false,
              },
            ],
          };
        });
      setStandaloneActivities(updateActivityList);
      setSessions((prev) =>
        prev.map((s) => ({ ...s, activities: updateActivityList(s.activities) }))
      );
      setStatusMessage({
        type: "ok",
        text: `Entrega registrada localmente (${classified.label}).`,
      });
      return;
    }

    startTransition(async () => {
      const res = await submitActivityLinkAction(formData);
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Entrega registrada." : res.error ?? "Error al entregar.",
      });
      if (res.ok) router.refresh();
    });
  };

  const handleCreateSession = (formData: FormData) => {
    const title = String(formData.get("title") ?? "").trim();
    const sessionDate = String(formData.get("sessionDate") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    if (!title || !sessionDate) return;

    if (!configured) {
      const newSession: LearningSessionDTO = {
        id: `session-${Date.now()}`,
        title,
        session_date: sessionDate,
        description,
        published: true,
        materials: [],
        activities: [],
      };
      setSessions((prev) => [newSession, ...prev]);
      setSelectedView(newSession.id);
      setActiveAdminDrawer(null);
      setStatusMessage({ type: "ok", text: "Sesión creada en vista local." });
      return;
    }

    startTransition(async () => {
      const res = await createLearningSessionAction(formData);
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Sesión creada." : res.error ?? "Error al crear sesión.",
      });
      if (res.ok) {
        setActiveAdminDrawer(null);
        router.refresh();
      }
    });
  };

  const handleAddMaterial = (formData: FormData) => {
    const sessionId = String(formData.get("sessionId") ?? "").trim() || null;
    const title = String(formData.get("title") ?? "").trim();
    const url = String(formData.get("url") ?? "").trim();
    if (!title || !url.startsWith("https://")) {
      setStatusMessage({
        type: "error",
        text: "Verifica el título y que el enlace inicie con https://.",
      });
      return;
    }

    const classified = classifyExternalLink(url);
    if (!configured) {
      const created: MaterialDTO = {
        id: `mat-${Date.now()}`,
        session_id: sessionId,
        title,
        url,
        kind: classified.kind,
        published: true,
      };
      if (sessionId) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId ? { ...s, materials: [created, ...s.materials] } : s
          )
        );
      } else {
        setStandaloneMaterials((prev) => [created, ...prev]);
      }
      setActiveAdminDrawer(null);
      setStatusMessage({
        type: "ok",
        text: `Material agregado (${classified.label}).`,
      });
      return;
    }

    startTransition(async () => {
      const res = await addMaterialAction(formData);
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Material agregado." : res.error ?? "Error.",
      });
      if (res.ok) {
        setActiveAdminDrawer(null);
        router.refresh();
      }
    });
  };

  const handleCreateActivity = (formData: FormData) => {
    const sessionId = String(formData.get("sessionId") ?? "").trim() || null;
    const title = String(formData.get("title") ?? "").trim();
    const instructions = String(formData.get("instructions") ?? "").trim();
    const externalUrl = String(formData.get("externalUrl") ?? "").trim() || null;
    const rubricId = String(formData.get("rubricId") ?? "").trim() || null;
    const dueAt = String(formData.get("dueAt") ?? "").trim() || null;
    const maxPoints = Number(formData.get("maxPoints") ?? 100);

    if (!title) {
      setStatusMessage({ type: "error", text: "Escribe el título de la actividad o tarea." });
      return;
    }

    if (!configured) {
      const created: ActivityDTO = {
        id: `act-${Date.now()}`,
        session_id: sessionId,
        title,
        instructions,
        due_at: dueAt,
        external_url: externalUrl,
        rubric_id: rubricId,
        max_points: maxPoints,
        published: true,
        submissions: [],
      };
      if (sessionId) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId ? { ...s, activities: [created, ...s.activities] } : s
          )
        );
      } else {
        setStandaloneActivities((prev) => [created, ...prev]);
      }
      setActiveAdminDrawer(null);
      setStatusMessage({ type: "ok", text: "Actividad creada en vista local." });
      return;
    }

    startTransition(async () => {
      const res = await createActivityAction(formData);
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Actividad creada." : res.error ?? "Error.",
      });
      if (res.ok) {
        setActiveAdminDrawer(null);
        router.refresh();
      }
    });
  };

  const handleCreateRubric = (e: React.FormEvent) => {
    e.preventDefault();
    if (rubricTitle.trim().length < 2) {
      setStatusMessage({ type: "error", text: "Escribe un nombre para la rúbrica." });
      return;
    }

    if (!configured) {
      const newRubric: RubricDTO = {
        id: `rub-${Date.now()}`,
        title: rubricTitle.trim(),
        description: rubricDesc.trim(),
        criteria: rubricCriteria.map((c, idx) => ({
          id: `crit-${Date.now()}-${idx}`,
          title: c.title,
          description: c.description,
          max_points: c.maxPoints,
          levels: c.levels.map((l, lIdx) => ({
            id: `lvl-${Date.now()}-${idx}-${lIdx}`,
            ...l,
          })),
        })),
      };
      setRubrics((prev) => [newRubric, ...prev]);
      setRubricTitle("");
      setRubricDesc("");
      setActiveAdminDrawer(null);
      setStatusMessage({ type: "ok", text: "Rúbrica creada en vista local." });
      return;
    }

    startTransition(async () => {
      const res = await createRubricAction({
        title: rubricTitle,
        description: rubricDesc,
        criteria: rubricCriteria,
      });
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Rúbrica creada." : res.error ?? "Error.",
      });
      if (res.ok) {
        setRubricTitle("");
        setRubricDesc("");
        setActiveAdminDrawer(null);
        router.refresh();
      }
    });
  };

  const handleGrade = (
    activityId: string,
    submissionId: string,
    score: number,
    feedback: string,
    releaseFeedback: boolean
  ) => {
    const applyGrade = (list: ActivityDTO[]) =>
      list.map((a) =>
        a.id === activityId
          ? {
              ...a,
              submissions: a.submissions.map((sub) =>
                sub.id === submissionId
                  ? { ...sub, score, feedback, feedback_released: releaseFeedback }
                  : sub
              ),
            }
          : a
      );

    if (!configured) {
      setStandaloneActivities(applyGrade);
      setSessions((prev) => prev.map((s) => ({ ...s, activities: applyGrade(s.activities) })));
      setStatusMessage({ type: "ok", text: "Retroalimentación actualizada en vista local." });
      return;
    }

    startTransition(async () => {
      const res = await gradeSubmissionAction({
        submissionId,
        feedback,
        score,
        releaseFeedback,
      });
      if (res.ok) {
        setStandaloneActivities(applyGrade);
        setSessions((prev) => prev.map((s) => ({ ...s, activities: applyGrade(s.activities) })));
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Evaluación guardada." : res.error ?? "Error.",
      });
    });
  };

  const handleToggleSessionVisibility = (session: LearningSessionDTO) => {
    const next = !session.published;
    if (!configured) {
      setSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, published: next } : s))
      );
      setStatusMessage({
        type: "ok",
        text: next ? "Sesión visible para miembros." : "Sesión ocultada a miembros.",
      });
      return;
    }
    startTransition(async () => {
      const res = await toggleLearningSessionPublishedAction(session.id, next);
      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) => (s.id === session.id ? { ...s, published: next } : s))
        );
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Actualizado." : res.error ?? "Error.",
      });
    });
  };

  const handleDeleteSession = (session: LearningSessionDTO) => {
    if (
      !window.confirm(
        `¿Eliminar la sesión "${session.title}"? Sus materiales y tareas se conservarán en General (sin sesión).`
      )
    ) {
      return;
    }
    const moveToGeneral = () => {
      const detachedMats = session.materials.map((m) => ({ ...m, session_id: null }));
      const detachedActs = session.activities.map((a) => ({ ...a, session_id: null }));
      setStandaloneMaterials((prev) => [...detachedMats, ...prev]);
      setStandaloneActivities((prev) => [...detachedActs, ...prev]);
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      setSelectedView(VIEW_ALL);
    };

    if (!configured) {
      moveToGeneral();
      setStatusMessage({ type: "ok", text: "Sesión eliminada; sus recursos pasaron a General." });
      return;
    }
    startTransition(async () => {
      const res = await deleteLearningSessionAction(session.id);
      if (res.ok) {
        moveToGeneral();
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Sesión eliminada." : res.error ?? "Error.",
      });
    });
  };

  const handleToggleMaterialVisibility = (mat: MaterialDTO) => {
    const next = !(mat.published ?? true);
    const apply = () => {
      setStandaloneMaterials((prev) =>
        prev.map((m) => (m.id === mat.id ? { ...m, published: next } : m))
      );
      setSessions((prev) =>
        prev.map((s) => ({
          ...s,
          materials: s.materials.map((m) => (m.id === mat.id ? { ...m, published: next } : m)),
        }))
      );
    };
    if (!configured) {
      apply();
      return;
    }
    startTransition(async () => {
      const res = await toggleMaterialPublishedAction(mat.id, next);
      if (res.ok) {
        apply();
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Actualizado." : res.error ?? "Error.",
      });
    });
  };

  const handleDeleteMaterial = (mat: MaterialDTO) => {
    if (!window.confirm(`¿Eliminar el material "${mat.title}"?`)) return;
    const apply = () => {
      setStandaloneMaterials((prev) => prev.filter((m) => m.id !== mat.id));
      setSessions((prev) =>
        prev.map((s) => ({
          ...s,
          materials: s.materials.filter((m) => m.id !== mat.id),
        }))
      );
    };
    if (!configured) {
      apply();
      return;
    }
    startTransition(async () => {
      const res = await deleteMaterialAction(mat.id);
      if (res.ok) {
        apply();
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Material eliminado." : res.error ?? "Error.",
      });
    });
  };

  const handleToggleActivityVisibility = (act: ActivityDTO) => {
    const next = !(act.published ?? true);
    const apply = () => {
      setStandaloneActivities((prev) =>
        prev.map((a) => (a.id === act.id ? { ...a, published: next } : a))
      );
      setSessions((prev) =>
        prev.map((s) => ({
          ...s,
          activities: s.activities.map((a) => (a.id === act.id ? { ...a, published: next } : a)),
        }))
      );
    };
    if (!configured) {
      apply();
      return;
    }
    startTransition(async () => {
      const res = await toggleActivityPublishedAction(act.id, next);
      if (res.ok) {
        apply();
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Actualizado." : res.error ?? "Error.",
      });
    });
  };

  const handleDeleteActivity = (act: ActivityDTO) => {
    if (!window.confirm(`¿Eliminar la actividad "${act.title}" y sus entregas?`)) return;
    const apply = () => {
      setStandaloneActivities((prev) => prev.filter((a) => a.id !== act.id));
      setSessions((prev) =>
        prev.map((s) => ({
          ...s,
          activities: s.activities.filter((a) => a.id !== act.id),
        }))
      );
    };
    if (!configured) {
      apply();
      return;
    }
    startTransition(async () => {
      const res = await deleteActivityAction(act.id);
      if (res.ok) {
        apply();
        router.refresh();
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Actividad eliminada." : res.error ?? "Error.",
      });
    });
  };

  const handleDeleteRubric = (rubric: RubricDTO) => {
    if (!window.confirm(`¿Eliminar la rúbrica "${rubric.title}"?`)) return;
    if (!configured) {
      setRubrics((prev) => prev.filter((r) => r.id !== rubric.id));
      return;
    }
    startTransition(async () => {
      const res = await deleteRubricAction(rubric.id);
      if (res.ok) {
        setRubrics((prev) => prev.filter((r) => r.id !== rubric.id));
      }
      setStatusMessage({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "Rúbrica eliminada." : res.error ?? "Error.",
      });
    });
  };

  return (
    <div className="space-y-6">
      {/* Barra superior de acciones y política de enlaces con firma escalonada */}
      <div className="stepped-corner-sm bg-navy-architectural flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-6 text-crema shadow-[0_18px_46px_rgba(17,34,66,0.2)]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
            Política de entregas en Día a día
          </p>
          <p className="mt-1 text-sm font-light text-crema/85">
            Todos los materiales y tareas operan mediante enlaces externos HTTPS (Google Drive,
            Docs, Notion, Canva). Verifica que tu enlace tenga permiso de lectura antes de enviar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!configured ? (
            <button
              type="button"
              onClick={() => setPreviewAsAdmin((v) => !v)}
              className="glass-on-navy rounded-full px-3.5 py-2 text-xs font-medium text-crema hover:bg-crema/10 cursor-pointer"
            >
              Vista previa: {previewAsAdmin ? "Mesa Directiva" : "Estudiante"}
            </button>
          ) : null}

          {isAdmin ? (
            <>
              <Link
                href="/dia-a-dia/pase-de-lista"
                className="rounded-[12px] bg-dorado px-4 py-2 text-xs font-semibold text-marino transition-colors hover:bg-[#d1ae68]"
              >
                Pase de lista del club
              </Link>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() =>
                  setActiveAdminDrawer(activeAdminDrawer === "material" ? null : "material")
                }
              >
                + Material
              </Button>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() =>
                  setActiveAdminDrawer(activeAdminDrawer === "activity" ? null : "activity")
                }
              >
                + Actividad / Tarea
              </Button>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() =>
                  setActiveAdminDrawer(activeAdminDrawer === "rubric" ? null : "rubric")
                }
              >
                + Rúbrica
              </Button>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() =>
                  setActiveAdminDrawer(activeAdminDrawer === "session" ? null : "session")
                }
              >
                + Sesión (opcional)
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {!isAdmin && myAttendance ? (
        <section className="flex flex-col justify-between gap-4 rounded-[18px] border border-marino/12 bg-crema-elevada px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Tu constancia de asistencia · Art. 4 y Art. 5
            </p>
            <p className="mt-1 text-xs font-normal leading-relaxed text-marino/75">
              El pase de lista es estrictamente estadístico y criterio de priorización para
              moderación y eventos externos. No existen sanciones ni bajas automáticas por faltas.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="rounded-[12px] bg-marino px-4 py-2 text-center text-crema">
              <span className="block text-[10px] uppercase tracking-[0.1em] text-dorado">
                Asistencia
              </span>
              <span className="tabular-nums text-xl font-light text-crema">
                {myAttendance.total_sessions > 0 ? `${myAttendance.attendance_pct}%` : "—"}
              </span>
            </div>
            <div className="flex gap-3 text-xs text-marino/75 tabular-nums">
              <span>
                <strong className="text-marino">{myAttendance.present_count}</strong> asist.
              </span>
              <span>
                <strong className="text-marino">{myAttendance.late_count}</strong> ret.
              </span>
              <span>
                <strong className="text-marino">{myAttendance.excused_count}</strong> just.
              </span>
              <span>
                <strong className="text-marino">{myAttendance.absent_count}</strong> faltas
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {statusMessage ? (
        <div
          className={`rounded-[14px] border px-4 py-3 text-sm ${
            statusMessage.type === "error"
              ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
              : "border-marino/20 bg-crema-elevada text-marino"
          }`}
        >
          {statusMessage.text}
        </div>
      ) : null}

      {/* Paneles de creación para Mesa Directiva */}
      {isAdmin && activeAdminDrawer === "session" ? (
        <form
          action={handleCreateSession}
          className="grid grid-cols-1 gap-4 rounded-[20px] border border-marino/15 bg-crema-elevada p-6 md:grid-cols-3"
        >
          <div className="md:col-span-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Nueva sesión semanal
            </h2>
            <button
              type="button"
              onClick={() => setActiveAdminDrawer(null)}
              className="text-xs text-marino/65 hover:text-marino cursor-pointer"
            >
              Cerrar
            </button>
          </div>
          <Input name="title" placeholder="Ej. Sesión 04 · Redacción de resoluciones ONU" required />
          <Input name="sessionDate" type="date" required />
          <Input name="description" placeholder="Objetivo breve de la sesión" />
          <div className="md:col-span-3 flex justify-end">
            <Button type="submit" disabled={isPending}>
              Publicar sesión
            </Button>
          </div>
        </form>
      ) : null}

      {isAdmin && activeAdminDrawer === "material" ? (
        <form
          action={handleAddMaterial}
          className="grid grid-cols-1 gap-4 rounded-[20px] border border-marino/15 bg-crema-elevada p-6 md:grid-cols-3"
        >
          <div className="md:col-span-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Subir material externo (sin necesidad de abrir sesión)
            </h2>
            <button
              type="button"
              onClick={() => setActiveAdminDrawer(null)}
              className="text-xs text-marino/65 hover:text-marino cursor-pointer"
            >
              Cerrar
            </button>
          </div>
          <Input
            name="title"
            placeholder="Título del material (ej. Guía de cláusulas operativas)"
            required
          />
          <Input
            name="url"
            type="url"
            placeholder="https://docs.google.com/... o https://notion.so/..."
            required
          />
          <Select name="sessionId" defaultValue={selectedSession?.id ?? ""}>
            <option value="">General (sin sesión)</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Sesión: {s.title}
              </option>
            ))}
          </Select>
          <div className="md:col-span-3 flex justify-end">
            <Button type="submit" disabled={isPending}>
              Guardar enlace de material
            </Button>
          </div>
        </form>
      ) : null}

      {isAdmin && activeAdminDrawer === "activity" ? (
        <form
          action={handleCreateActivity}
          className="grid grid-cols-1 gap-4 rounded-[20px] border border-marino/15 bg-crema-elevada p-6 md:grid-cols-2"
        >
          <div className="md:col-span-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Nueva actividad o tarea (sin necesidad de abrir sesión)
            </h2>
            <button
              type="button"
              onClick={() => setActiveAdminDrawer(null)}
              className="text-xs text-marino/65 hover:text-marino cursor-pointer"
            >
              Cerrar
            </button>
          </div>
          <Input name="title" placeholder="Título de la actividad o tarea" required />
          <Select name="sessionId" defaultValue={selectedSession?.id ?? ""}>
            <option value="">General (sin sesión)</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Sesión: {s.title}
              </option>
            ))}
          </Select>
          <Select name="rubricId" defaultValue="">
            <option value="">Sin rúbrica adjunta</option>
            {rubrics.map((r) => (
              <option key={r.id} value={r.id}>
                Rúbrica: {r.title}
              </option>
            ))}
          </Select>
          <Input
            name="externalUrl"
            type="url"
            placeholder="Enlace de apoyo opcional (https://...)"
          />
          <div className="grid grid-cols-2 gap-3 md:col-span-2">
            <Input name="dueAt" type="datetime-local" title="Fecha límite opcional" />
            <Input name="maxPoints" type="number" defaultValue={100} min={1} max={1000} />
          </div>
          <Textarea
            name="instructions"
            rows={3}
            placeholder="Indicaciones claras para la entrega por enlace..."
            className="md:col-span-2"
          />
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" disabled={isPending}>
              Publicar actividad
            </Button>
          </div>
        </form>
      ) : null}

      {isAdmin && activeAdminDrawer === "rubric" ? (
        <form
          onSubmit={handleCreateRubric}
          className="space-y-4 rounded-[20px] border border-marino/15 bg-crema-elevada p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Constructor de rúbrica evaluativa
            </h2>
            <button
              type="button"
              onClick={() => setActiveAdminDrawer(null)}
              className="text-xs text-marino/65 hover:text-marino cursor-pointer"
            >
              Cerrar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Input
              value={rubricTitle}
              onChange={(e) => setRubricTitle(e.target.value)}
              placeholder="Nombre de la rúbrica (ej. Evaluación de Hoja de Postura)"
              required
            />
            <Input
              value={rubricDesc}
              onChange={(e) => setRubricDesc(e.target.value)}
              placeholder="Descripción breve del alcance evaluativo"
            />
          </div>

          <div className="space-y-3">
            {rubricCriteria.map((crit, idx) => (
              <div
                key={idx}
                className="rounded-[14px] border border-marino/12 bg-crema p-4 space-y-2"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <Input
                    value={crit.title}
                    onChange={(e) => {
                      const next = [...rubricCriteria];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setRubricCriteria(next);
                    }}
                    className="sm:col-span-3"
                    placeholder="Criterio"
                  />
                  <Input
                    type="number"
                    value={crit.maxPoints}
                    onChange={(e) => {
                      const next = [...rubricCriteria];
                      next[idx] = { ...next[idx], maxPoints: Number(e.target.value) || 0 };
                      setRubricCriteria(next);
                    }}
                    placeholder="Pts máx."
                  />
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-marino/75">
                  {crit.levels.map((lvl, lIdx) => (
                    <span
                      key={lIdx}
                      className="rounded-full border border-marino/15 bg-crema-elevada px-3 py-1"
                    >
                      {lvl.label}: <strong>{lvl.points} pts</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setRubricCriteria((prev) => [
                  ...prev,
                  {
                    title: "Nuevo criterio",
                    description: "",
                    maxPoints: 20,
                    levels: [
                      { label: "Sobresaliente", description: "", points: 20 },
                      { label: "Competente", description: "", points: 14 },
                      { label: "En proceso", description: "", points: 8 },
                    ],
                  },
                ])
              }
            >
              + Añadir criterio
            </Button>
            <Button type="submit" disabled={isPending}>
              Guardar rúbrica
            </Button>
          </div>
        </form>
      ) : null}

      {/* Composición editorial asimétrica: 4 columnas navegación + 8 columnas contenido */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Vista rápida
            </p>
            <button
              type="button"
              onClick={() => setSelectedView(VIEW_ALL)}
              className={`w-full rounded-[16px] border p-4 text-left transition-all cursor-pointer ${
                selectedView === VIEW_ALL
                  ? "border-marino bg-marino text-crema shadow-[0_12px_28px_rgba(17,34,66,0.16)]"
                  : "border-marino/12 bg-crema-elevada text-marino hover:border-marino/35"
              }`}
            >
              <p
                className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                  selectedView === VIEW_ALL ? "text-dorado" : "text-marino/55"
                }`}
              >
                Todo Día a día
              </p>
              <p className="mt-1 text-[15px] font-medium">Todos los materiales y tareas</p>
              <p
                className={`mt-1.5 text-xs ${
                  selectedView === VIEW_ALL ? "text-crema/70" : "text-marino/65"
                }`}
              >
                {allMaterials.filter((m) => isAdmin || (m.published ?? true)).length} materiales ·{" "}
                {allActivities.filter((a) => isAdmin || (a.published ?? true)).length} actividades
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedView(VIEW_GENERAL)}
              className={`w-full rounded-[16px] border p-4 text-left transition-all cursor-pointer ${
                selectedView === VIEW_GENERAL
                  ? "border-marino bg-marino text-crema shadow-[0_12px_28px_rgba(17,34,66,0.16)]"
                  : "border-marino/12 bg-crema-elevada text-marino hover:border-marino/35"
              }`}
            >
              <p
                className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                  selectedView === VIEW_GENERAL ? "text-dorado" : "text-marino/55"
                }`}
              >
                Independiente
              </p>
              <p className="mt-1 text-[15px] font-medium">General (sin sesión)</p>
              <p
                className={`mt-1.5 text-xs ${
                  selectedView === VIEW_GENERAL ? "text-crema/70" : "text-marino/65"
                }`}
              >
                {standaloneMaterials.filter((m) => isAdmin || (m.published ?? true)).length}{" "}
                materiales ·{" "}
                {standaloneActivities.filter((a) => isAdmin || (a.published ?? true)).length}{" "}
                actividades
              </p>
            </button>
          </div>

          {sessions.length > 0 ? (
            <div className="space-y-2.5 border-t border-marino/10 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                Sesiones / Carpetas opcionales ({sessions.length})
              </p>
              {sessions.map((session, index) => {
                const isSelected = selectedView === session.id;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => setSelectedView(session.id)}
                    className={`w-full rounded-[18px] border p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-marino bg-marino text-crema shadow-[0_12px_28px_rgba(17,34,66,0.16)]"
                        : "border-marino/12 bg-crema-elevada text-marino hover:border-marino/35"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em]">
                      <span className={isSelected ? "text-dorado font-semibold" : "text-marino/55"}>
                        Sesión {String(sessions.length - index).padStart(2, "0")}
                      </span>
                      <span className={isSelected ? "text-crema/70" : "text-marino/55"}>
                        {session.session_date}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[15px] font-medium leading-snug">{session.title}</p>
                    <p
                      className={`mt-2 text-xs ${
                        isSelected ? "text-crema/70" : "text-marino/65"
                      }`}
                    >
                      {session.materials.length} materiales · {session.activities.length} actividades
                    </p>
                  </button>
                );
              })}
            </div>
          ) : null}
        </aside>

        <section className="space-y-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-marino/12 pb-5">
            <div>
              {selectedSession ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/60">
                      {selectedSession.session_date}
                    </p>
                    {!selectedSession.published ? (
                      <span className="rounded-full border border-ladrillo/40 bg-ladrillo/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                        Oculta a miembros
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-1 text-2xl font-light uppercase tracking-[0.04em] text-marino sm:text-3xl">
                    {selectedSession.title}
                  </h2>
                  {selectedSession.description ? (
                    <p className="mt-2 max-w-2xl text-sm font-normal leading-relaxed text-marino/80">
                      {selectedSession.description}
                    </p>
                  ) : null}
                </>
              ) : selectedView === VIEW_GENERAL ? (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/60">
                    Publicación directa · Independiente de sesiones
                  </p>
                  <h2 className="mt-1 text-2xl font-light uppercase tracking-[0.04em] text-marino sm:text-3xl">
                    General · Materiales y tareas
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm font-normal leading-relaxed text-marino/80">
                    Recursos y actividades publicados directamente sin estar agrupados en una sesión
                    específica.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/60">
                    Vista completa del club
                  </p>
                  <h2 className="mt-1 text-2xl font-light uppercase tracking-[0.04em] text-marino sm:text-3xl">
                    Todos los materiales y tareas
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm font-normal leading-relaxed text-marino/80">
                    Todos los enlaces de lectura y actividades vigentes, tanto generales como los
                    agrupados por sesión.
                  </p>
                </>
              )}
            </div>

            {isAdmin && selectedSession ? (
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleToggleSessionVisibility(selectedSession)}
                >
                  {selectedSession.published ? "Ocultar sesión" : "Publicar sesión"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleDeleteSession(selectedSession)}
                  className="!border-ladrillo/35 !text-ladrillo hover:!bg-ladrillo/10"
                >
                  Eliminar sesión
                </Button>
              </div>
            ) : null}
          </div>

          {/* Materiales de apoyo (enlaces externos) */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Materiales de apoyo
            </h3>
            {activeMaterials.filter((m) => isAdmin || (m.published ?? true)).length === 0 ? (
              <p className="text-sm text-marino/60">
                Aún no hay materiales enlazados en esta vista.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeMaterials
                  .filter((m) => isAdmin || (m.published ?? true))
                  .map((mat) => {
                    const isMatHidden = !(mat.published ?? true);
                    const sessionLabel = mat.session_id
                      ? sessionTitleById.get(mat.session_id) ?? null
                      : null;
                    return (
                      <div
                        key={mat.id}
                        className={`flex flex-col justify-between gap-3 rounded-[16px] border p-4 transition-colors ${
                          isMatHidden
                            ? "border-ladrillo/30 bg-marino/[0.03]"
                            : "border-marino/12 bg-crema-elevada hover:border-marino"
                        }`}
                      >
                        <a
                          href={mat.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-block rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                                {LINK_LABELS[mat.kind] ?? "Enlace"}
                              </span>
                              {selectedView === VIEW_ALL && sessionLabel ? (
                                <span className="rounded-full border border-marino/15 bg-crema px-2 py-0.5 text-[10px] text-marino/70">
                                  {sessionLabel}
                                </span>
                              ) : null}
                              {isMatHidden ? (
                                <span className="rounded-full border border-ladrillo/40 px-2 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                                  Oculto
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-2 text-sm font-medium text-marino group-hover:underline">
                              {mat.title}
                            </p>
                          </div>
                          <span className="text-xs font-medium text-marino/55">↗</span>
                        </a>

                        {isAdmin ? (
                          <div className="flex items-center justify-end gap-2 border-t border-marino/10 pt-2 text-[11px]">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleToggleMaterialVisibility(mat)}
                              className="cursor-pointer font-medium text-marino/75 hover:text-marino"
                            >
                              {isMatHidden ? "Mostrar" : "Ocultar"}
                            </button>
                            <span className="text-marino/25">·</span>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDeleteMaterial(mat)}
                              className="cursor-pointer font-medium text-ladrillo hover:underline"
                            >
                              Eliminar
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Actividades, entregas y rúbricas */}
          <div className="space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Actividades y entregas
            </h3>

            {activeActivities.filter((a) => isAdmin || (a.published ?? true)).length === 0 ? (
              <p className="text-sm text-marino/60">
                No hay actividades o tareas publicadas en esta vista.
              </p>
            ) : (
              activeActivities
                .filter((a) => isAdmin || (a.published ?? true))
                .map((activity) => {
                  const rubric = activity.rubric_id
                    ? rubricMap.get(activity.rubric_id) ?? null
                    : null;
                  const ownSubmission = activity.submissions.find(
                    (s) => s.student_id === currentUserId
                  );
                  const rubricOpen = expandedRubricId === activity.id;
                  const isActHidden = !(activity.published ?? true);
                  const actSessionLabel = activity.session_id
                    ? sessionTitleById.get(activity.session_id) ?? null
                    : null;

                  return (
                    <article
                      key={activity.id}
                      className={`rounded-[20px] border p-6 space-y-5 ${
                        isActHidden
                          ? "border-ladrillo/30 bg-marino/[0.03]"
                          : "border-marino/12 bg-crema-elevada"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-lg font-medium text-marino">
                              {activity.title}
                            </h4>
                            {selectedView === VIEW_ALL && actSessionLabel ? (
                              <span className="rounded-full border border-marino/15 bg-crema px-2.5 py-0.5 text-[10px] text-marino/70">
                                {actSessionLabel}
                              </span>
                            ) : null}
                            {isActHidden ? (
                              <span className="rounded-full border border-ladrillo/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                                Oculta
                              </span>
                            ) : null}
                          </div>
                              {activity.instructions ? (
                                <p className="mt-1.5 text-sm font-normal leading-relaxed text-marino/80">
                                  {activity.instructions}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-col items-end gap-2 text-right text-xs text-marino/70">
                              <div>
                                <p className="font-semibold text-marino">
                                  Valor: {activity.max_points} pts
                                </p>
                                {activity.due_at ? (
                                  <p className="mt-0.5">
                                    Entrega: {new Date(activity.due_at).toLocaleDateString("es-MX")}
                                  </p>
                                ) : null}
                              </div>
                              {isAdmin ? (
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => handleToggleActivityVisibility(activity)}
                                    className="cursor-pointer rounded border border-marino/20 px-2.5 py-1 text-[11px] text-marino hover:bg-marino/5"
                                  >
                                    {isActHidden ? "Publicar" : "Ocultar"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => handleDeleteActivity(activity)}
                                    className="cursor-pointer rounded border border-ladrillo/35 px-2.5 py-1 text-[11px] text-ladrillo hover:bg-ladrillo/10"
                                  >
                                    Eliminar
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>

                        <div className="flex flex-wrap items-center gap-3">
                          {activity.external_url ? (
                            <a
                              href={activity.external_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-[10px] border border-marino/20 bg-crema px-3.5 py-1.5 text-xs font-medium text-marino hover:border-marino"
                            >
                              Abrir guía externa ↗
                            </a>
                          ) : null}

                          {rubric ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRubricId(rubricOpen ? null : activity.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-[10px] bg-marino px-3.5 py-1.5 text-xs font-medium text-dorado cursor-pointer"
                            >
                              {rubricOpen
                                ? `Ocultar rúbrica (${rubric.title})`
                                : `Ver rúbrica · ${rubric.title}`}
                            </button>
                          ) : null}
                        </div>

                        {/* Rúbrica expandida */}
                        {rubric && rubricOpen ? (
                          <div className="rounded-[16px] bg-marino p-5 text-crema space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                                  Rúbrica evaluativa
                                </p>
                                <p className="mt-0.5 text-sm font-medium">{rubric.title}</p>
                              </div>
                              {isAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRubric(rubric)}
                                  className="cursor-pointer rounded border border-ladrillo-suave/40 px-2.5 py-1 text-[11px] text-ladrillo-suave hover:bg-ladrillo/20"
                                >
                                  Eliminar rúbrica
                                </button>
                              ) : null}
                            </div>
                            <div className="space-y-2.5">
                              {rubric.criteria.map((crit) => (
                                <div
                                  key={crit.id}
                                  className="rounded-[12px] border border-crema/12 bg-marino-elevado/70 p-3.5"
                                >
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-crema">{crit.title}</span>
                                    <span className="tabular-nums font-semibold text-dorado">
                                      Hasta {crit.max_points} pts
                                    </span>
                                  </div>
                                  {crit.description ? (
                                    <p className="mt-1 text-xs font-light text-crema/70">
                                      {crit.description}
                                    </p>
                                  ) : null}
                                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    {crit.levels.map((lvl) => (
                                      <div
                                        key={lvl.id}
                                        className="rounded-[8px] border border-crema/10 bg-marino/70 px-2.5 py-2 text-[11px]"
                                      >
                                        <p className="font-semibold text-crema">
                                          {lvl.label} · {lvl.points} pts
                                        </p>
                                        {lvl.description ? (
                                          <p className="mt-0.5 text-crema/65">{lvl.description}</p>
                                        ) : null}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {/* Vista de entrega del estudiante */}
                        {!isAdmin ? (
                          <div className="border-t border-marino/10 pt-4 space-y-3">
                            {ownSubmission ? (
                              <div className="rounded-[14px] border border-marino/15 bg-crema p-4 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold uppercase tracking-[0.1em] text-marino">
                                    Tu entrega registrada (
                                    {LINK_LABELS[ownSubmission.link_kind] ?? "Enlace"})
                                  </span>
                                  <a
                                    href={ownSubmission.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-marino underline"
                                  >
                                    Abrir enlace enviado ↗
                                  </a>
                                </div>
                                {ownSubmission.feedback_released ? (
                                  <div className="mt-2 rounded-[10px] bg-marino p-3.5 text-xs text-crema">
                                    <p className="font-semibold text-dorado">
                                      Calificación: {ownSubmission.score ?? "—"} /{" "}
                                      {activity.max_points} pts
                                    </p>
                                    {ownSubmission.feedback ? (
                                      <p className="mt-1 font-light leading-relaxed text-crema/90">
                                        {ownSubmission.feedback}
                                      </p>
                                    ) : null}
                                  </div>
                                ) : (
                                  <p className="text-xs text-marino/65">
                                    En espera de retroalimentación de la Mesa Directiva.
                                  </p>
                                )}
                              </div>
                            ) : null}

                            {!ownSubmission?.feedback_released ? (
                              <form
                                action={(fd) => handleSubmitLink(activity.id, fd)}
                                className="grid grid-cols-1 gap-3 sm:grid-cols-12"
                              >
                                <input type="hidden" name="activityId" value={activity.id} />
                                <Input
                                  name="url"
                                  type="url"
                                  defaultValue={ownSubmission?.url ?? ""}
                                  placeholder="Pega tu enlace https://drive.google.com/... o https://docs.google.com/..."
                                  required
                                  className="sm:col-span-7"
                                />
                                <Input
                                  name="comment"
                                  defaultValue={ownSubmission?.comment ?? ""}
                                  placeholder="Nota opcional para la Mesa"
                                  className="sm:col-span-3"
                                />
                                <Button
                                  type="submit"
                                  disabled={isPending}
                                  className="sm:col-span-2"
                                >
                                  {ownSubmission ? "Actualizar" : "Entregar"}
                                </Button>
                              </form>
                            ) : null}
                          </div>
                        ) : (
                          /* Vista de evaluación para Mesa Directiva */
                          <div className="border-t border-marino/10 pt-4 space-y-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-marino/65">
                              Entregas recibidas ({activity.submissions.length})
                            </p>
                            {activity.submissions.length === 0 ? (
                              <p className="text-xs text-marino/60">
                                Aún no hay entregas de estudiantes para esta actividad.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {activity.submissions.map((sub) => (
                                  <AdminGradeCard
                                    key={sub.id}
                                    submission={sub}
                                    maxPoints={activity.max_points}
                                    disabled={isPending}
                                    onSave={(score, feedback, release) =>
                                      handleGrade(activity.id, sub.id, score, feedback, release)
                                    }
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                  );
                })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function AdminGradeCard({
  submission,
  maxPoints,
  disabled,
  onSave,
}: {
  submission: SubmissionDTO;
  maxPoints: number;
  disabled: boolean;
  onSave: (score: number, feedback: string, release: boolean) => void;
}) {
  const [score, setScore] = useState<string>(
    submission.score !== null ? String(submission.score) : ""
  );
  const [feedback, setFeedback] = useState<string>(submission.feedback ?? "");
  const [release, setRelease] = useState<boolean>(submission.feedback_released);

  return (
    <div className="rounded-[14px] border border-marino/12 bg-crema p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-marino">{submission.student_name}</p>
          {submission.comment ? (
            <p className="text-xs text-marino/65">Nota: {submission.comment}</p>
          ) : null}
        </div>
        <a
          href={submission.url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-marino px-3 py-1 text-xs font-medium text-dorado"
        >
          Abrir entrega ({LINK_LABELS[submission.link_kind] ?? "Enlace"}) ↗
        </a>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <Input
          type="number"
          min={0}
          max={maxPoints}
          value={score}
          onChange={(e) => setScore(e.target.value)}
          placeholder={`Puntaje / ${maxPoints}`}
          className="sm:col-span-3"
        />
        <Input
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Retroalimentación cualitativa para el miembro"
          className="sm:col-span-6"
        />
        <Button
          type="button"
          size="sm"
          disabled={disabled}
          className="sm:col-span-3"
          onClick={() => onSave(Number(score) || 0, feedback, release)}
        >
          Guardar nota
        </Button>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-marino/75 cursor-pointer">
        <input
          type="checkbox"
          checked={release}
          onChange={(e) => setRelease(e.target.checked)}
        />
        Publicar retroalimentación y calificación al estudiante
      </label>
    </div>
  );
}
