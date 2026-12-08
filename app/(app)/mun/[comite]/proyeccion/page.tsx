import React from "react";
import { notFound } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loadCommitteeContextBySlug } from "@/lib/mun/queries";
import { ProjectionBoard } from "@/components/mun/ProjectionBoard";

export default async function CommitteeProjectionPage({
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
    <ProjectionBoard
      configured={configured}
      committee={ctx.committee}
      initialPayload={ctx.livePayload}
    />
  );
}
