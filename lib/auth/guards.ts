import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../supabase/server";
import type { UserProfile } from "./types";
import { getHomeRouteForLevel, isInternalLevel } from "./types";

export async function getCurrentProfile(): Promise<UserProfile | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, institution, account_level, is_active, must_change_password"
    )
    .eq("id", user.id)
    .single();

  if (!data) return null;
  return data as UserProfile;
}

export async function requireAuthenticatedProfile(): Promise<UserProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.is_active || profile.account_level === "pending" || profile.account_level === "rejected") {
    redirect("/pendiente");
  }
  if (profile.must_change_password) {
    redirect("/cambiar-contrasena");
  }
  return profile;
}

export async function requireInternalProfile(): Promise<UserProfile> {
  const profile = await requireAuthenticatedProfile();
  if (!isInternalLevel(profile.account_level)) {
    redirect(getHomeRouteForLevel(profile.account_level));
  }
  return profile;
}

export async function requireClubAdminProfile(): Promise<UserProfile> {
  const profile = await requireAuthenticatedProfile();
  if (profile.account_level !== "club_admin") {
    redirect(getHomeRouteForLevel(profile.account_level));
  }
  return profile;
}
