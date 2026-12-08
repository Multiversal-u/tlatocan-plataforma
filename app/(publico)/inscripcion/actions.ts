"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { clubApplicationSchema } from "@/lib/validators";

export interface ApplicationActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitClubApplicationAction(
  _prev: ApplicationActionState,
  formData: FormData
): Promise<ApplicationActionState> {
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

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Supabase aún no está conectado (.env.local). El formulario está validado y listo para registrar solicitudes en cuanto configures el proyecto.",
    };
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: parsed.data.email,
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
        signUpError?.message.includes("already")
          ? "Este correo ya cuenta con un registro. Inicia sesión para consultar tu estado."
          : "No se pudo registrar la cuenta. Verifica tu correo e intenta de nuevo.",
    };
  }

  // Usar cliente de servicio si está disponible para guardar la solicitud aunque no haya sesión inmediata
  const writer = createSupabaseAdminClient() ?? supabase;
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
