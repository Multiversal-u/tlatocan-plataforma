import React from "react";
import { notFound } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loadCommitteeContextBySlug } from "@/lib/mun/queries";
import { DelegateView } from "@/components/mun/DelegateView";

export default async function CommitteeDelegatePage({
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
    <DelegateView
      configured={configured}
      committee={ctx.committee}
      isOperator={ctx.isOperator}
      isClubAdmin={ctx.isClubAdmin}
      myDelegation={ctx.myDelegation}
      initialLivePayload={ctx.livePayload}
    />
  );
}
