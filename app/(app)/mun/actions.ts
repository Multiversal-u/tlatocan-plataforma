"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAuthenticatedProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import {
  MAX_COMMITTEE_TOPICS,
  type CommitteeLivePayload,
  type CommitteeTopicDTO,
  type MunDocCategory,
} from "@/lib/mun/demo";

export interface MunActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  topic?: CommitteeTopicDTO;
  documentId?: string;
}

const VALID_DOC_CATEGORIES = new Set<MunDocCategory>([
  "handbook",
  "committee_guide",
  "protocol",
  "position_paper",
  "working_paper",
  "draft_resolution",
  "resolution",
  "other",
]);

const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

/**
 * Registra en public.mun_documents un PDF ya subido directamente desde el navegador
 * a Supabase Storage (evita el límite de 4.5 MB de Vercel en Server Actions).
 */
export async function registerMunDocumentAction(input: {
  committeeId: string | null;
  committeeSlug?: string;
  scope: "general" | "committee";
  category: MunDocCategory;
  title: string;
  storagePath: string;
  sizeBytes: number;
  delegationId?: string | null;
  isOperator: boolean;
}): Promise<MunActionResult> {
  const profile = await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const title = input.title.trim();
  if (title.length < 2) {
    return { ok: false, error: "Escribe un título válido para el documento PDF." };
  }
  if (!VALID_DOC_CATEGORIES.has(input.category)) {
    return { ok: false, error: "Categoría de documento inválida." };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_PDF_BYTES) {
    return { ok: false, error: "El PDF debe pesar entre 1 byte y 20 MB." };
  }

  const scope = input.scope === "general" ? "general" : "committee";
  const committeeId = scope === "general" ? null : input.committeeId;
  if (scope === "committee" && !committeeId) {
    return { ok: false, error: "Falta el identificador del comité." };
  }

  // Para delegados (no operadores), RLS exige scope='committee', visibility='owner_and_staff',
  // owner_delegation_id propio y categoría position_paper o draft_resolution.
  const visibility = input.isOperator ? "participants" : "owner_and_staff";
  const ownerDelegationId = input.delegationId || null;

  if (!input.isOperator) {
    if (!ownerDelegationId) {
      return {
        ok: false,
        error: "Necesitas tener una delegación asignada en este comité para subir entregas.",
      };
    }
    if (input.category !== "position_paper" && input.category !== "draft_resolution") {
      return {
        ok: false,
        error: "Las delegaciones solo pueden subir Hoja de Postura o Anteproyecto / Resolución.",
      };
    }
  }

  const { data, error } = await supabase
    .from("mun_documents")
    .insert({
      committee_id: committeeId,
      scope,
      category: input.category,
      title,
      storage_path: input.storagePath,
      size_bytes: input.sizeBytes,
      visibility,
      owner_delegation_id: ownerDelegationId,
      uploaded_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    // Limpiar objeto huérfano en Storage con cliente admin si está disponible
    const cleaner = createSupabaseAdminClient() ?? supabase;
    await cleaner.storage.from("mun-documents").remove([input.storagePath]);
    return { ok: false, error: error.message };
  }

  if (input.committeeSlug) {
    revalidatePath(`/mun/${input.committeeSlug}`);
    revalidatePath(`/mun/${input.committeeSlug}/documentos`);
    revalidatePath(`/mun/${input.committeeSlug}/mesa`);
  }
  return {
    ok: true,
    documentId: data?.id,
    message: "Documento PDF cargado y registrado en el comité.",
  };
}

export async function toggleMunDocumentVisibilityAction(input: {
  documentId: string;
  committeeSlug?: string;
  nextVisibility: "participants" | "staff_only";
}): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("mun_documents")
    .update({ visibility: input.nextVisibility })
    .eq("id", input.documentId);

  if (error) return { ok: false, error: error.message };

  if (input.committeeSlug) {
    revalidatePath(`/mun/${input.committeeSlug}`);
    revalidatePath(`/mun/${input.committeeSlug}/documentos`);
  }
  return {
    ok: true,
    message:
      input.nextVisibility === "staff_only"
        ? "Documento ocultado a delegados (solo visible para Mesa)."
        : "Documento visible para todo el comité.",
  };
}

