"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAuthenticatedProfile, requireClubAdminProfile } from "@/lib/auth/guards";
import type { CommitteeLivePayload } from "@/lib/mun/demo";

export interface MunActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

export async function uploadMunDocumentAction(
  formData: FormData
): Promise<MunActionResult> {
  const profile = await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const committeeId = String(formData.get("committeeId") ?? "").trim() || null;
  const committeeSlug = String(formData.get("committeeSlug") ?? "").trim();
  const delegationId = String(formData.get("delegationId") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "other").trim();
  const file = formData.get("file");

  if (!title || title.length < 2) {
    return { ok: false, error: "Escribe un título claro para el documento PDF." };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Selecciona un archivo PDF para cargar." };
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return { ok: false, error: "En Modo MUN solo se admiten archivos en formato PDF." };
  }

  if (file.size > MAX_PDF_BYTES) {
    return { ok: false, error: "El PDF supera el límite de 20 MB." };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const stamp = Date.now();
  let storagePath = `general/${stamp}_${safeName}`;
  if (committeeId && delegationId && (category === "position_paper" || category === "draft_resolution")) {
    storagePath = `committees/${committeeId}/delegations/${delegationId}/${stamp}_${safeName}`;
  } else if (committeeId) {
    storagePath = `committees/${committeeId}/${stamp}_${safeName}`;
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("mun-documents")
    .upload(storagePath, buffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    return { ok: false, error: `Error al subir PDF: ${uploadError.message}` };
  }

  const { error: insertError } = await supabase.from("mun_documents").insert({
    committee_id: committeeId,
    category,
    title,
    storage_path: storagePath,
    file_name: file.name,
    size_bytes: file.size,
    delegation_id: delegationId,
    uploaded_by: profile.id,
  });

  if (insertError) {
    await supabase.storage.from("mun-documents").remove([storagePath]);
    return { ok: false, error: insertError.message };
  }

  if (committeeSlug) {
    revalidatePath(`/mun/${committeeSlug}`);
    revalidatePath(`/mun/${committeeSlug}/mesa`);
  }
  return { ok: true, message: "Documento PDF cargado y disponible en el comité." };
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

export async function addCommitteeTopicAction(formData: FormData): Promise<MunActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const committeeId = String(formData.get("committeeId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const backgroundSummary = String(formData.get("backgroundSummary") ?? "").trim();
  const position = Number(formData.get("position") ?? 1);

  if (!committeeId || title.length < 3) {
    return { ok: false, error: "Escribe el nombre del tópico." };
  }

  const { error } = await supabase.from("committee_topics").insert({
    committee_id: committeeId,
    title,
    background_summary: backgroundSummary,
    position: Number.isFinite(position) && position > 0 ? position : 1,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Tópico agregado al comité." };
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

  if (kind === "delegate" && delegationName) {
    const { error: delErr } = await supabase.from("delegations").insert({
      committee_id: committeeId,
      name: delegationName,
      sort_key: delegationName,
      delegation_type: delegationType,
      member_id: memberRow.id,
    });
    if (delErr) return { ok: false, error: delErr.message };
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
    sort_key: name,
    delegation_type: delegationType,
    member_id: null,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/admin/comites/${committeeId}`);
  return { ok: true, message: "Delegación agregada al padrón del comité." };
}
