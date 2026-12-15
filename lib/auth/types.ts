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

/**
 * Resuelve una ruta interna de destino tras el login verificando que:
 * 1. Sea una ruta relativa segura (sin open redirect a dominios externos).
 * 2. No apunte a páginas de autenticación ni APIs.
 * 3. Corresponda a los permisos del nivel de cuenta del usuario.
 */
export function resolveSafePostLoginRoute(
  nextPath: string | null | undefined,
  level: AccountLevel
): string {
  const fallback = getHomeRouteForLevel(level);
  if (level === "pending" || level === "rejected") {
    return "/pendiente";
  }

  const candidate = (nextPath ?? "").trim();
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }

  // Evitar caracteres de control o URLs codificadas que puedan forzar redirecciones externas
  if (/[\r\n\\]/.test(candidate)) {
    return fallback;
  }

  const pathnameOnly = candidate.split(/[?#]/)[0] ?? "";
  const disallowed = ["/login", "/inscripcion", "/pendiente", "/cambiar-contrasena", "/api"];
  if (disallowed.some((p) => pathnameOnly === p || pathnameOnly.startsWith(`${p}/`))) {
    return fallback;
  }

  if (level === "external") {
    return pathnameOnly === "/mun" || pathnameOnly.startsWith("/mun/") ? candidate : "/mun";
  }

  if (level === "member") {
    if (pathnameOnly === "/admin" || pathnameOnly.startsWith("/admin/")) {
      return "/dia-a-dia";
    }
    const allowedMember = ["/dia-a-dia", "/simulaciones", "/mun"];
    return allowedMember.some((p) => pathnameOnly === p || pathnameOnly.startsWith(`${p}/`))
      ? candidate
      : fallback;
  }

  // club_admin
  const allowedAdmin = ["/dia-a-dia", "/simulaciones", "/mun", "/admin"];
  return allowedAdmin.some((p) => pathnameOnly === p || pathnameOnly.startsWith(`${p}/`))
    ? candidate
    : fallback;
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
