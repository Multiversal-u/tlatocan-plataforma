import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../supabase/server";
import type { AccountLevel, UserProfile } from "./types";
import { getHomeRouteForLevel, isClubPresident, isInternalLevel } from "./types";

export async function getCurrentProfile(): Promise<UserProfile | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, institution, account_level, is_president, board_title, is_active, must_change_password"
    )
    .eq("id", user.id)
    .single();

  if (!error && data) {
    const level = data.account_level as AccountLevel;
    return {
      ...data,
      account_level: level,
      is_president: level === "club_admin" ? Boolean(data.is_president) : false,
      board_title: level === "club_admin" ? (data.board_title ?? null) : null,
    } as UserProfile;
  }

  // Respaldo automático si aún no se ha ejecutado 0008_governance_and_proposal.sql en Supabase
  const { data: legacy } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, institution, account_level, is_active, must_change_password"
    )
    .eq("id", user.id)
    .single();

  if (!legacy) return null;
  const level = legacy.account_level as AccountLevel;
  return {
    ...legacy,
    account_level: level,
    is_president: level === "club_admin",
    board_title: level === "club_admin" ? "Presidencia" : null,
  } as UserProfile;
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

export async function requireClubPresidentProfile(): Promise<UserProfile> {
  const profile = await requireClubAdminProfile();
  if (!isClubPresident(profile)) {
    redirect("/admin/miembros");
  }
  return profile;
}
