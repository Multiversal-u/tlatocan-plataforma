import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/MotionPrimitives";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-editorial-grid text-marino">
      {/* Cápsula flotante translúcida de vidrio marino (Figma 5:4) */}
      <SiteHeader
        logo={
          <Link
            href="/"
            aria-label="Club de Debate Tlatocan — inicio"
            className="flex items-center transition-opacity hover:opacity-90"
          >
            <TlatocanLogo variant="lockup" size="sm" priority />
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
                className="rounded-full px-4 py-2 text-sm font-light text-crema/90 transition-colors hover:bg-crema/8 hover:text-dorado"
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
        {/* HERO ASIMÉTRICO 7/5 (Figma 5:16) */}
        <section
          id="club"
          className="mx-auto grid max-w-[1340px] grid-cols-1 gap-12 px-6 pt-8 pb-20 sm:px-10 lg:grid-cols-12 lg:items-stretch lg:gap-14 lg:pt-12 lg:pb-28"
        >
          <Reveal className="flex flex-col justify-center lg:col-span-7">
            <div className="flex items-center gap-3.5">
              <span className="h-[2px] w-10 bg-dorado" aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
                Club de Debate · FCA UNAM
              </span>
            </div>

            <h1 className="mt-7 select-none">
              <span className="block text-[clamp(3.75rem,8.8vw,7.4rem)] font-thin uppercase leading-[0.86] tracking-[0.04em] text-marino">
                HABLAR
              </span>
              <span className="block pl-8 text-[clamp(3.75rem,8.8vw,7.4rem)] font-thin uppercase leading-[0.88] tracking-[0.04em] text-marino sm:pl-28">
                BIEN
              </span>
              <span className="mt-3 block text-[clamp(2rem,4.3vw,3.6rem)] font-extralight leading-[1.08] tracking-[-0.02em] text-marino">
                también se entrena.
              </span>
            </h1>

            <div className="mt-4 h-[3px] w-40 bg-dorado" aria-hidden="true" />

            <p className="mt-7 max-w-[540px] text-lg font-light leading-[1.62] text-marino/85">
              Espacio estudiantil académico, formativo, multidisciplinario y apartidista de la
              Facultad de Contaduría y Administración, UNAM. 100% gratuito y abierto a estudiantes
              de Administración, Contaduría, Informática y Negocios Internacionales sin requisito
              de experiencia previa.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/inscripcion"
                className="rounded-[14px] bg-dorado px-7 py-4 text-[15px] font-medium text-marino shadow-[0_8px_22px_rgba(197,160,89,0.28)] transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
              >
                Quiero inscribirme
              </Link>
              <a
                href="#protocolos"
                className="glass-cream rounded-[14px] px-7 py-4 text-[15px] font-normal text-marino transition-all hover:bg-white/80 active:scale-[0.98]"
              >
                Ver cómo funciona
              </a>
            </div>
          </Reveal>

          {/* Panel Escalera derecho (Figma 5:36 — firma piramidal + símbolo reverso limpio) */}
          <Reveal delay={0.08} className="lg:col-span-5">
            <div className="stepped-corner bg-navy-architectural flex h-full flex-col justify-between rounded-[24px] p-7 text-crema shadow-[0_26px_64px_rgba(17,34,66,0.24)] sm:p-9">
              <div className="flex justify-end pr-4 pt-1">
                <TlatocanLogo
                  variant="mark"
                  size="xl"
                  priority
                  className="!h-[124px] !w-[120px] sm:!h-[144px] sm:!w-[140px]"
                />
              </div>

              <div className="mt-6">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-dorado">
                  Tres espacios, una sola cuenta
                </span>

                <StaggerGroup className="mt-4 space-y-3.5" stagger={0.09}>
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
                      desc: "Cronómetro de precisión con anillo espiral para prácticas rápidas en el salón.",
                      indent: "sm:ml-7",
                    },
                    {
                      n: "03",
                      title: "Modo MUN",
                      desc: "Comités ONU y Parlamentarios aislados, documentos PDF y consola proyectable de Mesa.",
                      indent: "",
                    },
                  ].map((item) => (
                    <StaggerItem key={item.n} className={item.indent}>
                      <div className="glass-on-navy flex items-center gap-4 rounded-[14px] px-5 py-4 transition-transform duration-200 hover:-translate-y-0.5">
                        <span className="tabular-nums text-4xl font-thin text-dorado">
                          {item.n}
                        </span>
                        <div>
                          <p className="text-base font-normal text-crema">{item.title}</p>
                          <p className="mt-0.5 text-[13px] font-light leading-[1.45] text-crema/75">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </StaggerItem>
                  ))}
                </StaggerGroup>
              </div>
            </div>
          </Reveal>
        </section>

        {/* SECCIÓN 01: PROTOCOLOS (Distribución editorial asimétrica 3 / 5 / 4 — Figma 6:7) */}
        <section
          id="protocolos"
          className="border-y border-marino/10 bg-crema-elevada/75 py-20 backdrop-blur-[2px] lg:py-28"
        >
          <div className="mx-auto grid max-w-[1340px] grid-cols-1 gap-10 px-6 sm:px-10 lg:grid-cols-12 lg:gap-12">
            <Reveal className="lg:col-span-3">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                01
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Protocolos
              </h2>
              <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                Dos formas de debatir, con reglas y ritmos distintos. Practicamos ambos durante el
                semestre y los operamos en vivo en los modelos que organiza el club.
              </p>
            </Reveal>

            {/* Columna ancha oscura: ONU */}
            <Reveal delay={0.06} className="lg:col-span-5">
              <article className="stepped-corner-sm bg-navy-architectural h-full rounded-[24px] p-8 text-crema shadow-[0_22px_52px_rgba(17,34,66,0.2)] sm:p-10">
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
            </Reveal>

            {/* Columna desplazada hacia abajo: Parlamento en vidrio crema */}
            <Reveal delay={0.14} className="lg:col-span-4 lg:pt-16">
              <article className="glass-cream rounded-[24px] p-8">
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
              </article>
            </Reveal>
          </div>
        </section>

        {/* SECCIÓN 02: RUTA FORMATIVA (Composición editorial escalonada asimétrica, sin cuadrícula 2×2) */}
        <section id="programa" className="mx-auto max-w-[1340px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:sticky lg:top-24 lg:col-span-4">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                02
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Ruta formativa
              </h2>
              <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                Nivelamos desde el primer día a estudiantes sin experiencia previa con quienes ya
                han debatido, mediante mentoría horizontal, células multidisciplinarias y evaluación
                formativa con rúbricas hacia la organización de <strong>TLATOCAMUN</strong>.
              </p>
            </Reveal>

            <StaggerGroup className="space-y-4 lg:col-span-8" stagger={0.08}>
              {[
                {
                  num: "I",
                  tag: "Fundamentos",
                  title: "Arquitectura institucional",
                  desc: "Historia, estructura y facultades del Sistema de Naciones Unidas y del Congreso de la Unión.",
                  offset: "lg:mr-14",
                },
                {
                  num: "II",
                  tag: "Oratoria y lógica",
                  title: "Argumentación AREI y Soft Skills",
                  desc: "Investigación en fuentes oficiales, lógica argumentativa, refutación, oratoria ejecutiva y negociación.",
                  offset: "lg:ml-6 lg:mr-8",
                },
                {
                  num: "III",
                  tag: "Diplomacia",
                  title: "Protocolo MUN y resoluciones",
                  desc: "Reglas de procedimiento, hojas de posición oficial, proyectos de resolución y micro-simulación.",
                  offset: "lg:ml-12 lg:mr-4",
                },
                {
                  num: "IV",
                  tag: "Legislación",
                  title: "Protocolo Parlamentario Mexicano",
                  desc: "Estructura parlamentaria nacional, iniciativas, mociones, desafuero y sesión plenaria de evaluación.",
                  offset: "lg:ml-16",
                },
              ].map((block) => (
                <StaggerItem key={block.num} className={block.offset}>
                  <article className="glass-cream flex flex-col gap-4 rounded-[20px] p-6 transition-transform duration-200 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:gap-7 sm:px-8">
                    <div className="flex shrink-0 items-baseline gap-3 sm:w-28 sm:flex-col sm:gap-1">
                      <span className="text-4xl font-thin tracking-[0.06em] text-marino sm:text-5xl">
                        {block.num}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-marino/60">
                        {block.tag}
                      </span>
                    </div>
                    <div className="hidden h-12 w-px bg-dorado/60 sm:block" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-medium text-marino">{block.title}</h3>
                      <p className="mt-1.5 text-sm font-light leading-relaxed text-marino/80">
                        {block.desc}
                      </p>
                    </div>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>

          {/* Declaratoria de Gratuidad, Apartidismo y Ética con esquina piramidal */}
          <Reveal delay={0.1} className="mt-14">
            <div className="stepped-corner bg-navy-architectural grid grid-cols-1 gap-6 rounded-[24px] p-7 text-crema shadow-[0_22px_52px_rgba(17,34,66,0.2)] sm:p-10 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-crema/12">
              <div className="lg:pr-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Gratuidad e ingreso continuo
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  La pertenencia y las sesiones formativas son 100% gratuitas, con registro abierto
                  todo el semestre y sin sanciones ni bajas automáticas por inasistencias.
                </p>
              </div>
              <div className="lg:px-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Apartidismo y libre examen
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  En apego a la Legislación Universitaria, toda simulación es un ejercicio pedagógico:
                  las posturas defendidas en tribuna no representan opiniones personales ni del club.
                </p>
              </div>
              <div className="lg:pl-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Ética y respeto en tribuna
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  Debate con rigor argumentativo y fuentes verificables, bajo el Código de Ética de la
                  UNAM, convivencia pacífica y cero tolerancia a discriminación o ataques personales.
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* SECCIÓN 03: CÓMO ENTRAR (Escalera piramidal ascendente continua — Figma 6:59) */}
        <section id="entrar" className="border-t border-marino/10 bg-crema-elevada/55">
          <div className="mx-auto max-w-[1340px] px-6 py-20 sm:px-10 lg:py-28">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
              <Reveal className="lg:col-span-4">
                <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                  03
                </span>
                <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                  Cómo entrar
                </h2>
                <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
                <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                  El registro permanece abierto durante todo el semestre para estudiantes vigentes de
                  la FCA UNAM, sin requisito de experiencia previa. La Mesa Directiva valida cada
                  solicitud. Si participas como externo en un modelo MUN, tu cuenta la genera
                  directamente la Mesa.
                </p>
                <div className="mt-8">
                  <Link
                    href="/inscripcion"
                    className="inline-flex rounded-[14px] bg-dorado px-7 py-3.5 text-[15px] font-medium text-marino shadow-[0_8px_22px_rgba(197,160,89,0.28)] transition-all hover:bg-[#d1ae68] active:scale-[0.98]"
                  >
                    Llenar solicitud de ingreso
                  </Link>
                </div>
              </Reveal>

              {/* Tres peldaños ascendentes unidos (Figma 6:66 — 300 / 350 / 400px) */}
              <StaggerGroup
                className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end sm:gap-0 lg:col-span-8"
                stagger={0.1}
              >
                <StaggerItem>
                  <div className="glass-cream flex flex-col justify-between rounded-[16px] p-7 sm:min-h-[280px] sm:rounded-r-none sm:border-r-0">
                    <span className="text-7xl font-thin leading-none text-marino">1</span>
                    <div className="mt-6">
                      <h3 className="text-lg font-normal text-marino">
                        Llenas la solicitud
                      </h3>
                      <p className="mt-2 text-sm font-light leading-[1.55] text-marino/80">
                        Nombre, número de cuenta UNAM, licenciatura, semestre, turno y experiencia previa.
                      </p>
                    </div>
                  </div>
                </StaggerItem>

                <StaggerItem>
                  <div className="bg-navy-architectural flex flex-col justify-between rounded-[16px] p-7 text-crema shadow-[0_18px_40px_rgba(17,34,66,0.2)] sm:min-h-[340px] sm:rounded-none sm:rounded-t-[16px]">
                    <span className="text-7xl font-thin leading-none text-dorado">2</span>
                    <div className="mt-6">
                      <h3 className="text-lg font-normal text-crema">
                        La Mesa Directiva la revisa
                      </h3>
                      <p className="mt-2 text-sm font-light leading-[1.55] text-crema/80">
                        Mientras se aprueba, tu cuenta permanece bloqueada en estado pendiente. No hay acceso parcial.
                      </p>
                    </div>
                  </div>
                </StaggerItem>

                <StaggerItem>
                  <div className="flex flex-col justify-between rounded-[16px] bg-dorado p-7 text-marino shadow-[0_18px_40px_rgba(197,160,89,0.28)] sm:min-h-[400px] sm:rounded-l-none sm:rounded-t-[16px]">
                    <span className="text-7xl font-thin leading-none text-marino">3</span>
                    <div className="mt-6">
                      <h3 className="text-lg font-medium text-marino">
                        Entras a la plataforma
                      </h3>
                      <p className="mt-2 text-sm font-normal leading-[1.55] text-marino/90">
                        Accedes a Día a día, simulaciones cortas y los comités MUN a los que seas asignado.
                      </p>
                    </div>
                  </div>
                </StaggerItem>
              </StaggerGroup>
            </div>
          </div>
        </section>
      </main>

      {/* Pie institucional marino (Figma 6:79) */}
      <footer className="bg-navy-architectural border-t border-crema/10 py-12 text-crema">
        <div className="mx-auto flex max-w-[1340px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center sm:px-10">
          <TlatocanLogo variant="lockup" size="md" />
          <p className="max-w-md text-xs font-light leading-[1.7] text-crema/70 sm:text-right">
            Club de Debate Tlatocan · Facultad de Contaduría y Administración, UNAM.
            Espacio estudiantil académico, formativo, multidisciplinario y apartidista.
          </p>
        </div>
      </footer>
    </div>
  );
}
