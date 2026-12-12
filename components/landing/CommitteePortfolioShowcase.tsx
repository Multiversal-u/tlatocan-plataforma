"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { SlidingPill } from "@/components/motion/MotionPrimitives";

type PortfolioTab = "onu" | "senado" | "fca";

interface TopicItem {
  code: string;
  title: string;
  summary: string;
}

interface CommitteePortfolioItem {
  id: string;
  num: string;
  acronym: string;
  subtitle: string;
  topics: TopicItem[];
}

const ONU_PORTFOLIO: CommitteePortfolioItem[] = [
  {
    id: "agnu-ecosoc",
    num: "01",
    acronym: "AGNU / ECOSOC",
    subtitle: "Fiscalidad internacional, arquitectura bancaria y finanzas climáticas",
    topics: [
      {
        code: "1.1",
        title: "Tributación de la economía digital, Pilar Uno y Dos (BEPS) y precios de transferencia",
        summary:
          "Acuerdos vinculantes para gravar plataformas sin presencia física, impuesto mínimo global y freno a la erosión de bases imponibles.",
      },
      {
        code: "1.2",
        title: "Arquitectura prudencial ante criptoactivos, CBDC y finanzas descentralizadas",
        summary:
          "Supervisión bancaria alineada con Basilea IV, trazabilidad contra lavado de dinero y reserva de liquidez frente a medios de pago digitales.",
      },
      {
        code: "1.3",
        title: "Reestructuración de deuda soberana y estandarización de finanzas climáticas",
        summary:
          "Canje de deuda por acción climática, emisión verificable de bonos verdes y contabilización de riesgos ambientales.",
      },
    ],
  },
  {
    id: "cstd-unesco",
    num: "02",
    acronym: "CSTD / UNESCO",
    subtitle: "Inteligencia Artificial, ciberseguridad e inclusión tecnológica",
    topics: [
      {
        code: "2.1",
        title: "Gobernanza multilateral de la Inteligencia Artificial y auditoría algorítmica",
        summary:
          "Explicabilidad de modelos, prevención de sesgos en crédito o empleo, propiedad intelectual y responsabilidad civil.",
      },
      {
        code: "2.2",
        title: "Ciberseguridad de infraestructuras críticas, datos transfronterizos e informática forense",
        summary:
          "Conciliación entre soberanía digital y cómputo en la nube bajo estándares ISO 27000 y COBIT para redes financieras y logísticas.",
      },
      {
        code: "2.3",
        title: "Cooperación tecnológica y cierre de la brecha digital en economías emergentes",
        summary:
          "Transferencia tecnológica, conectividad segura y talento digital sin generar nuevas dependencias monopólicas.",
      },
    ],
  },
  {
    id: "unctad-omc",
    num: "03",
    acronym: "UNCTAD / OMC",
    subtitle: "Comercio global, cadenas de valor y competencia digital",
    topics: [
      {
        code: "3.1",
        title: "Resiliencia de cadenas globales de valor frente a disputas geoeconómicas",
        summary:
          "Reforma al órgano de solución de diferencias de la OMC, subsidios en sectores estratégicos y mitigación de cuellos logísticos.",
      },
      {
        code: "3.2",
        title: "Facilitación aduanera digital y capítulos de nueva generación en tratados",
        summary:
          "Interoperabilidad aduanera, reglas para comercio electrónico, servicios transfronterizos e inclusión de pequeñas exportadoras.",
      },
      {
        code: "3.3",
        title: "Regulación internacional de competencia en mercados digitales y plataformas dominantes",
        summary:
          "Principios antimonopolio coordinados frente a concentración de datos, autopreferencia algorítmica y barreras de entrada.",
      },
    ],
  },
  {
    id: "pnuma-oit",
    num: "04",
    acronym: "PNUMA / OIT",
    subtitle: "Sostenibilidad auditable, futuro del trabajo y transición justa",
    topics: [
      {
        code: "4.1",
        title: "Debida diligencia ambiental y homologación de reportes de sostenibilidad (IFRS S1 y S2)",
        summary:
          "Estándares auditables para triple cuenta de resultados, economía circular y verificación de proveedores internacionales.",
      },
      {
        code: "4.2",
        title: "Automatización, economía de plataformas e igualdad sustantiva de género",
        summary:
          "Reconversión profesional, protección social portátil para trabajadores digitales, equidad salarial y gobierno corporativo.",
      },
      {
        code: "4.3",
        title: "Transición energética justa y gobernanza de minerales críticos",
        summary:
          "Abastecimiento de litio, cobre y tierras raras con criterios ambientales estrictos, consulta comunitaria y valor agregado local.",
      },
    ],
  },
];

