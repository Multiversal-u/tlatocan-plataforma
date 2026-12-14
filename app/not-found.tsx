import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-editorial-grid text-marino">
      <SiteHeader
        logo={
          <Link href="/" aria-label="Club de Debate Tlatocan — inicio" className="flex items-center">
            <TlatocanLogo variant="lockup" size="sm" priority />
          </Link>
        }
        actions={
          <Link
            href="/login"
            className="rounded-full bg-dorado px-4 py-2 text-xs font-medium text-marino transition-colors hover:bg-[#d1ae68]"
          >
            Iniciar sesión
          </Link>
        }
      />

      <main className="mx-auto flex w-full max-w-[820px] flex-1 flex-col justify-center px-6 py-16">
        <div className="glass-cream rounded-[28px] p-8 sm:p-12">
          <span className="block text-7xl font-thin leading-none tracking-[0.04em] text-marino sm:text-8xl">
            404
          </span>
          <h1 className="mt-4 text-3xl font-extralight text-marino sm:text-4xl">
            Esta moción no se encuentra en el orden del día.
          </h1>
          <div className="mt-4 h-[2px] w-20 bg-dorado" aria-hidden="true" />
          <p className="mt-5 max-w-xl text-base font-light leading-relaxed text-marino/80">
            La dirección que buscas no existe, cambió de ubicación o requiere iniciar sesión con
            una cuenta autorizada del Club de Debate Tlatocan.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-[14px] bg-dorado px-6 py-3.5 text-sm font-medium text-marino shadow-[0_8px_22px_rgba(197,160,89,0.28)] transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
            >
              Volver al inicio
            </Link>
            <Link
              href="/login"
              className="rounded-[14px] border border-marino/25 bg-crema px-6 py-3.5 text-sm font-normal text-marino transition-colors hover:bg-marino/5"
            >
              Iniciar sesión
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
