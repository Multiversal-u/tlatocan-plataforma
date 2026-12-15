"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  tryCreateSupabaseAdminClient,
} from "@/lib/supabase/admin";
import {
  requireClubAdminProfile,
  requireClubPresidentProfile,
} from "@/lib/auth/guards";
import type { AccountLevel } from "@/lib/auth/types";
import {
  createCommitteeSchema,
  createExternalUserSchema,
  httpsUrlSchema,
} from "@/lib/validators";
import { classifyExternalLink } from "@/lib/links";

export interface AdminActionResult {
  error?: string;
  success?: string;
}

export async function approveApplicationAction(formData: FormData) {
  await requireClubAdminProfile();
  const id = String(formData.get("applicationId") ?? "");
  const note = String(formData.get("note") ?? "");
  const supabase = await createSupabaseServerClient();
  if (!supabase || !id) return;

  await supabase.rpc("approve_club_application", {
    p_application_id: id,
    p_note: note || null,
  });
  revalidatePath("/admin/solicitudes");
}

export async function rejectApplicationAction(formData: FormData) {
  await requireClubAdminProfile();
  const id = String(formData.get("applicationId") ?? "");
  const note = String(formData.get("note") ?? "");
  const supabase = await createSupabaseServerClient();
  if (!supabase || !id) return;

  await supabase.rpc("reject_club_application", {
    p_application_id: id,
    p_note: note || null,
  });
  revalidatePath("/admin/solicitudes");
}

export async function createExternalUserAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireClubAdminProfile();

  const parsed = createExternalUserSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    institution: formData.get("institution"),
    initialPassword: formData.get("initialPassword"),
    committeeId: formData.get("committeeId") ?? "",
    kind: formData.get("kind") ?? "delegate",
    staffRole: formData.get("staffRole") || undefined,
    delegationName: formData.get("delegationName") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los campos." };
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.initialPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        institution: parsed.data.institution,
      },
      app_metadata: {
        created_by_admin: "true",
        initial_level: "external",
        must_change_password: true,
        created_by: adminProfile.id,
      },
    });

    if (createErr || !created.user) {
      return {
        error: createErr?.message ?? "No se pudo crear la cuenta del externo.",
      };
    }

    if (parsed.data.committeeId) {
      const { data: cm, error: cmErr } = await admin
        .from("committee_members")
        .insert({
          committee_id: parsed.data.committeeId,
          user_id: created.user.id,
          kind: parsed.data.kind,
          staff_role: parsed.data.kind === "staff" ? parsed.data.staffRole ?? "moderator" : null,
        })
        .select("id")
        .single();

      if (cmErr) {
        return { error: `Cuenta creada, pero falló la asignación al comité: ${cmErr.message}` };
      }

      if (parsed.data.kind === "delegate" && parsed.data.delegationName && cm) {
        await admin.from("delegations").insert({
          committee_id: parsed.data.committeeId,
          name: parsed.data.delegationName,
          delegation_type: "member",
          member_id: cm.id,
          sort_key: parsed.data.delegationName.toLowerCase(),
        });
      }
    }

    revalidatePath("/admin/externos");
    return {
      success: `Cuenta de Externo MUN creada para ${parsed.data.fullName}. Entrega la contraseña inicial directamente al participante; se le pedirá cambiarla al iniciar sesión.`,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Error de servidor al crear usuario externo.",
    };
  }
}

export async function resetUserPasswordAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const caller = await requireClubAdminProfile();
  const userId = String(formData.get("userId") ?? "");
  const tempPassword = String(formData.get("tempPassword") ?? "");

  return resetPasswordDirectAction({ userId, tempPassword, callerId: caller.id, callerIsPresident: caller.is_president });
}

export async function resetPasswordDirectAction(input: {
  userId: string;
  tempPassword: string;
  callerId?: string;
  callerIsPresident?: boolean;
}): Promise<AdminActionResult> {
  const caller = await requireClubAdminProfile();
  const userId = input.userId.trim();
  const tempPassword = input.tempPassword.trim();

  if (!userId || tempPassword.length < 8) {
    return { error: "La contraseña temporal debe tener al menos 8 caracteres." };
  }
  if (tempPassword.length > 72) {
    return { error: "La contraseña temporal no puede exceder 72 caracteres." };
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: targetProfile } = await admin
      .from("profiles")
      .select("is_president")
      .eq("id", userId)
      .maybeSingle();

    // Ningún integrante puede restablecer la contraseña de la cuenta de Presidencia salvo la propia Presidencia
    if (targetProfile?.is_president && !caller.is_president) {
      return {
        error: "Solo la Presidencia puede restablecer el acceso maestro de una cuenta de Presidencia.",
      };
    }

    // Confirmar correo además de fijar clave temporal para destrabar registros sin confirmación
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: tempPassword,
      email_confirm: true,
    });
    if (error) return { error: error.message };

    const { error: profErr } = await admin
      .from("profiles")
      .update({ must_change_password: true })
      .eq("id", userId);
    if (profErr) {
      return {
        error: `La clave temporal se asignó, pero falló actualizar el estado del perfil: ${profErr.message}`,
      };
    }

    revalidatePath("/admin/externos");
    revalidatePath("/admin/miembros");
    return {
      success:
        "Contraseña temporal restablecida y correo verificado. Entrega la nueva clave al usuario; el sistema le pedirá cambiarla al iniciar sesión.",
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "No se pudo restablecer la contraseña.",
    };
  }
}

