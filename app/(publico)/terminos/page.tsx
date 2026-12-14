import type { Metadata } from "next";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description:
    "Términos y Condiciones de uso, código de conducta académica y neutralidad universitaria de la plataforma del Club de Debate Tlatocan (FCA UNAM).",
  alternates: { canonical: "/terminos" },
};

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-editorial-grid text-marino">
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

      <main className="mx-auto max-w-[900px] px-6 pt-10 pb-20 sm:px-10">
        <div className="mb-8">
          <Link
            href="/"
            className="text-xs font-medium uppercase tracking-[0.12em] text-marino/75 hover:text-marino"
          >
            ← Volver al inicio
          </Link>
          <h1 className="mt-4 text-4xl font-extralight text-marino sm:text-5xl">
            Términos y Condiciones
          </h1>
          <div className="mt-4 h-[2px] w-20 bg-dorado" aria-hidden="true" />
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-marino/75">
            Club de Debate Tlatocan · Facultad de Contaduría y Administración, UNAM
          </p>
        </div>

        <article className="space-y-8 rounded-[24px] border border-marino/12 bg-crema/95 p-7 text-[15px] font-light leading-[1.75] text-marino/85 shadow-[0_18px_48px_rgba(17,34,66,0.06)] sm:p-10">
          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              1. Naturaleza académica y gratuidad
            </h2>
            <p>
              Esta plataforma es una herramienta estudiantil sin fines de lucro creada para apoyar
              las actividades formativas, simulaciones y modelos de debate del{" "}
              <strong>Club de Debate Tlatocan</strong> en la Facultad de Contaduría y
              Administración de la UNAM. El registro, la pertenencia al seminario y el acceso a
              los materiales ordinarios son 100% gratuitos.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              2. Marco ético, apartidismo y juego de roles
            </h2>
            <p>
              Toda participación dentro de la plataforma y en las sesiones presenciales se rige por
              los artículos 2º, 3º y 95 del Estatuto General y por el Código de Ética de la UNAM.
              El club es estrictamente apartidista y plural: las posturas defendidas al representar
              un Estado, organismo o bancada constituyen ejercicios pedagógicos bajo el principio
              del juego de roles y no reflejan posturas institucionales del club ni de la
              Universidad.
            </p>
            <p>
              Existe cero tolerancia hacia la discriminación, violencia de género, acoso, ataques
              personales, suplantación de identidad o uso indebido de la plataforma.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              3. Registro, perfiles y seguridad de cuentas
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Las solicitudes de ingreso de estudiantes de la FCA UNAM quedan sujetas a
                validación por la <strong>Mesa Directiva vigente</strong> antes de habilitar el
                acceso a módulos internos.
              </li>
              <li>
                Las cuentas de participantes externos en modelos MUN o Parlamentarios dan acceso
                exclusivo a los comités asignados y requieren cambio obligatorio de contraseña en
                su primer ingreso.
              </li>
              <li>
                Cada persona usuaria es responsable de mantener la confidencialidad de su
                contraseña y notificar cualquier incidente a la Mesa Directiva vigente.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              4. Uso de enlaces externos, documentos PDF y propiedad intelectual
            </h2>
            <p>
              En el módulo <em>Día a día</em>, los materiales y entregas operan mediante enlaces
              HTTPS a plataformas externas de trabajo colaborativo; cada estudiante es responsable
              de compartir únicamente contenido académico lícito y con permisos adecuados. En los
              comités de <em>Modo MUN y Senado</em>, los archivos PDF cargados (hojas de postura,
              iniciativas, resoluciones y guías) deben respetar la integridad académica y citar
              sus fuentes.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              5. Créditos de fotografías editoriales de licencia libre
            </h2>
            <p className="text-sm text-marino/75">
              Las fotografías de la página de inicio corresponden a obras con licencia libre de
              Wikimedia Commons, alojadas y optimizadas localmente:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-marino/75">
              <li>
                Salón de la Asamblea General de la ONU (<em>United Nations General Assembly 2024</em>
                ), por Mojnsen — licencia CC BY-SA 4.0.
              </li>
              <li>
                Sede del Senado de la República de México (<em>Senado de México 01</em>), por
                Haakon S. Krohn — licencia CC BY-SA 3.0.
              </li>
              <li>
                Micrófono en tribuna (<em>Gooseneck microphone on podium with stage bokeh lights</em>
                ), por A S M Jobaer — licencia CC BY-SA 4.0.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">6. Contacto y vigencia</h2>
            <p>
              Para dudas, aclaraciones, reportes de conducta o comentarios sobre estos Términos y
              Condiciones, acude directamente con la{" "}
              <strong>Mesa Directiva vigente del Club de Debate Tlatocan</strong> en la FCA UNAM o
              a través de los canales oficiales vigentes del seminario.
            </p>
          </section>

          <section className="border-t border-marino/12 pt-5 text-xs text-marino/70">
            <p>
              Consulta también nuestro{" "}
              <Link
                href="/privacidad"
                className="font-medium text-marino underline decoration-dorado underline-offset-4"
              >
                Aviso de Privacidad
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
