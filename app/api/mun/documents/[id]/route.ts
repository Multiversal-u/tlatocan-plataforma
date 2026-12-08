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
          "Modo local sin Supabase Storage. Al conectar tu proyecto de Supabase, esta ruta genera URLs firmadas temporales (120 s) desde el bucket privado mun-documents.",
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

  // RLS en mun_documents garantiza que el usuario solo lea documentos de sus comités o handbooks generales
  const { data: doc, error } = await supabase
    .from("mun_documents")
    .select("id, title, storage_path")
    .eq("id", id)
    .single();

  if (error || !doc) {
    return NextResponse.json({ error: "Documento no encontrado o sin acceso." }, { status: 404 });
  }

  const { data: signed, error: signError } = await supabase.storage
    .from("mun-documents")
    .createSignedUrl(doc.storage_path, 120);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: signError?.message ?? "No se pudo firmar el acceso al PDF." },
      { status: 500 }
    );
  }

  const fileName = doc.storage_path.split("/").pop() ?? `${doc.title}.pdf`;

  return NextResponse.json({
    id: doc.id,
    title: doc.title,
    fileName,
    url: signed.signedUrl,
    expiresInSeconds: 120,
  });
}
