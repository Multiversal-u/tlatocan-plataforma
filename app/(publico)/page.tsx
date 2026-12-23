import Image from "next/image";
import Link from "next/link";
import { TlatocanLogo } from "@/components/brand/TlatocanLogo";
import { ScrollRevealHeader } from "@/components/landing/ScrollRevealHeader";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/MotionPrimitives";
import { CommitteePortfolioShowcase } from "@/components/landing/CommitteePortfolioShowcase";

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-editorial-grid text-marino">
      {/* Barra cápsula flotante translúcida — oculta en el Hero y activa suavemente al bajar */}
      <ScrollRevealHeader heroId="inicio" />

      <main>
        {/* ESTADO 1: HERO FULL-BLEED CINEMATOGRÁFICO (100svh, sin barra superior, cristal transparente) */}
        <section
          id="inicio"
          className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-marino text-crema"
        >
          {/* Fotografía real de tribuna a sangre completa */}
          <Image
            src="/images/debate-tribuna.webp"
            alt="Micrófono en tribuna de debate iluminada, símbolo del ejercicio de oratoria y argumentación del Club de Debate Tlatocan"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />

          {/* Velos direccionales en Azul Marino UNAM para contraste WCAG AAA dejando lucir el bokeh a la derecha */}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#112242]/95 via-[#112242]/76 to-[#112242]/30"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#112242]/40 via-transparent to-[#112242]/92"
            aria-hidden="true"
          />

          {/* Trama vertical arquitectónica sutil */}
          <div
            className="pointer-events-none absolute inset-0 mx-auto hidden max-w-[1340px] grid-cols-4 px-10 lg:grid"
            aria-hidden="true"
          >
            <div className="border-l border-crema/[0.06]" />
            <div className="border-l border-crema/[0.06]" />
            <div className="border-l border-crema/[0.06]" />
            <div className="border-x border-crema/[0.06]" />
          </div>

          {/* Firma piramidal escalonada en esquina superior derecha */}
          <div
            className="pointer-events-none absolute top-0 right-0 flex flex-col items-end"
            aria-hidden="true"
          >
            <span className="block h-3 w-20 bg-dorado/25 sm:h-3.5 sm:w-24" />
            <span className="block h-3 w-14 bg-dorado/40 sm:h-3.5 sm:w-16" />
            <span className="block h-3 w-7 bg-dorado/65 sm:h-3.5 sm:w-8" />
          </div>

          {/* Cabecera silenciosa flotante (sin barra superior) */}
          <div className="relative z-10 mx-auto flex w-full max-w-[1340px] items-center justify-between gap-4 px-5 pt-6 sm:px-10 sm:pt-9">
            <a
              href="#inicio"
              aria-label="Club de Debate Tlatocan — inicio"
              className="flex items-center transition-opacity hover:opacity-90"
            >
              <TlatocanLogo variant="lockup" size="sm" priority />
            </a>

            <Link
              href="/login"
              className="glass-clear-on-dark inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-normal text-crema transition-all hover:bg-white/15 active:scale-[0.98] sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <span>Iniciar sesión</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {/* Composición monumental central */}
          <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1340px] grid-cols-1 gap-8 px-5 py-10 sm:px-10 lg:grid-cols-12 lg:items-end lg:gap-10 lg:py-12">
            <Reveal className="lg:col-span-8">
              <div className="flex items-center gap-3.5">
                <span className="h-[2px] w-10 bg-dorado" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado sm:text-xs">
                  Seminario Estudiantil Permanente · FCA UNAM
                </span>
              </div>

              <h1 className="mt-6 select-none">
                <span className="block text-[clamp(3.6rem,8.4vw,7.2rem)] font-thin uppercase leading-[0.86] tracking-[0.04em] text-crema">
                  HABLAR
                </span>
                <span className="block pl-8 text-[clamp(3.6rem,8.4vw,7.2rem)] font-thin uppercase leading-[0.88] tracking-[0.04em] text-crema sm:pl-24">
                  BIEN
                </span>
                <span className="mt-3 block text-[clamp(1.85rem,4vw,3.3rem)] font-extralight leading-[1.08] tracking-[-0.02em] text-crema/95">
                  también se entrena.
                </span>
              </h1>

              <div className="mt-5 h-[3px] w-36 bg-dorado" aria-hidden="true" />

              <p className="mt-6 max-w-[600px] text-base font-light leading-[1.64] text-crema/86 sm:text-[17px]">
                Argumentación con evidencia,{" "}
                <strong className="font-normal text-crema">Modelo de Naciones Unidas</strong> y{" "}
                <strong className="font-normal text-crema">Cámara de Senadores</strong> en la
                Facultad de Contaduría y Administración, UNAM. Dos sesiones presenciales por semana,
                100% gratuito e integrado con{" "}
                <strong className="font-normal text-crema">
                  Actividades de Formación Integral
                </strong>
                .
              </p>

              <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <Link
                  href="/inscripcion"
                  className="inline-flex w-full items-center justify-center rounded-[14px] bg-dorado px-7 py-4 text-[15px] font-semibold text-marino shadow-[0_10px_28px_rgba(197,160,89,0.32)] transition-all hover:bg-[#d1ae68] active:scale-[0.98] sm:w-auto"
                >
                  Quiero inscribirme
                </Link>
                <a
                  href="#club"
                  className="glass-clear-on-dark inline-flex w-full items-center justify-center gap-2 rounded-[14px] px-7 py-4 text-[15px] font-normal text-crema transition-all hover:bg-white/15 active:scale-[0.98] sm:w-auto"
                >
                  <span>Explorar el club</span>
                  <span aria-hidden="true">↓</span>
                </a>
              </div>
            </Reveal>

            {/* Tarjeta flotante de cristal transparente neutro sobre el bokeh de la tribuna */}
            <Reveal delay={0.1} className="lg:col-span-4 lg:pb-1">
              <aside className="glass-clear-on-dark rounded-[20px] p-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Doble entrenamiento
                </p>
                <p className="mt-2 text-base font-normal leading-snug text-crema">
                  ONU Multilateral + Senado Nacional
                </p>
                <p className="mt-1.5 text-xs font-light leading-relaxed text-crema/82">
                  Abierto a las 4 licenciaturas FCA de cualquier semestre, sin requisito de
                  experiencia previa y 100% gratuito.
                </p>
              </aside>
            </Reveal>
          </div>

          {/* Franja inferior editorial + indicador de scroll */}
          <div className="relative z-10 w-full">
            <div className="mx-auto max-w-[1340px] px-5 pb-6 sm:px-10 sm:pb-7">
              <div className="flex flex-col gap-4 border-t border-crema/15 pt-4 lg:flex-row lg:items-center lg:justify-between">
                <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-light text-crema/85">
                  {[
                    "100% gratuito",
                    "2 sesiones presenciales / semana",
                    "Formación Integral FCA UNAM",
                    "Abierto y apartidista",
                  ].map((fact) => (
                    <li key={fact} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 bg-dorado" aria-hidden="true" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href="#club"
                  className="group inline-flex w-fit items-center gap-3 text-[10px] font-medium uppercase tracking-[0.16em] text-dorado transition-opacity hover:opacity-90"
                >
                  <span>Desliza para entrar</span>
                  <span
                    className="glass-clear-on-dark flex h-7 w-7 items-center justify-center rounded-full text-xs text-dorado transition-transform duration-200 group-hover:translate-y-0.5"
                    aria-hidden="true"
                  >
                    ↓
                  </span>
                </a>
              </div>
            </div>
            <div className="h-[3px] w-full bg-dorado/85" aria-hidden="true" />
          </div>
        </section>

        {/* ESTADO 2 (APERTURA SOBRE CREMA EDITORIAL): TRES ESPACIOS, UNA SOLA CUENTA */}
        <section
          id="club"
          className="scroll-mt-28 mx-auto max-w-[1340px] px-5 py-20 sm:px-10 md:scroll-mt-24 lg:py-28"
        >
          <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:gap-12">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/75">
                La plataforma del club
              </span>
              <h2 className="mt-2.5 text-3xl font-extralight tracking-[-0.015em] text-marino sm:text-5xl">
                Tres espacios, una sola cuenta.
              </h2>
              <div className="mt-4 h-[2px] w-16 bg-dorado" aria-hidden="true" />
            </div>
            <p className="max-w-lg text-[15px] font-light leading-[1.65] text-marino/80">
              Con un mismo acceso gratuito pasas de las clínicas semanales al cronómetro de aula y
              a los comités oficiales de Naciones Unidas y Cámara de Senadores.
            </p>
          </Reveal>

          <StaggerGroup
            className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3"
            stagger={0.09}
          >
            {[
              {
                n: "01",
                title: "Día a día",
                desc: "Clínicas metodológicas, materiales por enlace, entregables con rúbrica de 5 dimensiones y pase de lista.",
                dark: false,
              },
              {
                n: "02",
                title: "Simulaciones cortas",
                desc: "Laboratorio deliberativo con cronómetro de precisión y anillo espiral para refutación cronometrada.",
                dark: true,
              },
              {
                n: "03",
                title: "Modo MUN y Senado",
                desc: "Comités ONU y Cámara de Senadores aislados, biblioteca PDF y consola proyectable de Mesa.",
                dark: false,
              },
            ].map((item) => (
              <StaggerItem key={item.n} className="h-full">
                <article
                  className={`flex h-full flex-col justify-between rounded-[22px] p-7 transition-transform duration-200 hover:-translate-y-0.5 sm:p-8 ${
                    item.dark
                      ? "stepped-corner-sm bg-navy-architectural text-crema shadow-[0_22px_52px_rgba(17,34,66,0.2)]"
                      : "glass-cream text-marino"
                  }`}
                >
                  <span
                    className={`tabular-nums text-5xl font-thin leading-none ${
                      item.dark ? "text-dorado" : "text-marino"
                    }`}
                  >
                    {item.n}
                  </span>
                  <div className="mt-6">
                    <h3
                      className={`text-xl font-medium ${
                        item.dark ? "text-crema" : "text-marino"
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`mt-2 text-sm font-light leading-[1.6] ${
                        item.dark ? "text-crema/82" : "text-marino/80"
                      }`}
                    >
                      {item.desc}
                    </p>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </section>

        {/* SECCIÓN 01: PROTOCOLOS (Distribución editorial asimétrica 3 / 5 / 4 — Figma 6:7) */}
        <section
          id="protocolos"
          className="scroll-mt-28 border-y border-marino/10 bg-crema-elevada/75 py-20 backdrop-blur-[2px] md:scroll-mt-24 lg:py-28"
        >
          <div className="mx-auto grid max-w-[1340px] grid-cols-1 gap-10 px-5 sm:px-10 lg:grid-cols-12 lg:gap-12">
            <Reveal className="lg:col-span-3">
              <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                01
              </span>
              <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                Protocolos
              </h2>
              <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
              <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                Entrenamiento dual que cubre todo el espectro deliberativo: la negociación
                multilateral consensuada de <strong>Naciones Unidas</strong> y la agilidad
                procesal bajo fuego cruzado de la <strong>Cámara de Senadores</strong>.
              </p>
              <div className="mt-6 space-y-2 border-t border-marino/12 pt-5 text-xs text-marino/75">
                <p className="font-semibold uppercase tracking-[0.12em] text-marino">
                  Operación bisemanal · 4 h/semana
                </p>
                <p className="font-light leading-relaxed">
                  <strong>Sesión 1:</strong> Clínica Metodológica y Analítica (2 h).
                </p>
                <p className="font-light leading-relaxed">
                  <strong>Sesión 2:</strong> Laboratorio Deliberativo y simulaciones (2 h).
                </p>
              </div>
            </Reveal>

            {/* Columna ancha oscura: ONU (Unidad 3 del Plan Didáctico) */}
            <Reveal delay={0.06} className="lg:col-span-5">
              <article className="stepped-corner-sm bg-navy-architectural flex h-full flex-col overflow-hidden rounded-[24px] text-crema shadow-[0_22px_52px_rgba(17,34,66,0.2)]">
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <Image
                    src="/images/naciones-unidas.webp"
                    alt="Salón de la Asamblea General de las Naciones Unidas durante una sesión multilateral"
                    fill
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-cover object-center"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#112242] via-[#112242]/35 to-transparent"
                    aria-hidden="true"
                  />
                  <span className="absolute bottom-3 left-6 rounded-full border border-crema/20 bg-marino/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-crema/90 backdrop-blur-sm sm:left-8">
                    Asamblea General · Naciones Unidas
                  </span>
                </div>

                <div className="p-7 pt-5 sm:p-10 sm:pt-6">
                  <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                    Deliberación Diplomática Multilateral
                  </span>
                  <h3 className="mt-2 text-6xl font-thin tracking-[0.04em] text-crema">
                    ONU
                  </h3>

                  <ul className="mt-7 divide-y divide-crema/12">
                    {[
                      ["Pase de lista, quórum y categorías (Miembro, Observador, Veto)", "50% + 1"],
                      ["Posicionamientos alfabéticos y Lista de Oradores", "2:00 min"],
                      ["Caucus moderado e inmoderado (1 extensión menor)", "5 a 25 min"],
                      ["Puntos (Privilegio, Duda, Orden, Evidencia) y sanciones", "Por comité"],
                      ["Hoja de postura, resoluciones, enmiendas (15%) y votación", "3 rondas"],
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
                </div>
              </article>
            </Reveal>

            {/* Columna desplazada hacia abajo: Parlamento Nacional / Cámara de Senadores (Unidad 4) */}
            <Reveal delay={0.14} className="lg:col-span-4 lg:pt-14">
              <article className="glass-cream overflow-hidden rounded-[24px]">
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <Image
                    src="/images/senado-mexico.webp"
                    alt="Edificio sede de la Cámara de Senadores del Congreso de la Unión en la Ciudad de México"
                    fill
                    sizes="(max-width: 1024px) 100vw, 34vw"
                    className="object-cover object-center"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#112242]/85 via-[#112242]/20 to-transparent"
                    aria-hidden="true"
                  />
                  <span className="absolute bottom-3 left-6 rounded-full border border-crema/20 bg-marino/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-crema backdrop-blur-sm">
                    Cámara de Senadores · México
                  </span>
                </div>

                <div className="p-7 sm:p-8">
                  <span className="text-xs font-medium uppercase tracking-[0.14em] text-marino/75">
                    Parlamentario Nacional · Cámara de Senadores
                  </span>
                  <h3 className="mt-2 text-4xl font-extralight text-marino">
                    Senado
                  </h3>

                  <ul className="mt-6 space-y-4">
                    {[
                      "Apertura solemne, juramento, himno nacional y presentación de iniciativa de ley",
                      "1ª ronda (A favor / En contra), réplicas, contrarréplicas y preguntas parlamentarias",
                      "Interrupción inmediata con mociones de control, rectificación, cuestionamiento e ilustración",
                      "Alusiones (máx. 2 niveles), Puntos de Acuerdo y Desafuero con carpeta previa (3/4)",
                      "Cierre de debate, votación económica a mano alzada (50% + 1), dictamen y clausura",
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
            </Reveal>
          </div>
        </section>

        {/* SECCIÓN 02: PLAN DIDÁCTICO — 4 UNIDADES + 2 RUTAS PARALELAS */}
        <section
          id="programa"
          className="scroll-mt-28 mx-auto max-w-[1340px] px-5 py-20 sm:px-10 md:scroll-mt-24 lg:py-28"
        >
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <Reveal className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
              <div>
                <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                  02
                </span>
                <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                  Plan didáctico
                </h2>
                <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
                <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                  Colocamos el rigor lógico, retórico y geoeconómico antes del formalismo de foro:
                  así cada propuesta sostiene su viabilidad jurídica, financiera, operativa y
                  tecnológica bajo el <strong>Método del Caso</strong>.
                </p>
              </div>

              {/* Dos rutas paralelas que conviven en el aula */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/75">
                  Dos rutas paralelas en el aula
                </p>
                <div className="glass-cream rounded-[16px] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-marino">
                    Ruta de Fundamentos Deliberativos
                  </p>
                  <p className="mt-1 text-xs font-light leading-relaxed text-marino/80">
                    Para quienes ingresan por primera vez: acompañamiento gradual en estructura
                    lógica, fuentes primarias y mecánica de ambos protocolos.
                  </p>
                </div>
                <div className="glass-cream rounded-[16px] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-marino">
                    Ruta de Profundización y Conducción
                  </p>
                  <p className="mt-1 text-xs font-light leading-relaxed text-marino/80">
                    Para quienes tienen experiencia previa, semestres avanzados o segunda
                    licenciatura: casos regulatorios complejos, circuitos interuniversitarios y
                    capacitación en Mesa Directiva.
                  </p>
                </div>
              </div>
            </Reveal>

            <StaggerGroup className="space-y-4 lg:col-span-8" stagger={0.08}>
              {[
                {
                  num: "I",
                  tag: "Lógica y negociación",
                  title: "Argumentación, Lógica Aplicada, Retórica y Negociación Estratégica",
                  desc: "Marco ético UNAM (arts. 2º, 3º y 95) y juego de roles; modelos AREI y Toulmin, Pragma-dialéctica, esquemas de Walton, Nueva Retórica, anatomía de falacias, erística y sesgos cognitivos; flowing, refutación, ponderación de impactos, oratoria ejecutiva y Método Harvard (MAAN y ZOPA).",
                  offset: "lg:mr-14",
                },
                {
                  num: "II",
                  tag: "Evidencia y entorno",
                  title: "Geoeconomía, Asuntos Internacionales e Inteligencia Multidisciplinaria",
                  desc: "Relaciones Internacionales y Economía Política Internacional (OMC, FMI, Banco Mundial, OCDE); triangulación documental (SBFCA, SBUNAM, revista DIFCA y OUNI); Prospectiva Estratégica de Godet, PESTEL, Análisis de Impacto Regulatorio (AIR — OCDE), modelado de las 4 carreras FCA y policy briefs.",
                  offset: "lg:ml-6 lg:mr-8",
                },
                {
                  num: "III",
                  tag: "Diplomacia multilateral",
                  title: "Deliberación Diplomática Multilateral: Modelo de Naciones Unidas (ONU)",
                  desc: "Carta de la ONU y resoluciones recomendatorias vs. vinculantes (Cap. VI y VII CS); delegaciones, observadores y veto; lista de oradores, caucus, puntos (incluyendo Evidencia), notas diplomáticas y sanciones; Hojas de Postura, Anteproyectos, enmiendas (15%) y votación en tres rondas.",
                  offset: "lg:ml-12 lg:mr-4",
                },
                {
                  num: "IV",
                  tag: "Legislación nacional",
                  title: "Deliberación Legislativa y Procesal: Cámara de Senadores",
                  desc: "Marco constitucional (arts. 70, 71, 72 y 76), etiqueta senatorial e ingeniería de iniciativas de ley; debate en Pleno con interrupción inmediata mediante mociones de control, rectificación, cuestionamiento e ilustración; límite de 2 niveles en alusiones, Puntos de Acuerdo y Juicio de Procedencia (Desafuero).",
                  offset: "lg:ml-16",
                },
              ].map((block) => (
                <StaggerItem key={block.num} className={block.offset}>
                  <article className="glass-cream flex flex-col gap-4 rounded-[20px] p-6 transition-transform duration-200 hover:-translate-y-0.5 sm:flex-row sm:items-start sm:gap-7 sm:px-8">
                    <div className="flex shrink-0 items-baseline gap-3 sm:w-32 sm:flex-col sm:gap-1">
                      <span className="text-4xl font-thin tracking-[0.06em] text-marino sm:text-5xl">
                        {block.num}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-marino/75">
                        {block.tag}
                      </span>
                    </div>
                    <div className="hidden h-20 w-px shrink-0 bg-dorado/60 sm:block" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-medium leading-snug text-marino">
                        {block.title}
                      </h3>
                      <p className="mt-2 text-sm font-light leading-relaxed text-marino/80">
                        {block.desc}
                      </p>
                    </div>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>

          {/* Declaratoria institucional: Gratuidad + Formación Integral, Apartidismo y Evaluación Formativa */}
          <Reveal delay={0.1} className="mt-14">
            <div className="stepped-corner bg-navy-architectural grid grid-cols-1 gap-6 rounded-[24px] p-7 text-crema shadow-[0_22px_52px_rgba(17,34,66,0.2)] sm:p-10 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-crema/12">
              <div className="lg:pr-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Gratuidad y Formación Integral
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  Acceso 100% gratuito y abierto todo el ciclo escolar a cualquier semestre
                  (incluidas etapas terminales o segunda carrera). Se integra con las{" "}
                  <strong className="font-normal text-crema">
                    Actividades de Formación Integral
                  </strong>{" "}
                  acreditadas por la Secretaría de Relaciones y Extensión Universitaria como
                  requisito de titulación.
                </p>
              </div>
              <div className="lg:px-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Apartidismo y libre examen
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  En apego a los artículos 2º, 3º y 95 del Estatuto General y al Código de Ética de
                  la UNAM, toda simulación opera bajo el principio del juego de roles: las posturas
                  defendidas en tribuna no representan opiniones personales ni del club.
                </p>
              </div>
              <div className="lg:pl-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Evaluación formativa y acervos
                </p>
                <p className="mt-2.5 text-sm font-light leading-relaxed text-crema/82">
                  Retroalimentación estrictamente diagnóstica mediante rúbrica progresiva en 5
                  dimensiones (sin efecto en el historial escolar), respaldada en acervos del
                  SBFCA, SBUNAM, revista <em>Contaduría y Administración</em> (DIFCA) y el OUNI.
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* SECCIÓN 03: CARTERA PRIORITARIA DE COMITÉS Y CONVERGENCIA FCA */}
        <section
          id="comites"
          className="scroll-mt-28 border-y border-marino/10 bg-crema-elevada/75 py-20 backdrop-blur-[2px] md:scroll-mt-24 lg:py-28"
        >
          <div className="mx-auto max-w-[1340px] space-y-10 px-5 sm:px-10">
            <Reveal className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-5">
                <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                  03
                </span>
                <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                  Cartera de comités
                </h2>
                <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
              </div>
              <p className="text-[15px] font-light leading-[1.65] text-marino/80 lg:col-span-7">
                Mantenemos una agenda plural que habilita asuntos cívicos y globales generales para
                circuitos interuniversitarios, junto con una{" "}
                <strong className="font-medium text-marino">cartera prioritaria FCA</strong> de 8
                órganos y 24 tópicos donde Contaduría, Administración, Informática y Negocios
                Internacionales convergen obligatoriamente.
              </p>
            </Reveal>

            <CommitteePortfolioShowcase />
          </div>
        </section>

        {/* SECCIÓN 04: CÓMO ENTRAR (Escalera piramidal ascendente continua — Figma 6:59) */}
        <section id="entrar" className="scroll-mt-28 md:scroll-mt-24">
          <div className="mx-auto max-w-[1340px] px-5 py-20 sm:px-10 lg:py-28">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
              <Reveal className="lg:col-span-4">
                <span className="block text-7xl font-thin leading-none text-marino sm:text-8xl">
                  04
                </span>
                <h2 className="mt-4 text-3xl font-extralight uppercase tracking-[0.08em] text-marino">
                  Cómo entrar
                </h2>
                <div className="mt-3 h-[2px] w-14 bg-dorado" aria-hidden="true" />
                <p className="mt-5 text-[15px] font-light leading-[1.65] text-marino/80">
                  Registro abierto durante todo el ciclo lectivo para estudiantes vigentes de
                  cualquier semestre de la FCA UNAM (incluidas etapas terminales o segunda
                  carrera), sin requisito de experiencia previa. Si participas como externo en un
                  modelo MUN, tu cuenta la genera directamente la Mesa Directiva.
                </p>
                <div className="mt-8">
                  <Link
                    href="/inscripcion"
                    className="inline-flex w-full items-center justify-center rounded-[14px] bg-dorado px-7 py-3.5 text-[15px] font-medium text-marino shadow-[0_8px_22px_rgba(197,160,89,0.28)] transition-all hover:bg-[#d1ae68] active:scale-[0.98] sm:w-auto"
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
                        Accedes a Día a día, simulaciones cortas y los comités ONU o Senado a los que seas asignado.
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
        <div className="mx-auto max-w-[1340px] space-y-8 px-5 sm:px-10">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <TlatocanLogo variant="lockup" size="md" />
            <nav
              aria-label="Enlaces legales e institucionales"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-normal text-crema/85"
            >
              <Link href="/inscripcion" className="transition-colors hover:text-dorado">
                Solicitud de ingreso
              </Link>
              <Link href="/login" className="transition-colors hover:text-dorado">
                Iniciar sesión
              </Link>
              <Link href="/privacidad" className="transition-colors hover:text-dorado">
                Aviso de Privacidad
              </Link>
              <Link href="/terminos" className="transition-colors hover:text-dorado">
                Términos y Condiciones
              </Link>
            </nav>
          </div>
          <div className="flex flex-col justify-between gap-3 border-t border-crema/12 pt-6 text-xs font-light leading-[1.7] text-crema/75 sm:flex-row sm:items-center">
            <p>
              Club de Debate Tlatocan · Facultad de Contaduría y Administración, UNAM.
              Seminario estudiantil permanente, abierto, académico y apartidista.
            </p>
            <p className="shrink-0 text-crema/75">
              Contacto institucional: Mesa Directiva vigente.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
