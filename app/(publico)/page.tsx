import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-crema text-marino">
      {/* Barra institucional a todo el ancho, pegada al contenido (sin cápsula flotante ni hueco) */}
      <SiteHeader
        logo={
          <Link href="/" aria-label="Club de Debate Tlatocan — inicio" className="flex items-center">
            <TlatocanLogo variant="lockup" size="md" priority />
          </Link>
        }
        center={
          <>
            {[
              ["#club", "El club"],
              ["#protocolos", "Protocolos"],
              ["#programa", "Programa"],
              ["#entrar", "Cómo entrar"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-full px-4 py-2 text-sm font-light text-crema/90 transition-colors hover:text-dorado"
              >
                {label}
              </a>
            ))}
          </>
        }
        actions={
          <Link
            href="/login"
            className="rounded-full bg-dorado px-5 py-2.5 text-sm font-medium text-marino transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
          >
            Iniciar sesión
          </Link>
        }
      />

      <main>
        {/* HERO ASIMÉTRICO 7/5 */}
        <section
          id="club"
          className="mx-auto grid max-w-[1320px] grid-cols-1 gap-12 px-6 pt-10 pb-20 sm:px-10 lg:grid-cols-12 lg:items-stretch lg:gap-14 lg:pt-12 lg:pb-28"
        >
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="flex items-center gap-3.5">
              <span className="h-[2px] w-10 bg-dorado" aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/70">
                Club de Debate · FCA UNAM
              </span>
            </div>

            <h1 className="mt-7 select-none">
              <span className="block text-[clamp(3.6rem,8.5vw,7.2rem)] font-thin uppercase leading-[0.88] tracking-[0.04em] text-marino">
                HABLAR
              </span>
              <span className="block pl-8 text-[clamp(3.6rem,8.5vw,7.2rem)] font-thin uppercase leading-[0.9] tracking-[0.04em] text-marino sm:pl-24">
                BIEN
              </span>
              <span className="mt-3 block text-[clamp(2rem,4.4vw,3.5rem)] font-extralight leading-[1.1] tracking-[-0.02em] text-marino">
                también se entrena.
              </span>
            </h1>

            <div className="mt-4 h-[3px] w-40 bg-dorado" aria-hidden="true" />

            <p className="mt-7 max-w-[560px] text-lg font-light leading-[1.6] text-marino/85">
              Espacio estudiantil académico, formativo, multidisciplinario y apartidista en la
              Facultad de Contaduría y Administración de la UNAM. 100% gratuito y abierto a las
              cuatro licenciaturas sin requisito de experiencia previa.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs text-marino/75">
              {[
                "Administración",
                "Contaduría",
                "Informática",
                "Negocios Internacionales",
              ].map((career) => (
                <span
                  key={career}
                  className="rounded-full border border-marino/15 bg-crema-elevada px-3 py-1 font-medium text-marino/85"
                >
                  {career}
                </span>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/inscripcion"
                className="rounded-[14px] bg-dorado px-7 py-4 text-[15px] font-medium text-marino transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
              >
                Quiero inscribirme
              </Link>
              <a
                href="#protocolos"
                className="rounded-[14px] border border-marino/30 px-7 py-4 text-[15px] font-normal text-marino transition-colors hover:bg-marino/5"
              >
                Ver cómo funciona
              </a>
            </div>
          </div>

          {/* Panel escalonado derecho (marino profundo con isotipo reverso) */}
          <div className="lg:col-span-5">
            <div className="stepped-corner flex h-full flex-col justify-between rounded-[24px] bg-marino p-7 text-crema sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-dorado">
                  Tres espacios, una sola cuenta
                </span>
                <TlatocanLogo variant="vertical-reverse" size="lg" className="-mt-1" />
              </div>

              <div className="mt-8 space-y-4">
                {[
                  {
                    n: "01",
                    title: "Día a día",
                    desc: "Sesiones semanales, materiales por enlace, tareas con rúbrica y pase de lista. Solo para miembros.",
                    indent: "sm:ml-14",
                  },
                  {
                    n: "02",
                    title: "Simulaciones cortas",
                    desc: "Cronómetro de precisión para prácticas rápidas de oratoria y refutación en aula.",
                    indent: "sm:ml-7",
                  },
                  {
                    n: "03",
                    title: "Modo MUN",
                    desc: "Comités ONU y Parlamentarios aislados, documentos PDF y consola proyectable de Mesa.",
                    indent: "",
                  },
                ].map((item) => (
                  <div
                    key={item.n}
                    className={`glass-on-navy flex items-center gap-4 rounded-[14px] px-5 py-4 ${item.indent}`}
                  >
                    <span className="text-4xl font-thin tabular-nums text-dorado">
                      {item.n}
                    </span>
                    <div>
                      <p className="text-base font-normal text-crema">{item.title}</p>
                      <p className="mt-0.5 text-[13px] font-light leading-[1.45] text-crema/75">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 01: PROTOCOLOS (Distribución editorial 3 / 5 / 4) */}
        <section id="protocolos" className="border-y border-marino/10 bg-crema-elevada py-20 lg:py-28">
          <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-10 px-6 sm:px-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-3">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                01
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Protocolos
              </h2>
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                Dos formas de debatir, con reglas y ritmos distintos. Practicamos ambos
                durante el semestre y los operamos en vivo en los modelos que organiza el club.
              </p>
            </div>

            {/* Columna ancha oscura: ONU */}
            <article className="rounded-[24px] bg-marino p-8 text-crema sm:p-10 lg:col-span-5">
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                Naciones Unidas
              </span>
              <h3 className="mt-2 text-6xl font-thin tracking-[0.04em] text-crema">
                ONU
              </h3>

              <ul className="mt-8 divide-y divide-crema/12">
                {[
                  ["Pase de lista y quórum", "50% + 1"],
                  ["Posicionamientos y Lista de Oradores", "2:00 min"],
                  ["Caucus moderado e inmoderado", "5 a 25 min"],
                  ["Puntos, mociones, sanciones y veto (CS)", "Por comité"],
                  ["Flujo documental y votación nominal", "3 rondas"],
                ].map(([label, meta]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-light text-crema">
                      <span className="h-2 w-2 shrink-0 bg-dorado" aria-hidden="true" />
                      {label}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-dorado">
                      {meta}
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            {/* Columna desplazada hacia abajo: Protocolo Parlamentario / Cámara de Senadores */}
            <article className="lg:col-span-4 lg:pt-16">
              <div className="rounded-[24px] border border-marino/15 bg-crema p-8">
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/70">
                  Parlamentario · Cámara de Senadores
                </span>
                <h3 className="mt-2 text-4xl font-extralight text-marino">
                  Parlamento
                </h3>

                <ul className="mt-7 space-y-4">
                  {[
                    "Juramento, presentación de iniciativa y 1ª ronda (A favor / En contra)",
                    "Réplicas, contrarréplicas y preguntas parlamentarias",
                    "13 mociones que pueden interrumpir al orador en cualquier momento",
                    "Desafuero con carpeta previa y mayoría calificada obligatoria (3/4)",
                    "Votación económica a mano alzada (50% + 1), dictamen y clausura",
                  ].map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-3 text-[15px] font-light leading-[1.45] text-marino/90"
                    >
                      <span
                        className="mt-2 h-2 w-2 shrink-0 bg-dorado"
                        aria-hidden="true"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* SECCIÓN 02: PROGRAMA FORMATIVO Y NEUTRALIDAD */}
        <section id="programa" className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-24">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                02
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Ruta formativa
              </h2>
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                Nivelamos desde el primer día a estudiantes sin experiencia previa con quienes ya
                han debatido, mediante mentoría horizontal, células multidisciplinarias y evaluación
                formativa con rúbricas hacia la organización de <strong>TLATOCAMUN</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
              {[
                {
                  num: "I",
                  title: "Arquitectura institucional",
                  desc: "Historia, estructura y facultades del Sistema de Naciones Unidas y del Congreso de la Unión.",
                },
                {
                  num: "II",
                  title: "Argumentación AREI y Soft Skills",
                  desc: "Investigación en fuentes oficiales, lógica argumentativa, refutación, oratoria ejecutiva y negociación.",
                },
                {
                  num: "III",
                  title: "Protocolo MUN y resoluciones",
                  desc: "Reglas de procedimiento, hojas de posición oficial, proyectos de resolución y micro-simulación.",
                },
                {
                  num: "IV",
                  title: "Protocolo Parlamentario Mexicano",
                  desc: "Estructura parlamentaria nacional, redacción de propuestas e iniciativas y sesión plenaria de evaluación.",
                },
              ].map((block) => (
                <div
                  key={block.num}
                  className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6"
                >
                  <span className="inline-block rounded-full bg-marino px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.1em] text-dorado">
                    Bloque {block.num}
                  </span>
                  <h3 className="mt-3 text-lg font-medium text-marino">{block.title}</h3>
                  <p className="mt-2 text-sm font-light leading-relaxed text-marino/80">
                    {block.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Declaratoria de Neutralidad, Gratuidad y Ética */}
          <div className="mt-12 grid grid-cols-1 gap-4 rounded-[24px] bg-marino p-7 text-crema sm:p-9 lg:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                Gratuidad e ingreso continuo
              </p>
              <p className="mt-2 text-sm font-light leading-relaxed text-crema/80">
                La pertenencia y las sesiones formativas son 100% gratuitas, con registro abierto
                todo el semestre y sin sanciones ni bajas automáticas por inasistencias.
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                Apartidismo y libre examen
              </p>
              <p className="mt-2 text-sm font-light leading-relaxed text-crema/80">
                En apego a la Legislación Universitaria, toda simulación es un ejercicio pedagógico:
                las posturas defendidas en tribuna no representan opiniones personales ni del club.
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                Ética y respeto en tribuna
              </p>
              <p className="mt-2 text-sm font-light leading-relaxed text-crema/80">
                Debate con rigor argumentativo y fuentes verificables, bajo el Código de Ética de la
                UNAM, convivencia pacífica y cero tolerancia a discriminación o ataques personales.
              </p>
            </div>
          </div>
        </section>

        {/* SECCIÓN 03: CÓMO ENTRAR (Escalera ascendente) */}
        <section id="entrar" className="border-t border-marino/10 bg-crema-elevada/50">
          <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-4">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                03
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Cómo entrar
              </h2>
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                El registro permanece abierto durante todo el semestre para estudiantes vigentes de
                la FCA UNAM, sin requisito de experiencia previa. La Mesa Directiva valida cada
                solicitud. Si participas como externo en un modelo MUN, tu cuenta la genera
                directamente la Mesa.
              </p>
              <div className="mt-8">
                <Link
                  href="/inscripcion"
                  className="inline-flex rounded-[14px] bg-dorado px-7 py-3.5 text-[15px] font-medium text-marino transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
                >
                  Llenar solicitud de ingreso
                </Link>
              </div>
            </div>

            {/* Tres peldaños ascendentes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end lg:col-span-8">
              <div className="flex flex-col justify-between rounded-[16px] border border-marino/12 bg-crema-elevada p-6 sm:min-h-[250px]">
                <span className="text-6xl font-thin text-marino">1</span>
                <div className="mt-6">
                  <h3 className="text-lg font-normal text-marino">
                    Llenas la solicitud
                  </h3>
                  <p className="mt-2 text-sm font-light leading-[1.55] text-marino/80">
                    Nombre, número de cuenta UNAM, licenciatura, semestre, turno y experiencia previa.
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-[16px] bg-marino p-6 text-crema sm:min-h-[305px]">
                <span className="text-6xl font-thin text-dorado">2</span>
                <div className="mt-6">
                  <h3 className="text-lg font-normal text-crema">
                    La Mesa Directiva la revisa
                  </h3>
                  <p className="mt-2 text-sm font-light leading-[1.55] text-crema/80">
                    Mientras se aprueba, tu cuenta permanece bloqueada en estado pendiente. No hay acceso parcial.
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-[16px] bg-dorado p-6 text-marino sm:min-h-[360px]">
                <span className="text-6xl font-thin text-marino">3</span>
                <div className="mt-6">
                  <h3 className="text-lg font-medium text-marino">
                    Entras a la plataforma
                  </h3>
                  <p className="mt-2 text-sm font-normal leading-[1.55] text-marino/90">
                    Accedes a Día a día, simulaciones cortas y los comités MUN a los que seas asignado.
                  </p>
                </div>
              </div>
            </div>
          </div>
          </div>
        </section>
      </main>

      {/* Pie institucional marino */}
      <footer className="bg-marino py-12 text-crema">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center sm:px-10">
          <TlatocanLogo variant="lockup" size="lg" />
          <p className="max-w-md text-xs font-light leading-[1.7] text-crema/70 sm:text-right">
            Club de Debate Tlatocan · Facultad de Contaduría y Administración, UNAM.
            Espacio estudiantil académico, formativo, multidisciplinario y apartidista.
          </p>
        </div>
      </footer>
    </div>
  );
}