export async function deleteMunDocumentAction(input: {
  documentId: string;
  committeeSlug?: string;
}): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { data: doc, error: fetchErr } = await supabase
    .from("mun_documents")
    .select("storage_path")
    .eq("id", input.documentId)
    .single();

  if (fetchErr || !doc) {
    return { ok: false, error: "Documento no encontrado o sin permiso para eliminar." };
  }

  const { error: delErr } = await supabase
    .from("mun_documents")
    .delete()
    .eq("id", input.documentId);

  if (delErr) return { ok: false, error: delErr.message };

  await supabase.storage.from("mun-documents").remove([doc.storage_path]);

  if (input.committeeSlug) {
    revalidatePath(`/mun/${input.committeeSlug}`);
    revalidatePath(`/mun/${input.committeeSlug}/documentos`);
  }
  return { ok: true, message: "Documento PDF eliminado definitivamente." };
}

export async function publishCommitteeLiveStateAction(
  committeeId: string,
  payload: CommitteeLivePayload
): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase.from("committee_state").upsert(
    {
      committee_id: committeeId,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "committee_id" }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/**
 * Permite a la Mesa del Comité (staff) o a la Mesa Directiva del Club (club_admin)
 * agregar hasta 3 tópicos por comité (RLS topics_operator_write valida el permiso).
 */
export async function addCommitteeTopicAction(formData: FormData): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const committeeId = String(formData.get("committeeId") ?? "").trim();
  const committeeSlug = String(formData.get("committeeSlug") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(
    formData.get("description") ?? formData.get("backgroundSummary") ?? ""
  ).trim();
  const historicalCutoffRaw = String(formData.get("historicalCutoff") ?? "").trim();

  if (!committeeId || title.length < 3) {
    return { ok: false, error: "Escribe el nombre del tópico (mínimo 3 caracteres)." };
  }

  const { count } = await supabase
    .from("committee_topics")
    .select("id", { count: "exact", head: true })
    .eq("committee_id", committeeId);

  if ((count ?? 0) >= MAX_COMMITTEE_TOPICS) {
    return {
      ok: false,
      error: `Cada comité admite un máximo de ${MAX_COMMITTEE_TOPICS} tópicos.`,
    };
  }

  const nextPosition = (count ?? 0) + 1;
  const { data, error } = await supabase
    .from("committee_topics")
    .insert({
      committee_id: committeeId,
      title,
      description,
      historical_cutoff: historicalCutoffRaw || null,
      position: nextPosition,
      is_current: nextPosition === 1,
    })
    .select("id, position, title, description, historical_cutoff, is_current")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message.includes("policy")
        ? "Solo la Mesa de este comité o la Mesa Directiva del Club puede gestionar tópicos."
        : error?.message ?? "No se pudo agregar el tópico.",
    };
  }

  revalidatePath(`/admin/comites/${committeeId}`);
  if (committeeSlug) {
    revalidatePath(`/mun/${committeeSlug}`);
    revalidatePath(`/mun/${committeeSlug}/mesa`);
    revalidatePath(`/mun/${committeeSlug}/proyeccion`);
  }
  return {
    ok: true,
    topic: data as CommitteeTopicDTO,
    message: `Tópico ${nextPosition} agregado al comité.`,
  };
}

export async function updateCommitteeTopicAction(input: {
  topicId: string;
  committeeId: string;
  committeeSlug?: string;
  title: string;
  description: string;
  historicalCutoff?: string | null;
}): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const title = input.title.trim();
  if (title.length < 3) {
    return { ok: false, error: "El título del tópico debe tener al menos 3 caracteres." };
  }

  const { data, error } = await supabase
    .from("committee_topics")
    .update({
      title,
      description: input.description.trim(),
      historical_cutoff: input.historicalCutoff || null,
    })
    .eq("id", input.topicId)
    .eq("committee_id", input.committeeId)
    .select("id, position, title, description, historical_cutoff, is_current")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo actualizar." };

  revalidatePath(`/admin/comites/${input.committeeId}`);
  if (input.committeeSlug) {
    revalidatePath(`/mun/${input.committeeSlug}`);
    revalidatePath(`/mun/${input.committeeSlug}/mesa`);
  }
  return { ok: true, topic: data as CommitteeTopicDTO, message: "Tópico actualizado." };
}

