"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  DOC_CATEGORY_LABELS,
  STAFF_ROLE_LABELS,
  getBroadcastChannelName,
  type CommitteeDTO,
  type CommitteeLivePayload,
  type MunDocumentDTO,
} from "@/lib/mun/demo";
import type { DelegationRecord } from "@/lib/protocols/shared/types";
import { Button, Input, Select } from "@/components/ui/Primitives";
import { uploadMunDocumentAction } from "@/app/(app)/mun/actions";

interface DelegateViewProps {
  configured: boolean;
  committee: CommitteeDTO;
  isOperator: boolean;
  myDelegation: DelegationRecord | null;
  initialLivePayload: CommitteeLivePayload | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DelegateView({
  configured,
  committee,
  isOperator,
  myDelegation,
  initialLivePayload,
}: DelegateViewProps) {
  const [documents, setDocuments] = useState<MunDocumentDTO[]>(committee.documents);
  const [liveState, setLiveState] = useState<CommitteeLivePayload | null>(initialLivePayload);
  const [viewerDoc, setViewerDoc] = useState<{
    title: string;
    url: string | null;
    note?: string;
  } | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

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

  const handleUploadPdf = (formData: FormData) => {
    const file = formData.get("file");
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "position_paper") as MunDocumentDTO["category"];

    if (!(file instanceof File) || file.size === 0) {
      setUploadNotice({ type: "error", text: "Selecciona un archivo PDF." });
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setUploadNotice({
        type: "error",
        text: "Solo se admiten documentos en formato PDF en el Módulo MUN.",
      });
      return;
    }

    if (!configured) {
      const objectUrl = URL.createObjectURL(file);
      const localDoc: MunDocumentDTO = {
        id: `local-pdf-${Date.now()}`,
        committee_id: committee.id,
        category,
        title: title || file.name,
        file_name: file.name,
        size_bytes: file.size,
        delegation_id: myDelegation?.id ?? null,
        created_at: new Date().toISOString(),
        demo_url: objectUrl,
      };
      setDocuments((prev) => [localDoc, ...prev]);
      setUploadNotice({
        type: "ok",
        text: `PDF "${localDoc.title}" cargado en vista local. Ya puedes abrirlo en el visor integrado.`,
      });
      return;
    }

    startTransition(async () => {
      const res = await uploadMunDocumentAction(formData);
      setUploadNotice({
        type: res.ok ? "ok" : "error",
        text: res.ok ? res.message ?? "PDF cargado." : res.error ?? "No se pudo subir el PDF.",
      });
    });
  };

  const standingLabel = (d: DelegationRecord) => {
    if (d.standing === "expelled") return "Expulsado del comité";
    if (d.standing === "out_of_session") return "Fuera de sesión";
    if (d.standing === "observer_temp") return "Observador temporal (sanción)";
    if (d.awardIneligible) return "Activo · Sin derecho a reconocimiento";
    return "Activo · Sin sanciones";
  };

