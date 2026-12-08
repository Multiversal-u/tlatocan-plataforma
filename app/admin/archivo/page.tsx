import React from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SupabaseNotice } from "@/components/ui/Primitives";
import { ClubVaultClient } from "@/components/admin/ClubVaultClient";
import type { VaultDocDTO } from "./actions";

export const metadata = {
  title: "Archivo y oficios · Mesa Directiva · Tlatocan",
};

const DEMO_VAULT: VaultDocDTO[] = [
  {
    id: "demo-v1",
    title: "Oficio de solicitud de aulas y auditorio · Dirección FCA UNAM",
    category: "oficio",
    folio: "TLAT-OF-2026-004",
    issued_date: "2026-08-22",
    notes: "Turnado a Secretaría de Asuntos Estudiantiles FCA con acuse sellado.",
    storage_path: "oficio/demo.pdf",
    file_name: "TLAT-OF-2026-004-Auditorio-FCA.pdf",
    mime_type: "application/pdf",
    size_bytes: 642_000,
    created_at: "2026-08-22T15:00:00Z",
  },
  {
    id: "demo-v2",
    title: "Acta constitutiva y reglamento interno vigente del Club Tlatocan",
    category: "estatuto",
    folio: "TLAT-EST-2026-001",
    issued_date: "2026-08-10",
    notes: "Versión aprobada por la Mesa Directiva entrante.",
    storage_path: "estatuto/demo.pdf",
    file_name: "Reglamento-Interno-Tlatocan-2026.pdf",
    mime_type: "application/pdf",
    size_bytes: 1_210_000,
    created_at: "2026-08-10T12:00:00Z",
  },
];

export default async function AdminArchivoPage() {
  const configured = isSupabaseConfigured();
  let docs: VaultDocDTO[] = [];

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("club_vault_documents")
        .select(
          "id, title, category, folio, issued_date, notes, storage_path, file_name, mime_type, size_bytes, archived, created_at"
        )
        .order("created_at", { ascending: false });
      docs = (data ?? []) as VaultDocDTO[];
    }
  } else {
    docs = DEMO_VAULT;
  }

  return (
    <div className="space-y-6">
      {!configured ? (
        <SupabaseNotice context="Vista previa del archivo institucional de la Mesa Directiva. Al conectar Supabase y ejecutar 0006_audit_and_mesa_vault.sql, todos los archivos quedan aislados en el bucket privado club-vault." />
      ) : null}

      <ClubVaultClient configured={configured} initialDocs={docs} />
    </div>
  );
}
