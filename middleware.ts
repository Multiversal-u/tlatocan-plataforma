import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "./lib/supabase/env";
import { getHomeRouteForLevel, type AccountLevel } from "./lib/auth/types";

const PROTECTED_PREFIXES = [
  "/dia-a-dia",
  "/simulaciones",
  "/mun",
  "/admin",
  "/pendiente",
  "/cambiar-contrasena",
];

const INTERNAL_ONLY_PREFIXES = ["/dia-a-dia", "/simulaciones"];

/**
 * Redirige preservando cualquier cookie de sesión refrescada por @supabase/ssr
 * para evitar cierres inesperados de sesión tras un redirect.
 */
function redirectWithCookies(target: URL, sourceResponse: NextResponse) {
  const redirectResponse = NextResponse.redirect(target);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Si Supabase aún no tiene credenciales configuradas, permitir navegar landing, login, inscripción y simulaciones en modo previo
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  if (!user) {
    if (isProtected) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      if (pathname !== "/pendiente" && pathname !== "/cambiar-contrasena") {
        loginUrl.searchParams.set("next", pathname);
      } else {
        loginUrl.searchParams.delete("next");
      }
      return redirectWithCookies(loginUrl, response);
    }
    return response;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_level, is_active, must_change_password")
    .eq("id", user.id)
    .single();

  const level = (profile?.account_level ?? "pending") as AccountLevel;
  const active = profile?.is_active ?? false;
  const mustChange = profile?.must_change_password ?? false;

  // 1. Cuentas pendientes, rechazadas o desactivadas: bloqueadas en /pendiente
  if (!active || level === "pending" || level === "rejected") {
    if ((isProtected || pathname === "/login") && pathname !== "/pendiente") {
      const target = request.nextUrl.clone();
      target.pathname = "/pendiente";
      target.search = "";
      return redirectWithCookies(target, response);
    }
    return response;
  }

  // 2. Cambio de contraseña obligatorio (clave temporal de Mesa Directiva o alta de Externo MUN)
  if (mustChange && pathname !== "/cambiar-contrasena") {
    if (isProtected || pathname === "/login") {
      const target = request.nextUrl.clone();
      target.pathname = "/cambiar-contrasena";
      target.search = "";
      return redirectWithCookies(target, response);
    }
  }

  // 2b. Si la cuenta ya actualizó su contraseña, sacarla de /cambiar-contrasena hacia su inicio
  if (!mustChange && pathname === "/cambiar-contrasena") {
    const target = request.nextUrl.clone();
    target.pathname = getHomeRouteForLevel(level);
    target.search = "";
    return redirectWithCookies(target, response);
  }

  // 3. Externo MUN: acceso estricto ÚNICAMENTE a /mun/**
  if (level === "external") {
    const blockedForExternal =
      INTERNAL_ONLY_PREFIXES.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`)
      ) ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname === "/pendiente";

    if (blockedForExternal || pathname === "/login") {
      const target = request.nextUrl.clone();
      target.pathname = "/mun";
      target.search = "";
      return redirectWithCookies(target, response);
    }
  }

  // 4. Miembro del Club: sin acceso a /admin/**
  if (level === "member") {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const target = request.nextUrl.clone();
      target.pathname = "/dia-a-dia";
      target.search = "";
      return redirectWithCookies(target, response);
    }
    if (pathname === "/login" || pathname === "/pendiente") {
      const target = request.nextUrl.clone();
      target.pathname = "/dia-a-dia";
      target.search = "";
      return redirectWithCookies(target, response);
    }
  }

  // 5. Mesa Directiva del Club: redirección desde /login o /pendiente
  if (level === "club_admin" && (pathname === "/login" || pathname === "/pendiente")) {
    const target = request.nextUrl.clone();
    target.pathname = "/dia-a-dia";
    target.search = "";
    return redirectWithCookies(target, response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|brand/|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
