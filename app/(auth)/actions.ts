"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tryCreateSupabaseAdminClient } from "@/lib/supabase/admin";
import { loginSchema } from "@/lib/validators";
import {
  getHomeRouteForLevel,
  resolveSafePostLoginRoute,
  type AccountLevel,
} from "@/lib/auth/types";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimit,
} from "@/lib/security/antispam";

export interface AuthActionState {
  error?: string;
  success?: string;
}

function mapLoginError(error: { message?: string; code?: string } | null): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return "Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada (y correo no deseado) o solicita a la Mesa Directiva una clave temporal para activar tu acceso.";
  }

  if (code === "too_many_requests" || msg.includes("rate limit")) {
    return "Demasiados intentos en poco tiempo. Espera unos minutos antes de volver a intentarlo.";
  }

  return "Correo o contraseña incorrectos.";
}

function mapPasswordUpdateError(error: { message?: string; code?: string } | null): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (
    code === "same_password" ||
    msg.includes("different from the old password") ||
    msg.includes("same password")
  ) {
    return "La nueva contraseña debe ser diferente a la contraseña con la que iniciaste sesión.";
  }

  if (code === "weak_password" || msg.includes("weak")) {
    return "Elige una contraseña más segura (mínimo 8 caracteres; evita combinaciones demasiado simples o comunes).";
  }

  if (
    code === "session_not_found" ||
    code === "reauthentication_needed" ||
    msg.includes("session")
  ) {
    return "Tu sesión expiró antes de guardar el cambio. Cierra sesión y vuelve a entrar con tu contraseña temporal.";
  }

  return "No fue posible actualizar la contraseña. Intenta nuevamente.";
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa tus credenciales." };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const nextPath = String(formData.get("next") ?? "").trim();

  const ip = await getClientIp();
  const rateKey = `login:${ip}:${normalizedEmail}`;
  const limit = checkRateLimit({
    key: rateKey,
    maxAttempts: 12,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return {
      error:
        "Demasiados intentos de inicio de sesión. Espera unos minutos antes de volver a intentarlo.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Supabase aún no está configurado en .env.local. Puedes probar /simulaciones o /mun en vista previa, o añadir tus llaves de Supabase.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: mapLoginError(error) };
  }

  // Limpiar contador al autenticar correctamente para no bloquear pruebas o cambios de dispositivo
  resetRateLimit(rateKey);

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_level, is_active, must_change_password")
    .eq("id", data.user.id)
    .single();

  const level = (profile?.account_level ?? "pending") as AccountLevel;

  if (!profile || !profile.is_active || level === "pending" || level === "rejected") {
    revalidatePath("/", "layout");
    redirect("/pendiente");
  }

  if (profile.must_change_password) {
    revalidatePath("/", "layout");
    redirect("/cambiar-contrasena");
  }

  revalidatePath("/", "layout");
  redirect(resolveSafePostLoginRoute(nextPath, level));
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function changePasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) {
    return { error: "La nueva contraseña debe tener al menos 8 caracteres." };
  }
  if (password.length > 72) {
    return { error: "La contraseña no puede exceder 72 caracteres." };
  }
  if (password !== confirm) {
    return { error: "Las contraseñas no coinciden." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Supabase no está configurado." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. Actualizar la contraseña en Supabase Auth (valida que sea distinta a la temporal)
  const { error: updateErr } = await supabase.auth.updateUser({ password });
  if (updateErr) {
    return { error: mapPasswordUpdateError(updateErr) };
  }

  // 2. Desactivar must_change_password usando cliente de servicio en servidor (evita bloqueos
  //    silenciosos de RLS/grants por columna en profiles) y verificar que el cambio se guardó.
  const writer = tryCreateSupabaseAdminClient() ?? supabase;
  const { data: updatedProfile, error: profileErr } = await writer
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id)
    .select("id, account_level, is_active, must_change_password")
    .single();

  if (profileErr || !updatedProfile || updatedProfile.must_change_password) {
    return {
      error:
        "Tu nueva contraseña se guardó, pero no pudimos confirmar el desbloqueo de tu cuenta. Intenta de nuevo o avisa a la Mesa Directiva.",
    };
  }

  // 3. Re-sincronizar cookies de sesión con la nueva contraseña para evitar tokens vencidos/rotados
  if (user.email) {
    const { error: reSignErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (reSignErr) {
      revalidatePath("/", "layout");
      redirect("/login?passwordUpdated=1");
    }
  } else {
    await supabase.auth.refreshSession();
  }

  const level = (updatedProfile.account_level ?? "external") as AccountLevel;
  revalidatePath("/", "layout");

  if (!updatedProfile.is_active || level === "pending" || level === "rejected") {
    redirect("/pendiente");
  }

  redirect(getHomeRouteForLevel(level));
}
