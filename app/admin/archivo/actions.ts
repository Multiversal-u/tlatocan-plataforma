"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireClubAdminProfile } from "@/lib/auth/guards";

export type VaultCategory =
  | "oficio"
  | "acta"
  | "estatuto"
  | "convenio"
  | "finanzas"
  | "constancia"
  | "formato_manual"
  | "memoria_grafica"
  | "otro";

export interface VaultDocDTO {
  id: string;
  title: string;
  category: VaultCategory;
  folio: string;
  issued_date: string | null;
  notes: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  archived?: boolean;
  created_at: string;
  demo_url?: string;
}

const VALID_CATEGORIES = new Set<VaultCategory>([
  "oficio",
  "acta",
  "estatuto",
  "convenio",
  "finanzas",
  "constancia",
  "formato_manual",
  "memoria_grafica",
  "otro",
]);

const MAX_VAULT_BYTES = 25 * 1024 * 1024; // 25 MB

export async function registerVaultDocumentAction(input: {
  title: string;
  category: VaultCategory;
  folio: string;
  issuedDate: string | null;
  notes: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<{ ok: boolean; error?: string; doc?: VaultDocDTO }> {
  const admin = await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const title = input.title.trim();
  if (title.length < 2) {
    return { ok: false, error: "Escribe un título claro para el documento." };
  }
  if (!VALID_CATEGORIES.has(input.category)) {
    return { ok: false, error: "Categoría inválida." };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_VAULT_BYTES) {
    return { ok: false, error: "El archivo supera el límite permitido de 25 MB." };
  }

  const { data, error } = await supabase
    .from("club_vault_documents")
    .insert({
      title,
      category: input.category,
      folio: input.folio.trim(),
      issued_date: input.issuedDate || null,
      notes: input.notes.trim(),
      storage_path: input.storagePath,
      file_name: input.fileName,
      mime_type: input.mimeType || "application/pdf",
      size_bytes: input.sizeBytes,
      uploaded_by: admin.id,
    })
    .select(
      "id, title, category, folio, issued_date, notes, storage_path, file_name, mime_type, size_bytes, created_at"
    )
    .single();

  if (error || !data) {
    await supabase.storage.from("club-vault").remove([input.storagePath]);
    return { ok: false, error: error?.message ?? "No se pudo registrar el archivo." };
  }

  revalidatePath("/admin/archivo");
  return { ok: true, doc: data as VaultDocDTO };
}

export async function deleteVaultDocumentAction(id: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { data: existing, error: fetchErr } = await supabase
    .from("club_vault_documents")
    .select("storage_path")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    return { ok: false, error: "Archivo no encontrado." };
  }

  const { error: delErr } = await supabase
    .from("club_vault_documents")
    .delete()
    .eq("id", id);

  if (delErr) return { ok: false, error: delErr.message };

  await supabase.storage.from("club-vault").remove([existing.storage_path]);
  revalidatePath("/admin/archivo");
  return { ok: true };
}

export async function toggleVaultArchivedAction(
  id: string,
  archived: boolean
): Promise<{ ok: boolean; error?: string }> {
  await requireClubAdminProfile();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase no está configurado." };

  const { error } = await supabase
    .from("club_vault_documents")
    .update({ archived })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/archivo");
  return { ok: true };
}