  return (
    <div className="space-y-8">
      {/* Encabezado marino con cápsula translúcida de delegación (fiel a Figma) */}
      <section className="overflow-hidden rounded-[26px] bg-marino p-6 text-crema shadow-[0_22px_50px_rgba(17,34,66,0.2)] sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/mun"
                className="text-xs font-medium text-crema/65 hover:text-crema"
              >
                ← Comités
              </Link>
              <span className="text-crema/30">/</span>
              <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                {committee.engine === "un" ? "Protocolo ONU" : "Protocolo Plenario"}
                {committee.config.veto_enabled ? " · Derecho a Veto" : ""}
              </span>
            </div>

            <h1 className="text-2xl font-light uppercase tracking-[0.05em] text-crema sm:text-4xl">
              {committee.name}
            </h1>
            <p className="max-w-2xl text-sm font-light leading-relaxed text-crema/80">
              {committee.topics[0]?.title ?? committee.description}
            </p>
          </div>

          {/* Tarjeta translúcida de representación asignada */}
          <div className="glass-on-navy rounded-[20px] p-5 lg:col-span-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dorado">
              Tu representación en este comité
            </p>
            {myDelegation ? (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xl font-medium text-crema">{myDelegation.name}</p>
                  <span className="rounded-full border border-crema/20 bg-crema/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-crema">
                    {myDelegation.delegationType === "veto"
                      ? "Miembro con Veto"
                      : myDelegation.delegationType === "observer"
                        ? "Observador"
                        : "Delegación Miembro"}
                  </span>
                </div>
                <p
                  className={`text-xs ${
                    myDelegation.awardIneligible || myDelegation.standing !== "active"
                      ? "text-ladrillo-suave"
                      : "text-crema/75"
                  }`}
                >
                  Estatus disciplinario: {standingLabel(myDelegation)}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm font-light text-crema/80">
                {isOperator
                  ? "Participas como integrante de Mesa Directiva en este comité."
                  : "Delegación pendiente de asignación por la Mesa Directiva."}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href={`/mun/${committee.slug}/proyeccion`}
                className="rounded-[10px] border border-crema/25 px-3.5 py-2 text-xs font-medium text-crema hover:bg-crema/10"
              >
                Ver proyección ↗
              </Link>
              {isOperator ? (
                <Link
                  href={`/mun/${committee.slug}/mesa`}
                  className="rounded-[10px] bg-dorado px-3.5 py-2 text-xs font-semibold text-marino hover:bg-[#d1ae68]"
                >
                  Ir a Consola de Mesa
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Grid asimétrico 8 / 4 */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna principal: Documentación PDF + Carga de documentos + Tópicos */}
        <div className="space-y-8 lg:col-span-8">
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                  Repositorio oficial · Supabase Storage (PDF)
                </p>
                <h2 className="mt-1 text-xl font-light uppercase tracking-[0.04em] text-marino">
                  Handbooks, guías y resoluciones
                </h2>
              </div>
              <span className="text-xs text-marino/60">{documents.length} archivos PDF</span>
            </div>

            <div className="divide-y divide-marino/10 overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
              {documents.length === 0 ? (
                <p className="p-6 text-sm text-marino/65">
                  Aún no hay archivos PDF publicados para este comité.
                </p>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                          {DOC_CATEGORY_LABELS[doc.category]}
                        </span>
                        <span className="text-[11px] text-marino/55">
                          {doc.file_name} · {formatBytes(doc.size_bytes)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-marino">{doc.title}</p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingDocId === doc.id}
                      onClick={() => openPdfViewer(doc)}
                    >
                      {loadingDocId === doc.id ? "Firmando..." : "Ver PDF"}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Subida directa de Hoja de Postura o Proyecto de Resolución (PDF) */}
          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                Entrega directa en PDF · Máximo 20 MB
              </p>
              <h2 className="mt-1 text-lg font-medium text-marino">
                Subir hoja de postura o proyecto de resolución
              </h2>
            </div>

            {uploadNotice ? (
              <div
                className={`rounded-[12px] border px-4 py-2.5 text-xs ${
                  uploadNotice.type === "error"
                    ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
                    : "border-marino/20 bg-crema text-marino"
                }`}
              >
                {uploadNotice.text}
              </div>
            ) : null}

            <form
              action={handleUploadPdf}
              className="grid grid-cols-1 gap-3 sm:grid-cols-12"
            >
              <input type="hidden" name="committeeId" value={committee.id} />
              <input type="hidden" name="committeeSlug" value={committee.slug} />
              <input type="hidden" name="delegationId" value={myDelegation?.id ?? ""} />

              <Input
                name="title"
                placeholder="Ej. Hoja de Postura — Estados Unidos Mexicanos"
                required
                className="sm:col-span-6"
              />
              <Select name="category" defaultValue="position_paper" className="sm:col-span-6">
                <option value="position_paper">Hoja de Postura</option>
                <option value="working_paper">Hoja de Trabajo</option>
                <option value="draft_resolution">Anteproyecto / Proyecto de Resolución</option>
                {isOperator ? (
                  <>
                    <option value="committee_guide">Guía del Comité (Mesa)</option>
                    <option value="protocol">Protocolo Oficial (Mesa)</option>
                    <option value="resolution">Resolución Oficial Aprobada (Mesa)</option>
                  </>
                ) : null}
              </Select>

              <div className="sm:col-span-8">
                <input
                  name="file"
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  className="block w-full rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-xs text-marino file:mr-3 file:rounded-[8px] file:border-0 file:bg-marino file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-crema"
                />
              </div>
              <div className="sm:col-span-4">
                <Button type="submit" disabled={isPending} className="w-full h-full">
                  Cargar archivo PDF
                </Button>
              </div>
            </form>
          </section>

          {/* Agenda y tópicos del comité */}
          <section className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Agenda del comité
            </p>
            <div className="space-y-3">
              {committee.topics.map((topic) => (
                <div
                  key={topic.id}
                  className="rounded-[18px] border border-marino/12 bg-crema-elevada p-5"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-marino/60">
                    Tópico {topic.position}
                  </p>
                  <h3 className="mt-1 text-base font-medium text-marino">{topic.title}</h3>
                  {topic.background_summary ? (
                    <p className="mt-1.5 text-sm font-normal leading-relaxed text-marino/75">
                      {topic.background_summary}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Columna lateral: Estado en vivo + Mesa Directiva del Comité */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-[22px] bg-marino p-6 text-crema space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                Sesión en curso
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-crema/75">
                <span
                  className={`h-2 w-2 rounded-full ${liveState ? "bg-dorado" : "bg-crema/35"}`}
                />
                {liveState ? "Sincronizada" : "En espera"}
              </span>
            </div>

            {liveState ? (
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.1em] text-crema/65">
                  {liveState.phaseLabel}
                </p>
                <div className="rounded-[14px] border border-crema/12 bg-marino-elevado p-4">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-crema/60">
                    En uso de la palabra
                  </p>
                  <p className="mt-1 text-base font-medium text-crema">
                    {liveState.currentSpeakerName ?? "Sin orador asignado"}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-[12px] border border-crema/10 p-3">
                    <span className="block text-crema/60">Presentes</span>
                    <span className="tabular-nums text-lg font-medium text-crema">
                      {liveState.quorum.presentTotal}
                    </span>
                  </div>
                  <div className="rounded-[12px] border border-crema/10 p-3">
                    <span className="block text-crema/60">Calificada 2/3</span>
                    <span className="tabular-nums text-lg font-medium text-dorado">
                      {liveState.quorum.qualifiedTwoThirds}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm font-light leading-relaxed text-crema/75">
                Cuando la Mesa Directiva inicie sesión en la Consola de Comité, aquí verás el
                estado del quórum, orador en turno y votaciones abiertas en tiempo real.
              </p>
            )}

            <Link
              href={`/mun/${committee.slug}/proyeccion`}
              className="block w-full rounded-[12px] bg-dorado py-2.5 text-center text-xs font-semibold text-marino hover:bg-[#d1ae68]"
            >
              Abrir tablero de proyección
            </Link>
          </div>

          <div className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Mesa Directiva del Comité
            </p>
            <div className="space-y-3">
              {committee.staff.length === 0 ? (
                <p className="text-xs text-marino/60">Mesa por asignar.</p>
              ) : (
                committee.staff.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between border-b border-marino/10 pb-2.5 last:border-0 last:pb-0"
                  >
                    <span className="text-sm font-medium text-marino">{member.full_name}</span>
                    <span className="text-[11px] uppercase tracking-[0.08em] text-marino/65">
                      {STAFF_ROLE_LABELS[member.staff_role]}
                    </span>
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
                <p className="mt-3 text-xs text-dorado">
                  Tip local: sube cualquier PDF en el formulario de esta misma vista para probar el
                  visor integrado de inmediato.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
