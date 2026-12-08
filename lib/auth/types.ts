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
  is_active: boolean;
  must_change_password: boolean;
}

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
