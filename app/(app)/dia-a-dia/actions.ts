"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireClubAdminProfile, requireInternalProfile } from "@/lib/auth/guards";
import { classifyExternalLink, isValidHttpsUrl } from "@/lib/links";
import { createSubmissionSchema } from "@/lib/validators";

export interface DiaADiaActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function createLearningSessionAction(
  formData: FormData
): Promise<DiaADiaActionResult> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const title = String(formData.get("title") ?? "").trim();
  const sessionDate = String(formData.get("sessionDate") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const published = String(formData.get("published") ?? "true") === "true";

  if (title.length < 2 || !sessionDate) {
    return { ok: false, error: "Indica título y fecha para la sesión." };
  }

  const { error } = await supabase.from("learning_sessions").insert({
    title,
    session_date: sessionDate,
    description,
    published,
    created_by: admin.id,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Sesión publicada en Día a día." };
}

export async function addMaterialAction(
  formData: FormData
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const sessionIdRaw = String(formData.get("sessionId") ?? "").trim();
  const sessionId = sessionIdRaw || null;
  const title = String(formData.get("title") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();

  if (title.length < 2) {
    return { ok: false, error: "Escribe el título del material." };
  }
  if (!isValidHttpsUrl(url)) {
    return {
      ok: false,
      error: "En Día a día solo se permiten enlaces externos HTTPS (Drive, Docs, Notion, Canva).",
    };
  }

  const classified = classifyExternalLink(url);
  const { error } = await supabase.from("materials").insert({
    session_id: sessionId,
    title,
    url,
    kind: classified.kind,
  });

  if (error) {
    if (!sessionId && error.message.toLowerCase().includes("null value")) {
      return {
        ok: false,
        error:
          "Ejecuta 0009_standalone_dia_a_dia.sql en Supabase → SQL Editor para subir materiales sin seleccionar sesión.",
      };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/dia-a-dia");
  return { ok: true, message: `Material agregado (${classified.label}).` };
}

export async function createRubricAction(input: {
  title: string;
  description: string;
  criteria: Array<{
    title: string;
    description: string;
    maxPoints: number;
    levels: Array<{ label: string; description: string; points: number }>;
  }>;
}): Promise<DiaADiaActionResult & { rubricId?: string }> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  if (input.title.trim().length < 2 || input.criteria.length === 0) {
    return { ok: false, error: "La rúbrica requiere un título y al menos un criterio." };
  }

  const { data: rubric, error: rubricError } = await supabase
    .from("rubrics")
    .insert({
      title: input.title.trim(),
      description: input.description.trim(),
      created_by: admin.id,
    })
    .select("id")
    .single();

  if (rubricError || !rubric) {
    return { ok: false, error: rubricError?.message ?? "No se pudo crear la rúbrica." };
  }

  for (let i = 0; i < input.criteria.length; i += 1) {
    const c = input.criteria[i];
    const { data: criterion, error: critError } = await supabase
      .from("rubric_criteria")
      .insert({
        rubric_id: rubric.id,
        title: c.title.trim(),
        description: c.description.trim(),
        max_points: c.maxPoints,
        position: i,
      })
      .select("id")
      .single();

    if (critError || !criterion) {
      return { ok: false, error: critError?.message ?? "Error al guardar criterio." };
    }

    if (c.levels.length > 0) {
      const { error: levelsError } = await supabase.from("rubric_levels").insert(
        c.levels.map((l, idx) => ({
          criterion_id: criterion.id,
          label: l.label.trim(),
          description: l.description.trim(),
          points: l.points,
          position: idx,
        }))
      );
      if (levelsError) return { ok: false, error: levelsError.message };
    }
  }

  revalidatePath("/dia-a-dia");
  return { ok: true, rubricId: rubric.id, message: "Rúbrica guardada." };
}

export async function createActivityAction(
  formData: FormData
): Promise<DiaADiaActionResult> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const sessionIdRaw = String(formData.get("sessionId") ?? "").trim();
  const sessionId = sessionIdRaw || null;
  const title = String(formData.get("title") ?? "").trim();
  const instructions = String(formData.get("instructions") ?? "").trim();
  const externalUrlRaw = String(formData.get("externalUrl") ?? "").trim();
  const rubricIdRaw = String(formData.get("rubricId") ?? "").trim();
  const dueAtRaw = String(formData.get("dueAt") ?? "").trim();
  const maxPoints = Number(formData.get("maxPoints") ?? 100);

  if (title.length < 2) {
    return { ok: false, error: "Escribe el título de la actividad o tarea." };
  }
  if (externalUrlRaw && !isValidHttpsUrl(externalUrlRaw)) {
    return { ok: false, error: "El enlace de apoyo debe comenzar con https://." };
  }

  let dueAtIso: string | null = null;
  if (dueAtRaw) {
    const parsedDate = new Date(dueAtRaw);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "La fecha límite proporcionada no es válida." };
    }
    dueAtIso = parsedDate.toISOString();
  }

  const { error } = await supabase.from("activities").insert({
    session_id: sessionId,
    title,
    instructions,
    external_url: externalUrlRaw || null,
    rubric_id: rubricIdRaw || null,
    due_at: dueAtIso,
    max_points: Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 100,
    published: true,
    created_by: admin.id,
  });

  if (error) {
    if (!sessionId && error.message.toLowerCase().includes("null value")) {
      return {
        ok: false,
        error:
          "Ejecuta 0009_standalone_dia_a_dia.sql en Supabase → SQL Editor para crear tareas sin seleccionar sesión.",
      };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Actividad publicada en Día a día." };
}

export async function submitActivityLinkAction(
  formData: FormData
): Promise<DiaADiaActionResult> {
  const profile = await requireInternalProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const parsed = createSubmissionSchema.safeParse({
    activityId: String(formData.get("activityId") ?? ""),
    url: String(formData.get("url") ?? ""),
    comment: String(formData.get("comment") ?? ""),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enlace inválido." };
  }

  const classified = classifyExternalLink(parsed.data.url);
  const { error } = await supabase.from("submissions").upsert(
    {
      activity_id: parsed.data.activityId,
      student_id: profile.id,
      url: parsed.data.url,
      link_kind: classified.kind,
      comment: parsed.data.comment,
      submitted_at: new Date().toISOString(),
    },
    { onConflict: "activity_id,student_id" }
  );

  if (error) {
    return {
      ok: false,
      error:
        error.message.includes("policy")
          ? "Esta entrega ya fue calificada y no puede modificarse."
          : error.message,
    };
  }

  revalidatePath("/dia-a-dia");
  return { ok: true, message: `Entrega registrada (${classified.label}).` };
}

export async function gradeSubmissionAction(input: {
  submissionId: string;
  feedback: string;
  score: number;
  releaseFeedback: boolean;
  criterionScores?: Array<{
    criterionId: string;
    levelId: string | null;
    points: number;
    comment?: string;
  }>;
}): Promise<DiaADiaActionResult> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("submissions")
    .update({
      feedback: input.feedback.trim(),
      score: input.score,
      graded_by: admin.id,
      graded_at: new Date().toISOString(),
      feedback_released: input.releaseFeedback,
    })
    .eq("id", input.submissionId);

  if (error) return { ok: false, error: error.message };

  if (input.criterionScores && input.criterionScores.length > 0) {
    const { error: scoreError } = await supabase
      .from("submission_rubric_scores")
      .upsert(
        input.criterionScores.map((c) => ({
          submission_id: input.submissionId,
          criterion_id: c.criterionId,
          level_id: c.levelId,
          points: c.points,
          comment: c.comment ?? "",
        })),
        { onConflict: "submission_id,criterion_id" }
      );
    if (scoreError) return { ok: false, error: scoreError.message };
  }

  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Evaluación guardada." };
}

export async function createAttendanceSessionAction(
  formData: FormData
): Promise<DiaADiaActionResult & { sessionId?: string }> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const title = String(formData.get("title") ?? "").trim();
  const sessionDate = String(formData.get("sessionDate") ?? "").trim();

  if (!title || !sessionDate) {
    return { ok: false, error: "Indica título y fecha del pase de lista." };
  }

  const { data, error } = await supabase
    .from("attendance_sessions")
    .insert({
      title,
      session_date: sessionDate,
      opened_by: admin.id,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo abrir la sesión." };

  revalidatePath("/dia-a-dia/pase-de-lista");
  return { ok: true, sessionId: data.id, message: "Pase de lista creado." };
}

export async function saveAttendanceRecordsAction(input: {
  attendanceSessionId: string;
  records: Array<{
    memberId: string;
    status: "present" | "late" | "absent" | "excused";
    note?: string;
  }>;
}): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("attendance_records").upsert(
    input.records.map((r) => ({
      attendance_session_id: input.attendanceSessionId,
      member_id: r.memberId,
      status: r.status,
      note: r.note ?? "",
      recorded_at: new Date().toISOString(),
    })),
    { onConflict: "attendance_session_id,member_id" }
  );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia/pase-de-lista");
  return { ok: true, message: "Asistencia guardada." };
}

export async function toggleLearningSessionPublishedAction(
  sessionId: string,
  published: boolean
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("learning_sessions")
    .update({ published })
    .eq("id", sessionId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return {
    ok: true,
    message: published ? "Sesión visible para miembros." : "Sesión ocultada a miembros.",
  };
}

export async function deleteLearningSessionAction(
  sessionId: string
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("learning_sessions").delete().eq("id", sessionId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Sesión eliminada." };
}

export async function toggleMaterialPublishedAction(
  materialId: string,
  published: boolean
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("materials")
    .update({ published })
    .eq("id", materialId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return {
    ok: true,
    message: published ? "Material visible para miembros." : "Material ocultado a miembros.",
  };
}

export async function deleteMaterialAction(
  materialId: string
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("materials").delete().eq("id", materialId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Material eliminado." };
}

export async function toggleActivityPublishedAction(
  activityId: string,
  published: boolean
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("activities")
    .update({ published })
    .eq("id", activityId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return {
    ok: true,
    message: published ? "Actividad visible para miembros." : "Actividad ocultada a miembros.",
  };
}

export async function deleteActivityAction(
  activityId: string
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("activities").delete().eq("id", activityId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Actividad eliminada." };
}

export async function deleteRubricAction(rubricId: string): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("rubrics").delete().eq("id", rubricId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia");
  return { ok: true, message: "Rúbrica eliminada." };
}

export async function deleteAttendanceSessionAction(
  attendanceSessionId: string
): Promise<DiaADiaActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("attendance_sessions")
    .delete()
    .eq("id", attendanceSessionId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dia-a-dia/pase-de-lista");
  return { ok: true, message: "Pase de lista eliminado." };
}