const SENADO_PORTFOLIO: CommitteePortfolioItem[] = [
  {
    id: "hacienda-ciencia",
    num: "01",
    acronym: "Hacienda y Crédito Público · Ciencia, Tecnología e Innovación",
    subtitle: "Ley Fintech, algoritmos tributarios e incentivos verdes",
    topics: [
      {
        code: "1.1",
        title: "Reforma integral a la Ley Fintech, finanzas abiertas y activos virtuales",
        summary:
          "Ciberseguridad bancaria, prevención de lavado de dinero (PLD) y protección al usuario sin asfixiar la innovación.",
      },
      {
        code: "1.2",
        title: "Fiscalización electrónica, algoritmos tributarios y garantías del contribuyente",
        summary:
          "Límites al uso de IA y minería de datos sobre CFDI y contabilidad electrónica con seguridad jurídica y proporcionalidad.",
      },
      {
        code: "1.3",
        title: "Incentivos fiscales auditables para transición energética y desarrollo tecnológico",
        summary:
          "Deducciones condicionadas a métricas verificables de innovación y reducción de emisiones cuidando la sostenibilidad fiscal.",
      },
    ],
  },
  {
    id: "economia-trabajo",
    num: "02",
    acronym: "Economía, Comercio Exterior · Trabajo y Previsión Social",
    subtitle: "Nearshoring, trabajo en plataformas y compras públicas sustentables",
    topics: [
      {
        code: "2.1",
        title: "Ley marco de política industrial y encadenamiento de MiPyMEs (nearshoring)",
        summary:
          "Acceso a crédito, adopción de sistemas ERP, certificación de calidad y energía para integrarse a cadenas exportadoras.",
      },
      {
        code: "2.2",
        title: "Regulación del trabajo en plataformas digitales, teletrabajo y productividad",
        summary:
          "Seguridad social, transparencia algorítmica en asignación de tareas y derecho a la desconexión preservando formalización.",
      },
      {
        code: "2.3",
        title: "Fomento al emprendimiento social, cooperativismo y compras públicas sustentables",
        summary:
          "Adquisiciones gubernamentales y marco contable-tributario para proyectos autosostenibles con impacto medible.",
      },
    ],
  },
  {
    id: "justicia-ciber",
    num: "03",
    acronym: "Justicia, Ciberseguridad y Derechos Digitales",
    subtitle: "Infraestructuras críticas, biometría y comercio electrónico",
    topics: [
      {
        code: "3.1",
        title: "Expedición de la Ley Federal de Ciberseguridad e infraestructuras críticas",
        summary:
          "Reporte de brechas, continuidad operativa, auditoría tecnológica e informática forense en entes públicos y bancos.",
      },
      {
        code: "3.2",
        title: "Protección de datos personales, biometría y decisiones automatizadas",
        summary:
          "Salvaguardas legales ante datos biométricos y perfiles predictivos en finanzas, comercio electrónico y capital humano.",
      },
      {
        code: "3.3",
        title: "Contratos inteligentes, comercio electrónico y prevención del fraude digital",
        summary:
          "Armonización mercantil y penal ante suplantación de identidad, delitos informáticos y controversias en línea.",
      },
    ],
  },
  {
    id: "anticorrupcion",
    num: "04",
    acronym: "Anticorrupción, Transparencia y Participación Ciudadana",
    subtitle: "Licitaciones abiertas, compliance y contabilidad gubernamental",
    topics: [
      {
        code: "4.1",
        title: "Fortalecimiento del Sistema Nacional Anticorrupción y trazabilidad licitatoria",
        summary:
          "Auditoría forense gubernamental, contratación abierta en tiempo real y controles automatizados contra sobreprecios.",
      },
      {
        code: "4.2",
        title: "Gobierno corporativo, compliance y responsabilidad penal empresarial",
        summary:
          "Control interno, protección a denunciantes, transparencia financiera y rendición de cuentas en sociedades mercantiles.",
      },
      {
        code: "4.3",
        title: "Contabilidad gubernamental armonizada y evaluación presupuestaria por resultados",
        summary:
          "Fiscalización superior vinculando el gasto público ejercido con indicadores reales de impacto social y económico.",
      },
    ],
  },
];

