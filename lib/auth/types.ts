export type AccountLevel =
  | "pending"
  | "rejected"
  | "external"
  | "member"
  | "club_admin";

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  institution: string;
  account_level: AccountLevel;
  is_president: boolean;
  board_title: string | null;
  is_active: boolean;
  must_change_password: boolean;
}

export const SUGGESTED_BOARD_TITLES = [
  "Presidencia",
  "Secretaría Académica y de Investigación",
  "Secretaría de Logística",
  "Secretaría de Vinculación",
  "Mesa Directiva",
] as const;

export function getHomeRouteForLevel(level: AccountLevel): string {
  switch (level) {
    case "pending":
    case "rejected":
      return "/pendiente";
    case "external":
      return "/mun";
    case "member":
      return "/dia-a-dia";
    case "club_admin":
      return "/dia-a-dia";
  }
}

export function isInternalLevel(level: AccountLevel | null | undefined): boolean {
  return level === "member" || level === "club_admin";
}

export function isClubBoard(
  profile: Pick<UserProfile, "account_level"> | null | undefined
): boolean {
  return profile?.account_level === "club_admin";
}

export function isClubPresident(
  profile: Pick<UserProfile, "account_level" | "is_president"> | null | undefined
): boolean {
  return Boolean(profile && profile.account_level === "club_admin" && profile.is_president);
}

export function getProfileBadgeLabel(
  profile: Pick<UserProfile, "account_level" | "is_president" | "board_title"> | null | undefined
): string {
  if (!profile) return "Invitado";
  if (profile.account_level === "club_admin") {
    const clean = profile.board_title?.trim();
    if (clean) return clean;
    return profile.is_president ? "Presidencia" : "Mesa Directiva";
  }
  switch (profile.account_level) {
    case "external":
      return "Externo MUN";
    case "member":
      return "Miembro";
    case "pending":
      return "Pendiente";
    case "rejected":
      return "Rechazada";
  }
}
