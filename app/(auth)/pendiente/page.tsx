import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signOutAction } from "../actions";
import { Button } from "@/components/ui/Primitives";

export default async function PendientePage() {
  const profile = await getCurrentProfile();
  const isRejected = profile?.account_level === "rejected";
  const isDeactivated = Boolean(
    profile &&
      !profile.is_active &&
      profile.account_level !== "pending" &&
      profile.account_level !== "rejected"
  );

  const heading = isRejected
    ? "Tu solicitud no fue aprobada"
    : isDeactivated
      ? "Tu cuenta se encuentra desactivada"
      : "Tu solicitud está en revisión";

  const body = isRejected
    ? "La Mesa Directiva del Club de Debate Tlatocan marcó tu solicitud como no aprobada. Si consideras que se trata de un error, acércate directamente a la Mesa en la FCA."
    : isDeactivated
      ? "Tu acceso a la plataforma fue desactivado por la Mesa Directiva. Si deseas consultar tu situación o solicitar reactivación, acércate directamente a la Mesa vigente en la FCA UNAM."
      : "Recibimos tus datos correctamente. Por seguridad, el acceso a Día a día, Simulaciones cortas y Modo MUN permanece bloqueado hasta que la Mesa Directiva apruebe tu ingreso.";

  return (
    <div className="flex min-h-screen flex-col bg-editorial-grid text-marino">
      <SiteHeader
        logo={
          <Link href="/" className="flex items-center">
            <TlatocanLogo variant="lockup" size="sm" priority />
          </Link>
        }
        actions={
          <form action={signOutAction}>
            <button
              type="submit"
              className="cursor-pointer rounded-full border border-crema/25 bg-crema/5 px-4 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/15"
            >
              Cerrar sesión
            </button>
          </form>
        }
      />

      <main className="mx-auto flex max-w-[680px] flex-1 flex-col justify-center px-6 py-14">
        <div className="glass-cream rounded-[24px] p-8 sm:p-10">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
            Estado de cuenta
          </span>
          <h1 className="mt-3 text-4xl font-extralight text-marino">{heading}</h1>
          <div className="mt-4 h-[2px] w-20 bg-dorado" />
          <p className="mt-6 text-base font-light leading-relaxed text-marino/85">{body}</p>

          {profile && (
            <div className="mt-8 rounded-[16px] border border-marino/12 bg-crema p-5 text-sm">
              <p className="font-medium text-marino">{profile.full_name}</p>
              <p className="text-marino/75">{profile.email}</p>
            </div>
          )}

          <div className="mt-8 flex gap-3">
            <Link href="/">
              <Button variant="outline">Volver al inicio</Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
