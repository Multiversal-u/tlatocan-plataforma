import type { Metadata } from "next";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";

export const metadata: Metadata = {
  title: "Aviso de Privacidad",
  description:
    "Aviso de Privacidad Integral del Club de Debate Tlatocan (FCA UNAM) sobre el tratamiento confidencial de datos estudiantiles y participantes de modelos de debate.",
  alternates: { canonical: "/privacidad" },
};

export default function PrivacidadPage() {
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
            Aviso de Privacidad
          </h1>
          <div className="mt-4 h-[2px] w-20 bg-dorado" aria-hidden="true" />
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-marino/75">
            Club de Debate Tlatocan · Facultad de Contaduría y Administración, UNAM
          </p>
        </div>

        <article className="space-y-8 rounded-[24px] border border-marino/12 bg-crema/95 p-7 text-[15px] font-light leading-[1.75] text-marino/85 shadow-[0_18px_48px_rgba(17,34,66,0.06)] sm:p-10">
          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              1. Responsable del tratamiento de datos
            </h2>
            <p>
              El <strong>Club de Debate Tlatocan</strong>, seminario estudiantil académico, abierto
              y apartidista de la Facultad de Contaduría y Administración de la Universidad
              Nacional Autónoma de México (FCA UNAM), administrado por su{" "}
              <strong>Mesa Directiva vigente</strong>, es responsable del tratamiento, resguardo y
              confidencialidad de los datos personales que proporcionas en esta plataforma.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">2. Datos personales que recabamos</h2>
            <p>
              Recabamos únicamente los datos estrictamente necesarios para la operación académica
              del seminario y de los modelos de debate:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Estudiantes de la FCA UNAM (inscripción interna):</strong> nombre completo,
                número de cuenta UNAM, licenciatura, semestre, turno, correo electrónico, teléfono
                de contacto y experiencia previa en debate.
              </li>
              <li>
                <strong>Participantes externos en modelos MUN o Parlamentarios:</strong> nombre
                completo, correo electrónico, institución de procedencia y comité o representación
                asignada.
              </li>
              <li>
                <strong>Seguimiento académico interno:</strong> registro de asistencia a sesiones,
                entregas formativas mediante enlace, retroalimentación con rúbricas y documentos
                PDF académicos cargados en comités.
              </li>
            </ul>
            <p>
              No recabamos datos personales sensibles de salud, filiación política, orientación
              religiosa ni información bancaria o patrimonial.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">3. Finalidades del tratamiento</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Validar la identidad estudiantil y aprobar el ingreso al club o a un modelo.</li>
              <li>
                Administrar sesiones formativas, asistencia, entregas académicas y operación de
                comités ONU y Cámara de Senadores.
              </li>
              <li>
                Generar reportes estadísticos agregados y constancias ante instancias de la FCA
                UNAM (por ejemplo, seguimiento de Actividades de Formación Integral e informes
                semestrales de resultados).
              </li>
              <li>
                Comunicar avisos operativos, horarios de sesión, asignaciones de comité o soporte
                de acceso a la cuenta.
              </li>
            </ul>
            <p>
              Tus datos <strong>nunca se venden, comercializan ni comparten</strong> con terceros
              con fines publicitarios, lucrativos o ajenos a la vida académica universitaria.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              4. Seguridad, almacenamiento y acceso restringido
            </h2>
            <p>
              La información se almacena bajo cifrado en tránsito (HTTPS/TLS) y controles de acceso
              por rol a nivel de base de datos (Row Level Security). Cada estudiante únicamente
              visualiza su propia información y los comités a los que pertenece; el padrón completo
              solo es accesible para la Mesa Directiva vigente del club.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              5. Uso de cookies y analítica sin rastreadores
            </h2>
            <p>
              Esta plataforma utiliza exclusivamente <strong>cookies técnicas esenciales</strong>{" "}
              para mantener tu sesión autenticada de manera segura. No instalamos cookies
              publicitarias ni de seguimiento entre sitios. Para medir el rendimiento y las visitas
              agregadas del sitio utilizamos analítica web sin cookies de rastreo personal.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-medium text-marino">
              6. Derechos de acceso, rectificación y cancelación
            </h2>
            <p>
              En cualquier momento puedes solicitar la consulta, corrección, actualización o baja
              definitiva de tus datos personales acercándote directamente a la{" "}
              <strong>Mesa Directiva vigente del Club de Debate Tlatocan</strong> durante las
              sesiones en la FCA UNAM o mediante los canales oficiales vigentes del club.
            </p>
          </section>

          <section className="border-t border-marino/12 pt-5 text-xs text-marino/70">
            <p>
              Consulta también los{" "}
              <Link
                href="/terminos"
                className="font-medium text-marino underline decoration-dorado underline-offset-4"
              >
                Términos y Condiciones de uso
              </Link>
              . Cualquier actualización a este aviso se publicará en esta misma dirección.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
