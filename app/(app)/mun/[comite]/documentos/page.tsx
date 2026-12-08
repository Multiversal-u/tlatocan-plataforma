import React from "react";
import { notFound } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loadCommitteeContextBySlug } from "@/lib/mun/queries";
import { CommitteeDocumentsClient } from "@/components/mun/CommitteeDocumentsClient";

export default async function CommitteeDocumentsPage({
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

  return (
    <CommitteeDocumentsClient
      configured={configured}
      committee={ctx.committee}
      isOperator={ctx.isOperator}
      isClubAdmin={ctx.isClubAdmin}
      myDelegation={ctx.myDelegation}
    />
  );
}
