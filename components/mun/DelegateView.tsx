"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  STAFF_ROLE_LABELS,
  getBroadcastChannelName,
  getDocCategoryLabel,
  getEngineLabel,
  type CommitteeDTO,
  type CommitteeLivePayload,
  type MunDocumentDTO,
} from "@/lib/mun/demo";
import type { DelegationRecord } from "@/lib/protocols/shared/types";
import { Button } from "@/components/ui/Primitives";
import { Reveal } from "@/components/motion/MotionPrimitives";

interface DelegateViewProps {
  configured: boolean;
  committee: CommitteeDTO;
  isOperator: boolean;
  isClubAdmin?: boolean;
  myDelegation: DelegationRecord | null;
  initialLivePayload: CommitteeLivePayload | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DelegateView({
  committee,
  isOperator,
  myDelegation,
  initialLivePayload,
}: DelegateViewProps) {
  const [liveState, setLiveState] = useState<CommitteeLivePayload | null>(initialLivePayload);
  const [viewerDoc, setViewerDoc] = useState<{
    title: string;
    url: string | null;
    note?: string;
  } | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  const isParl = committee.engine === "plenary";

  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(getBroadcastChannelName(committee.slug));
    channel.onmessage = (event) => {
      if (event.data && event.data.committeeSlug === committee.slug) {
        setLiveState(event.data as CommitteeLivePayload);
      }
    };
    return () => channel.close();
  }, [committee.slug]);

  const openPdfViewer = async (doc: MunDocumentDTO) => {
    if (doc.demo_url) {
      setViewerDoc({ title: doc.title, url: doc.demo_url });
      return;
    }

    setLoadingDocId(doc.id);
    try {
      const res = await fetch(`/api/mun/documents/${doc.id}`);
      const data = await res.json();
      if (data.url) {
        setViewerDoc({ title: doc.title, url: data.url });
      } else {
        setViewerDoc({
          title: doc.title,
          url: null,
          note:
            data.error ??
            "No fue posible abrir la vista previa del documento PDF en este momento.",
        });
      }
    } catch {
      setViewerDoc({
        title: doc.title,
        url: null,
        note: "Error de conexión al solicitar la URL firmada del documento.",
      });
    } finally {
      setLoadingDocId(null);
    }
  };

  const standingLabel = (d: DelegationRecord) => {
    if (d.standing === "expelled")
      return isParl ? "Separado del foro" : "Expulsado del comité";
    if (d.standing === "out_of_session") return "Fuera de sesión";
    if (d.standing === "observer_temp") return "Observador temporal (sanción)";
    if (d.awardIneligible) return "Sin derecho a reconocimiento";
    return "Sin amonestaciones";
  };

  const visibleDocs = committee.documents.filter(
    (d) => isOperator || d.visibility !== "staff_only"
  );

  return (
    <div className="space-y-8">
      {/* Encabezado marino con firma escalonada y tarjeta translúcida de representación (Figma 8:33) */}
      <Reveal>
        <section className="stepped-corner bg-navy-architectural overflow-hidden rounded-[24px] p-7 text-crema shadow-[0_24px_56px_rgba(17,34,66,0.22)] sm:p-9">
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/mun" className="text-xs font-light text-crema/65 hover:text-crema">
                  ← Comités
                </Link>
                <span className="rounded-[8px] bg-dorado px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-marino">
                  {getEngineLabel(committee.engine)}
                </span>
                <span className="text-xs font-medium uppercase tracking-[0.12em] text-dorado">
                  {committee.acronym}
                  {committee.config.veto_enabled ? " · Derecho a Veto" : ""}
                </span>
              </div>

              <h1 className="text-3xl font-extralight tracking-[-0.01em] text-crema sm:text-[42px] sm:leading-[1.1]">
                {committee.name}
              </h1>
              <p className="max-w-2xl text-base font-light leading-relaxed text-crema/75">
                {committee.topics[0]?.title ?? committee.description}
              </p>
            </div>

            <div className="glass-on-navy rounded-[18px] p-6 lg:col-span-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.13em] text-dorado">
                Tu representación
              </p>
              {myDelegation ? (
                <div className="mt-2 space-y-1.5">
                  <p className="text-2xl font-normal text-crema">{myDelegation.name}</p>
                  <p className="text-xs">
                    <span className="font-medium text-dorado">
                      {myDelegation.delegationType === "veto"
                        ? "Con derecho a veto"
                        : myDelegation.delegationType === "observer"
                          ? "Observador"
                          : isParl
                            ? "Senador miembro"
                            : "Delegación miembro"}
                    </span>
                    <span
                      className={`ml-2 font-light ${
                        myDelegation.awardIneligible || myDelegation.standing !== "active"
                          ? "text-ladrillo-suave"
                          : "text-crema/75"
                      }`}
                    >
                      · {standingLabel(myDelegation)}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm font-light text-crema/80">
                  {isOperator
                    ? "Integrante de Mesa Directiva en este órgano."
                    : isParl
                      ? "Escaño / bancada pendiente de asignación por Mesa."
                      : "Delegación pendiente de asignación por la Mesa Directiva."}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/mun/${committee.slug}/documentos`}
                  className="rounded-[10px] border border-crema/20 bg-crema/8 px-3.5 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/16"
                >
                  Documentos ({visibleDocs.length})
                </Link>
                <Link
                  href={`/mun/${committee.slug}/proyeccion`}
                  className="rounded-[10px] border border-crema/20 px-3.5 py-2 text-xs font-medium text-crema transition-colors hover:bg-crema/12"
                >
                  Proyección ↗
                </Link>
                {isOperator ? (
                  <Link
                    href={`/mun/${committee.slug}/mesa`}
                    className="rounded-[10px] bg-dorado px-3.5 py-2 text-xs font-semibold text-marino transition-colors hover:bg-[#d1ae68]"
                  >
                    Consola Mesa
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Grid asimétrico 8 / 4 (Figma 8:47) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Agenda y tópicos (hasta 3) */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-normal text-marino">
                {isParl ? "Iniciativas y orden del día" : "Agenda del comité"}
              </h2>
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-marino/60">
                {committee.topics.length} / 3 {isParl ? "temas" : "tópicos"}
              </span>
            </div>

            {committee.topics.length === 0 ? (
              <p className="glass-cream rounded-[16px] p-5 text-sm text-marino/65">
                La Mesa aún no ha publicado los temas de este órgano.
              </p>
            ) : (
              <div className="space-y-3">
                {committee.topics.map((topic, idx) => (
                  <div
                    key={topic.id}
                    className="glass-cream flex items-start gap-4 rounded-[16px] p-5"
                  >
                    <span className="tabular-nums text-2xl font-thin leading-none text-marino/70">
                      {["A", "B", "C"][idx] ?? topic.position}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-medium text-marino">{topic.title}</h3>
                        {topic.historical_cutoff ? (
                          <span className="rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-dorado">
                            Corte histórico: {topic.historical_cutoff}
                          </span>
                        ) : null}
                      </div>
                      {topic.description ? (
                        <p className="mt-1.5 text-sm font-light leading-relaxed text-marino/80">
                          {topic.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Materiales del comité en PDF — estilo editorial de filas Figma 8:49 */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-normal text-marino">
                Materiales del comité (PDF)
              </h2>
              <Link
                href={`/mun/${committee.slug}/documentos`}
                className="rounded-[12px] bg-marino px-4 py-2 text-xs font-medium text-crema transition-colors hover:bg-marino-elevado"
              >
                {isOperator
                  ? "Compartir / gestionar PDFs →"
                  : isParl
                    ? "Subir iniciativa / carpeta PDF →"
                    : "Subir hoja de postura (PDF) →"}
              </Link>
            </div>

            {visibleDocs.length === 0 ? (
              <p className="glass-cream rounded-[16px] p-6 text-sm text-marino/65">
                Aún no hay archivos PDF publicados para este órgano.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleDocs.slice(0, 6).map((doc, idx) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-marino/12 bg-crema-elevada/90 px-5 py-4 transition-colors hover:border-marino/25"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-semibold uppercase tracking-[0.1em] text-marino">
                          {getDocCategoryLabel(doc.category, committee.engine)}
                        </span>
                        <span className="text-marino/55">
                          · PDF · {formatBytes(doc.size_bytes)} · {doc.file_name}
                        </span>
                        {doc.visibility === "staff_only" ? (
                          <span className="rounded-full border border-ladrillo/40 px-2 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                            Oculto
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[15px] font-normal text-marino">{doc.title}</p>
                    </div>

                    <Button
                      type="button"
                      variant={idx === 0 ? "primary" : "outline"}
                      size="sm"
                      disabled={loadingDocId === doc.id}
                      onClick={() => openPdfViewer(doc)}
                    >
                      {loadingDocId === doc.id ? "Firmando..." : "Abrir visor"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Columna derecha: Estado sesión en vivo + Mesa Directiva (Figma 8:90) */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="stepped-corner-sm bg-navy-architectural rounded-[20px] p-6 text-crema shadow-[0_18px_44px_rgba(17,34,66,0.2)] space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                className={liveState ? "live-dot" : "inline-block h-2 w-2 rounded-full bg-crema/35"}
                aria-hidden="true"
              />
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-dorado">
                {liveState
                  ? `Sesión ${liveState.sessionNumber} en curso`
                  : "Sesión en espera"}
              </p>
            </div>

            {liveState ? (
              <div className="space-y-3">
                <p className="text-2xl font-extralight leading-snug text-crema">
                  {liveState.phaseLabel}
                </p>
                <p className="text-xs font-light text-crema/75">
                  {isParl ? "En tribuna: " : "Orador actual: "}
                  <strong className="font-normal text-crema">
                    {liveState.currentSpeakerName ?? "Sin orador"}
                  </strong>
                  {" · "}
                  <span className="tabular-nums">
                    {liveState.quorum.presentTotal} presentes
                  </span>
                </p>
                <div className="flex items-center justify-between border-t border-crema/12 pt-3 text-xs text-crema/75">
                  <span>
                    {isParl ? "Calificada (3/4)" : "Calificada (2/3)"}
                  </span>
                  <span className="tabular-nums font-medium text-dorado">
                    {liveState.quorum.qualifiedTwoThirds} votos
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm font-light leading-relaxed text-crema/75">
                Cuando la Mesa inicie sesión en la Consola, verás aquí el estado del quórum,
                orador en turno y votaciones en tiempo real.
              </p>
            )}

            <Link
              href={`/mun/${committee.slug}/proyeccion`}
              className="glass-on-navy block w-full rounded-[12px] py-3 text-center text-xs font-medium text-crema transition-colors hover:bg-crema/15"
            >
              Ver tablero en vivo
            </Link>
          </div>

          <div className="glass-cream rounded-[20px] p-6 space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-marino/65">
              Mesa Directiva del Comité
            </p>
            <div className="space-y-3.5">
              {committee.staff.length === 0 ? (
                <p className="text-xs text-marino/60">Mesa por asignar.</p>
              ) : (
                committee.staff.map((member) => (
                  <div key={member.id} className="space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-marino/60">
                      {STAFF_ROLE_LABELS[member.staff_role]}
                    </p>
                    <p className="text-sm font-normal text-marino">{member.full_name}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Modal visor PDF integrado */}
      {viewerDoc ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marino/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Visor PDF: ${viewerDoc.title}`}
        >
          <div className="flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-[22px] border border-crema/20 bg-marino text-crema shadow-2xl">
            <div className="flex items-center justify-between border-b border-crema/15 px-5 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Visor oficial de documentos PDF
                </p>
                <p className="text-sm font-medium text-crema">{viewerDoc.title}</p>
              </div>
              <div className="flex items-center gap-2">
                {viewerDoc.url ? (
                  <a
                    href={viewerDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[10px] border border-crema/25 px-3 py-1.5 text-xs text-crema hover:bg-crema/10"
                  >
                    Abrir en pestaña ↗
                  </a>
                ) : null}
                <Button type="button" size="sm" onClick={() => setViewerDoc(null)}>
                  Cerrar
                </Button>
              </div>
            </div>

            {viewerDoc.url ? (
              <iframe
                src={viewerDoc.url}
                title={viewerDoc.title}
                className="h-full w-full flex-1 bg-crema"
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <p className="max-w-lg text-sm font-light leading-relaxed text-crema/85">
                  {viewerDoc.note}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