const FCA_LENSES = [
  {
    num: "01",
    career: "Contaduría",
    focus: "Rigor fiscal, financiero y auditable",
    detail:
      "Convergencia NIF/NIIF (IFRS), acciones BEPS y precios de transferencia, PLD y Ley Fintech, auditoría forense y gubernamental, triple cuenta de resultados, finanzas sostenibles y control interno.",
  },
  {
    num: "02",
    career: "Administración",
    focus: "Viabilidad operativa, gobernanza y riesgo",
    detail:
      "Planeación estratégica, cadenas de suministro sustentables y economía circular, gestión de MiPyMEs, administración pública y licitaciones, derecho laboral, gestión del riesgo y liderazgo ético.",
  },
  {
    num: "03",
    career: "Informática",
    focus: "Arquitectura tecnológica y ciberseguridad",
    detail:
      "Gobernanza y auditoría de Inteligencia Artificial, ciberseguridad (ISO 27000 y COBIT), informática forense, cómputo en la nube, sistemas ERP, derecho informático y seguridad transaccional.",
  },
  {
    num: "04",
    career: "Negocios Internacionales",
    focus: "Comercio exterior y diplomacia empresarial",
    detail:
      "Tratados comerciales de nueva generación, Facilitación del Comercio y OMC, Inversión Extranjera Directa, política económica regional, negociación multicultural y seguimiento de multinacionales (OUNI).",
  },
];

const EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export function CommitteePortfolioShowcase() {
  const [activeTab, setActiveTab] = useState<PortfolioTab>("onu");
  const [selectedOnuId, setSelectedOnuId] = useState<string>(ONU_PORTFOLIO[0].id);
  const [selectedSenadoId, setSelectedSenadoId] = useState<string>(SENADO_PORTFOLIO[0].id);

  const items = activeTab === "onu" ? ONU_PORTFOLIO : SENADO_PORTFOLIO;
  const selectedId = activeTab === "onu" ? selectedOnuId : selectedSenadoId;
  const setSelectedId = activeTab === "onu" ? setSelectedOnuId : setSelectedSenadoId;
  const activeCommittee = items.find((c) => c.id === selectedId) ?? items[0];

  return (
    <div className="space-y-8">
      {/* Selector de vista con indicador deslizante estilo Apple */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Cartera prioritaria y enfoque disciplinario"
          className="glass-navy inline-flex flex-wrap items-center gap-1 rounded-full p-1.5"
        >
          {(
            [
              ["onu", "Protocolo ONU (4 comités)"],
              ["senado", "Parlamento Nacional · Senado (4 comisiones)"],
              ["fca", "Convergencia 4 carreras FCA"],
            ] as [PortfolioTab, string][]
          ).map(([key, label]) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(key)}
                className={`relative cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-colors sm:px-5 ${
                  active ? "font-semibold text-marino" : "text-crema/85 hover:text-crema"
                }`}
              >
                {active ? (
                  <SlidingPill
                    layoutId="portfolio-tab-pill"
                    className="absolute inset-0 rounded-full bg-dorado shadow-[0_6px_16px_rgba(197,160,89,0.28)]"
                  />
                ) : null}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs font-light text-marino/70">
          Además de agenda plural global (salud pública, educación, migración o seguridad hídrica).
        </p>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "fca" ? (
          <motion.div
            key="fca"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="space-y-4"
          >
            {FCA_LENSES.map((lens, idx) => (
              <article
                key={lens.career}
                className={`glass-cream flex flex-col gap-4 rounded-[20px] p-6 sm:flex-row sm:items-center sm:gap-8 sm:px-8 ${
                  idx === 1
                    ? "lg:ml-6 lg:mr-8"
                    : idx === 2
                      ? "lg:ml-12 lg:mr-4"
                      : idx === 3
                        ? "lg:ml-16"
                        : "lg:mr-14"
                }`}
              >
                <div className="shrink-0 sm:w-52">
                  <span className="tabular-nums text-xs font-semibold uppercase tracking-[0.14em] text-marino/55">
                    Lente {lens.num}
                  </span>
                  <h3 className="mt-1 text-2xl font-extralight text-marino">{lens.career}</h3>
                  <p className="mt-0.5 text-xs font-medium text-marino/70">{lens.focus}</p>
                </div>
                <div className="hidden h-14 w-px bg-dorado/65 sm:block" aria-hidden="true" />
                <p className="text-sm font-light leading-relaxed text-marino/85">{lens.detail}</p>
              </article>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch"
          >
            {/* Selector izquierdo (5 cols) */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              {items.map((com) => {
                const isSelected = com.id === activeCommittee.id;
                return (
                  <button
                    key={com.id}
                    type="button"
                    onClick={() => setSelectedId(com.id)}
                    className={`cursor-pointer rounded-[18px] p-5 text-left transition-all ${
                      isSelected
                        ? "bg-navy-architectural text-crema shadow-[0_14px_34px_rgba(17,34,66,0.2)]"
                        : "glass-cream text-marino hover:bg-white/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`tabular-nums text-2xl font-thin leading-none ${
                          isSelected ? "text-dorado" : "text-marino/50"
                        }`}
                      >
                        {com.num}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
                          isSelected ? "text-dorado" : "text-marino/55"
                        }`}
                      >
                        3 tópicos
                      </span>
                    </div>
                    <p
                      className={`mt-2.5 text-base font-medium leading-snug ${
                        isSelected ? "text-crema" : "text-marino"
                      }`}
                    >
                      {com.acronym}
                    </p>
                    <p
                      className={`mt-1 text-xs font-light leading-relaxed ${
                        isSelected ? "text-crema/75" : "text-marino/70"
                      }`}
                    >
                      {com.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Detalle derecho (7 cols — marino con esquina escalonada) */}
            <div className="stepped-corner bg-navy-architectural flex flex-col justify-between rounded-[24px] p-7 text-crema shadow-[0_24px_58px_rgba(17,34,66,0.24)] sm:p-9 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 pr-6">
                  <span className="rounded-[8px] bg-dorado px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-marino">
                    {activeTab === "onu" ? "Protocolo ONU" : "Cámara de Senadores"}
                  </span>
                  <span className="text-xs font-medium uppercase tracking-[0.14em] text-dorado">
                    Cartera prioritaria · FCA UNAM
                  </span>
                </div>

                <h3 className="mt-4 text-2xl font-extralight leading-snug text-crema sm:text-3xl">
                  {activeCommittee.acronym}
                </h3>
                <p className="mt-1.5 text-sm font-light text-crema/70">
                  {activeCommittee.subtitle}
                </p>

                <div className="mt-7 space-y-4">
                  {activeCommittee.topics.map((topic) => (
                    <div
                      key={topic.code}
                      className="glass-on-navy rounded-[16px] p-5 transition-colors hover:bg-crema/10"
                    >
                      <div className="flex items-start gap-3.5">
                        <span className="tabular-nums shrink-0 rounded-[8px] border border-dorado/40 bg-dorado/15 px-2 py-0.5 text-[11px] font-semibold text-dorado">
                          Tópico {topic.code}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-[15px] font-normal leading-snug text-crema">
                            {topic.title}
                          </h4>
                          <p className="mt-1.5 text-xs font-light leading-relaxed text-crema/75">
                            {topic.summary}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-6 border-t border-crema/12 pt-4 text-xs font-light text-crema/65">
                Cada tópico exige cruzar criterios de Contaduría, Administración, Informática y
                Negocios Internacionales: ninguna propuesta sobrevive sin viabilidad jurídica,
                financiera, operativa y tecnológica.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
