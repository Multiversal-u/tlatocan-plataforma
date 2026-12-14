"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validators";
import { getHomeRouteForLevel, type AccountLevel } from "@/lib/auth/types";
import { checkRateLimit, getClientIp } from "@/lib/security/antispam";

export interface AuthActionState {
  error?: string;
  success?: string;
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

  const ip = await getClientIp();
  const limit = checkRateLimit({
    key: `login:${ip}:${parsed.data.email.toLowerCase()}`,
    maxAttempts: 10,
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
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Correo o contraseña incorrectos." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_level, is_active, must_change_password")
    .eq("id", data.user.id)
    .single();

  if (!profile || !profile.is_active) {
    redirect("/pendiente");
  }

  if (profile.must_change_password) {
    redirect("/cambiar-contrasena");
  }

  redirect(getHomeRouteForLevel(profile.account_level as AccountLevel));
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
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

  const { error: updateErr } = await supabase.auth.updateUser({ password });
  if (updateErr) {
    return { error: "No fue posible actualizar la contraseña. Intenta nuevamente." };
  }

  await supabase
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id);

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_level")
    .eq("id", user.id)
    .single();

  redirect(getHomeRouteForLevel((profile?.account_level ?? "external") as AccountLevel));
}
