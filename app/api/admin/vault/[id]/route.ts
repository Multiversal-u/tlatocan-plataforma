import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        demo: true,
        error:
          "Modo local sin Supabase Storage. Al ejecutar 0006_audit_and_mesa_vault.sql en Supabase, esta ruta genera enlaces firmados temporales (120 s) desde el bucket privado club-vault exclusivo de Mesa Directiva.",
      },
      { status: 200 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Cliente Supabase no disponible." }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  // Verificar explícitamente nivel club_admin además del RLS
  const { data: profile } = await supabase
    .from("profiles")
    .select("account_level, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active || profile.account_level !== "club_admin") {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente a la Mesa Directiva del Club." },
      { status: 403 }
    );
  }

  const { data: doc, error } = await supabase
    .from("club_vault_documents")
    .select("id, title, file_name, mime_type, storage_path")
    .eq("id", id)
    .single();

  if (error || !doc) {
    return NextResponse.json({ error: "Archivo no encontrado." }, { status: 404 });
  }

  const { data: signed, error: signError } = await supabase.storage
    .from("club-vault")
    .createSignedUrl(doc.storage_path, 120);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: signError?.message ?? "No se pudo firmar el enlace del archivo." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    id: doc.id,
    title: doc.title,
    fileName: doc.file_name,
    mimeType: doc.mime_type,
    url: signed.signedUrl,
    expiresInSeconds: 120,
  });
}
