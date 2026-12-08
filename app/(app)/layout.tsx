import React from "react";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { getCurrentProfile } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = isSupabaseConfigured() ? await getCurrentProfile() : null;

  return (
    <div className="min-h-screen bg-crema text-marino">
      <AppNavbar profile={profile} />
      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}