export async function setMemberGovernanceAction(input: {
  userId: string;
  accountLevel: AccountLevel;
  isPresident: boolean;
  boardTitle: string;
  isActive: boolean;
}): Promise<AdminActionResult> {
  await requireClubPresidentProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase no está configurado." };

  const userId = input.userId.trim();
  if (!userId) return { error: "Usuario inválido." };

  const cleanTitle =
    input.accountLevel === "club_admin"
      ? input.boardTitle.trim() || (input.isPresident ? "Presidencia" : "Mesa Directiva")
      : null;

  const { error } = await supabase.rpc("set_member_governance", {
    p_target_user_id: userId,
    p_account_level: input.accountLevel,
    p_is_president: input.accountLevel === "club_admin" ? input.isPresident : false,
    p_board_title: cleanTitle,
    p_is_active: input.isActive,
  });

  if (error) {
    if (error.message.includes("set_member_governance")) {
      return {
        error:
          "Ejecuta primero 0008_governance_and_proposal.sql en Supabase → SQL Editor para habilitar la gestión de Mesa Directiva desde la plataforma.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/admin/miembros");
  revalidatePath("/admin/externos");
  revalidatePath("/admin/solicitudes");
  revalidatePath("/dia-a-dia/pase-de-lista");
  return { success: "Cambios de rol y estado guardados correctamente." };
}

export async function createCommitteeAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireClubAdminProfile();

  const parsed = createCommitteeSchema.safeParse({
    name: formData.get("name"),
    acronym: formData.get("acronym"),
    slug: formData.get("slug"),
    description: formData.get("description") ?? "",
    engine: formData.get("engine"),
    vetoEnabled: formData.get("vetoEnabled") === "on",
    establishedTotal: formData.get("establishedTotal") ?? 15,
    startsAt: formData.get("startsAt") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del comité." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Supabase no está configurado en .env.local." };
  }

  const vetoAllowed = parsed.data.engine === "un" && parsed.data.vetoEnabled;

  const { data: committee, error } = await supabase
    .from("committees")
    .insert({
      name: parsed.data.name,
      acronym: parsed.data.acronym.toUpperCase(),
      slug: parsed.data.slug,
      description: parsed.data.description,
      engine: parsed.data.engine,
      status: "active",
      starts_at: parsed.data.startsAt || null,
      config: {
        veto_enabled: vetoAllowed,
        established_total: parsed.data.establishedTotal,
        default_speaker_seconds: 120,
      },
      created_by: adminProfile.id,
    })
    .select("id")
    .single();

  if (error || !committee) {
    return { error: error?.message ?? "No se pudo crear el comité." };
  }

  const topicTitle = String(formData.get("topicTitle") ?? "").trim();
  const historicalCutoff = String(formData.get("historicalCutoff") ?? "").trim();
  if (topicTitle) {
    await supabase.from("committee_topics").insert({
      committee_id: committee.id,
      title: topicTitle,
      historical_cutoff: historicalCutoff || null,
      position: 1,
      is_current: true,
    });
  }

  // Inicializar fila de estado operativo independiente para Realtime
  await supabase.from("committee_state").insert({
    committee_id: committee.id,
    phase: "roll_call",
  });

  revalidatePath("/admin/comites");
  revalidatePath("/mun");
  return { success: `Comité "${parsed.data.name}" creado y listo para operar.` };
}

export async function toggleCommitteeStatusAction(formData: FormData) {
  await requireClubAdminProfile();
  const committeeId = String(formData.get("committeeId") ?? "").trim();
  const nextStatus = String(formData.get("nextStatus") ?? "draft") as
    | "draft"
    | "active"
    | "archived";

  if (!committeeId || !["draft", "active", "archived"].includes(nextStatus)) return;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;

  await supabase.from("committees").update({ status: nextStatus }).eq("id", committeeId);
  revalidatePath("/admin/comites");
  revalidatePath(`/admin/comites/${committeeId}`);
  revalidatePath("/mun");
}

export async function deleteCommitteeAction(formData: FormData) {
  await requireClubAdminProfile();
  const committeeId = String(formData.get("committeeId") ?? "").trim();
  if (!committeeId) return;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return;

  // Limpiar primero archivos PDF del comité en Storage antes del CASCADE en Postgres
  const { data: docs } = await supabase
    .from("mun_documents")
    .select("storage_path")
    .eq("committee_id", committeeId);

  if (docs && docs.length > 0) {
    const paths = docs.map((d) => d.storage_path).filter(Boolean);
    if (paths.length > 0) {
      const cleaner = tryCreateSupabaseAdminClient() ?? supabase;
      await cleaner.storage.from("mun-documents").remove(paths);
    }
  }

  await supabase.from("committees").delete().eq("id", committeeId);
  revalidatePath("/admin/comites");
  revalidatePath("/mun");
}

export async function createLearningSessionAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase no configurado." };

  const title = String(formData.get("title") ?? "").trim();
  const sessionDate = String(formData.get("sessionDate") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!title || !sessionDate) {
    return { error: "Indica título y fecha de la sesión." };
  }

  const { error } = await supabase.from("learning_sessions").insert({
    title,
    session_date: sessionDate,
    description,
    published: true,
    created_by: adminProfile.id,
  });

  if (error) return { error: error.message };
  revalidatePath("/dia-a-dia");
  return { success: "Sesión publicada en Día a día." };
}

export async function createMaterialLinkAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase no configurado." };

  const sessionId = String(formData.get("sessionId") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();

  const urlCheck = httpsUrlSchema.safeParse(url);
  if (!urlCheck.success) return { error: urlCheck.error.issues[0]?.message };

  const classified = classifyExternalLink(url);
  const { error } = await supabase.from("materials").insert({
    session_id: sessionId,
    title,
    url: urlCheck.data,
    kind: classified.kind,
  });

  if (error) return { error: error.message };
  revalidatePath("/dia-a-dia");
  return { success: `Material (${classified.label}) añadido a la sesión.` };
}
