import React from "react";
import { notFound, redirect } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loadCommitteeContextBySlug } from "@/lib/mun/queries";
import { MesaConsole } from "@/components/mun/MesaConsole";

export default async function CommitteeMesaPage({
  params,
}: {
  params: Promise<{ comite: string }>;
}) {
  const { comite } = await params;
  const configured = isSupabaseConfigured();
  const profile = configured ? await requireAuthenticatedProfile() : null;
  const ctx = await loadCommitteeContextBySlug(comite, profile);

  if (!ctx) {
    notFound();
  }

  // Regla operativa estricta: solo Mesa asignada a este comité específico o Mesa Directiva del Club
  if (configured && !ctx.isOperator) {
    redirect(`/mun/${comite}`);
  }

  return <MesaConsole configured={configured} committee={ctx.committee} />;
}