export async function deleteCommitteeTopicAction(input: {
  topicId: string;
  committeeId: string;
  committeeSlug?: string;
}): Promise<MunActionResult> {
  await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("committee_topics")
    .delete()
    .eq("id", input.topicId)
    .eq("committee_id", input.committeeId);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/comites/${input.committeeId}`);
  if (input.committeeSlug) {
    revalidatePath(`/mun/${input.committeeSlug}`);
    revalidatePath(`/mun/${input.committeeSlug}/mesa`);
  }
  return { ok: true, message: "Tópico eliminado." };
}

export async function assignCommitteeParticipantAction(
  formData: FormData
): Promise<MunActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const committeeId = String(formData.get("committeeId") ?? "").trim();
  const userId = String(formData.get("userId") ?? "").trim();
  const kind = String(formData.get("kind") ?? "delegate") as "delegate" | "staff";
  const staffRole = String(formData.get("staffRole") ?? "").trim() || null;
  const delegationName = String(formData.get("delegationName") ?? "").trim();
  const delegationType = String(formData.get("delegationType") ?? "member") as
    | "member"
    | "observer"
    | "veto";

  if (!committeeId || !userId) {
    return { ok: false, error: "Selecciona un usuario para asignar." };
  }

  const { data: memberRow, error: memberErr } = await supabase
    .from("committee_members")
    .upsert(
      {
        committee_id: committeeId,
        user_id: userId,
        kind,
        staff_role: kind === "staff" ? staffRole ?? "moderator" : null,
      },
      { onConflict: "committee_id,user_id" }
    )
    .select("id")
    .single();

  if (memberErr || !memberRow) {
    return { ok: false, error: memberErr?.message ?? "No se pudo asignar el usuario." };
  }

  // Si pasa a Mesa de Comité, liberar cualquier delegación previamente ocupada por este miembro
  if (kind === "staff") {
    await supabase
      .from("delegations")
      .update({ member_id: null })
      .eq("member_id", memberRow.id);
  } else if (delegationName) {
    // Verificar si ya tiene delegación en este comité para actualizarla o crear una nueva
    const { data: existingDel } = await supabase
      .from("delegations")
      .select("id")
      .eq("member_id", memberRow.id)
      .maybeSingle();

    if (existingDel) {
      const { error: updErr } = await supabase
        .from("delegations")
        .update({
          name: delegationName,
          sort_key: delegationName.toLowerCase(),
          delegation_type: delegationType,
        })
        .eq("id", existingDel.id);
      if (updErr) return { ok: false, error: updErr.message };
    } else {
      const { error: delErr } = await supabase.from("delegations").insert({
        committee_id: committeeId,
        name: delegationName,
        sort_key: delegationName.toLowerCase(),
        delegation_type: delegationType,
        member_id: memberRow.id,
      });
      if (delErr) return { ok: false, error: delErr.message };
    }
  }

  revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Asignación guardada en el comité." };
}

export async function addVacantDelegationAction(
  formData: FormData
): Promise<MunActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const committeeId = String(formData.get("committeeId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const delegationType = String(formData.get("delegationType") ?? "member") as
    | "member"
    | "observer"
    | "veto";

  if (!committeeId || name.length < 2) {
    return { ok: false, error: "Indica el nombre de la delegación o representación." };
  }

  const { error } = await supabase.from("delegations").insert({
    committee_id: committeeId,
    name,
    sort_key: name.toLowerCase(),
    delegation_type: delegationType,
    member_id: null,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Delegación agregada al padrón del comité." };
}

export async function deleteDelegationAction(formData: FormData): Promise<MunActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const delegationId = String(formData.get("delegationId") ?? "").trim();
  const committeeId = String(formData.get("committeeId") ?? "").trim();
  if (!delegationId) return { ok: false, error: "Delegación inválida." };

  const { error } = await supabase.from("delegations").delete().eq("id", delegationId);
  if (error) return { ok: false, error: error.message };

  if (committeeId) revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Delegación eliminada del padrón." };
}

export async function removeCommitteeMemberAction(formData: FormData): Promise<MunActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const memberId = String(formData.get("memberId") ?? "").trim();
  const committeeId = String(formData.get("committeeId") ?? "").trim();
  if (!memberId) return { ok: false, error: "Miembro inválido." };

  const { error } = await supabase.from("committee_members").delete().eq("id", memberId);
  if (error) return { ok: false, error: error.message };

  if (committeeId) revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Participante retirado del comité." };
}
