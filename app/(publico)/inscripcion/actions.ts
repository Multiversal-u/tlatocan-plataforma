"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tryCreateSupabaseAdminClient } from "@/lib/supabase/admin";
import { clubApplicationSchema } from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  verifyHumanFormSubmission,
} from "@/lib/security/antispam";

export interface ApplicationActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitClubApplicationAction(
  _prev: ApplicationActionState,
  formData: FormData
): Promise<ApplicationActionState> {
  // 1. Verificación antispam (honeypot + tiempo mínimo humano + límite de frecuencia)
  const human = verifyHumanFormSubmission({
    honeypot: formData.get("website"),
    loadedAtRaw: formData.get("loadedAt"),
    minElapsedMs: 2500,
  });
  if (!human.ok) {
    return {
      error:
        "No pudimos validar tu envío automático. Tómate unos segundos para revisar tus datos e intenta nuevamente.",
    };
  }

  const ip = await getClientIp();
  const limit = checkRateLimit({
    key: `signup:${ip}`,
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return {
      error:
        "Has enviado varias solicitudes en poco tiempo. Espera unos minutos antes de intentar de nuevo.",
    };
  }

  if (formData.get("acceptLegal") !== "on") {
    return {
      error: "Debes aceptar el Aviso de Privacidad y los Términos y Condiciones para continuar.",
      fieldErrors: {
        acceptLegal: "Marca esta casilla para enviar tu solicitud.",
      },
    };
  }

  const raw = {
    fullName: formData.get("fullName"),
    accountNumber: formData.get("accountNumber"),
    degree: formData.get("degree"),
    semester: formData.get("semester"),
    shift: formData.get("shift"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    priorExperience: formData.get("priorExperience") ?? "",
    password: formData.get("password"),
  };

  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const parsed = clubApplicationSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      error: "Revisa los campos marcados antes de enviar tu solicitud.",
      fieldErrors,
    };
  }

  if (parsed.data.password !== confirmPassword) {
    return {
      error: "Las contraseñas no coinciden. Verifica ambos campos antes de enviar.",
      fieldErrors: {
        confirmPassword: "Debe coincidir exactamente con tu contraseña.",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Supabase aún no está conectado (.env.local). El formulario está validado y listo para registrar solicitudes en cuanto configures el proyecto.",
    };
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        institution: "FCA UNAM",
      },
    },
  });

  if (signUpError || !signUpData.user) {
    return {
      error:
        signUpError?.message.toLowerCase().includes("already")
          ? "Este correo ya cuenta con un registro. Inicia sesión para consultar tu estado."
          : "No se pudo registrar la cuenta. Verifica tu correo e intenta de nuevo.",
    };
  }

  // Cuando la confirmación de correo está activa, Supabase devuelve un usuario sin identidades si el correo ya existía
  if (
    Array.isArray(signUpData.user.identities) &&
    signUpData.user.identities.length === 0
  ) {
    return {
      error:
        "Este correo ya cuenta con un registro. Inicia sesión para consultar tu estado o solicita a la Mesa Directiva una contraseña temporal.",
    };
  }

  // Usar cliente de servicio si está disponible para guardar la solicitud aunque no haya sesión inmediata
  const writer = tryCreateSupabaseAdminClient() ?? supabase;
  const { error: appErr } = await writer.from("club_applications").insert({
    user_id: signUpData.user.id,
    account_number: parsed.data.accountNumber,
    degree: parsed.data.degree,
    semester: parsed.data.semester,
    shift: parsed.data.shift,
    phone: parsed.data.phone,
    prior_experience: parsed.data.priorExperience,
    status: "pending",
  });

  if (appErr) {
    return {
      error:
        "Tu cuenta fue creada en estado pendiente, pero ocurrió un problema al guardar los datos de solicitud. Contacta a la Mesa Directiva.",
    };
  }

  if (!signUpData.session) {
    redirect("/login?registered=1");
  }

  redirect("/pendiente");
}
