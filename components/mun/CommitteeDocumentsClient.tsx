"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  getDocCategoryLabel,
  type CommitteeDTO,
  type MunDocCategory,
  type MunDocumentDTO,
} from "@/lib/mun/demo";
import type { DelegationRecord } from "@/lib/protocols/shared/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteMunDocumentAction,
  registerMunDocumentAction,
  toggleMunDocumentVisibilityAction,
} from "@/app/(app)/mun/actions";
import { Button, Input, Select } from "@/components/ui/Primitives";

interface CommitteeDocumentsClientProps {
  configured: boolean;
  committee: CommitteeDTO;
  isOperator: boolean;
  isClubAdmin: boolean;
  myDelegation: DelegationRecord | null;
}

const MAX_PDF_BYTES = 20 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CommitteeDocumentsClient({
  configured,
  committee,
  isOperator,
  isClubAdmin,
  myDelegation,
}: CommitteeDocumentsClientProps) {
  const [documents, setDocuments] = useState<MunDocumentDTO[]>(committee.documents);
  const [viewerDoc, setViewerDoc] = useState<{
    title: string;
    url: string | null;
    note?: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  // Separar documentos compartidos por Mesa/Generales vs. Entregas de delegaciones
  const { sharedByMesa, delegateDeliveries } = useMemo(() => {
    const shared: MunDocumentDTO[] = [];
    const deliveries: MunDocumentDTO[] = [];
    for (const d of documents) {
      if (d.owner_delegation_id || d.category === "position_paper") {
        deliveries.push(d);
      } else {
        shared.push(d);
      }
    }
    return { sharedByMesa: shared, delegateDeliveries: deliveries };
  }, [documents]);

  const delegationNameMap = useMemo(
    () => new Map(committee.delegations.map((d) => [d.id, d.name])),
    [committee.delegations]
  );

  const openPdfViewer = async (doc: MunDocumentDTO) => {
    if (doc.demo_url) {
      setViewerDoc({ title: doc.title, url: doc.demo_url });
      return;
    }
    setBusyId(doc.id);
    try {
      const res = await fetch(`/api/mun/documents/${doc.id}`);
      const data = await res.json();
      if (data.url) {
        setViewerDoc({ title: doc.title, url: data.url });
      } else {
        setViewerDoc({
          title: doc.title,
          url: null,
          note: data.error ?? "No se pudo generar el enlace temporal de lectura.",
        });
      }
    } catch {
      setViewerDoc({
        title: doc.title,
        url: null,
        note: "Error de red al abrir el documento.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadPdf = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const file = formData.get("file");
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "committee_guide") as MunDocCategory;

    if (title.length < 2) {
      setNotice({ type: "error", text: "Escribe un título claro para el PDF." });
      return;
    }
    if (!(file instanceof File) || file.size === 0) {
      setNotice({ type: "error", text: "Selecciona un archivo PDF." });
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setNotice({ type: "error", text: "En Modo MUN solo se admiten archivos PDF." });
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setNotice({ type: "error", text: "El PDF supera el límite de 20 MB." });
      return;
    }

    const isGeneralHandbook = category === "handbook" && isClubAdmin;
    if (!isOperator && !myDelegation) {
      setNotice({
        type: "error",
        text: "Aún no tienes delegación asignada para cargar entregas.",
      });
      return;
    }

    if (!configured) {
      const objectUrl = URL.createObjectURL(file);
      const localDoc: MunDocumentDTO = {
        id: `local-pdf-${Date.now()}`,
        committee_id: isGeneralHandbook ? null : committee.id,
        scope: isGeneralHandbook ? "general" : "committee",
        category,
        title,
        file_name: file.name,
        size_bytes: file.size,
        visibility: isOperator ? "participants" : "owner_and_staff",
        owner_delegation_id: !isOperator ? myDelegation?.id ?? null : null,
        created_at: new Date().toISOString(),
        demo_url: objectUrl,
      };
      setDocuments((prev) => [localDoc, ...prev]);
      formRef.current?.reset();
      setNotice({ type: "ok", text: `PDF "${title}" cargado en vista local.` });
      return;
    }

    setUploading(true);
    setNotice(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setNotice({ type: "error", text: "Cliente Supabase no disponible." });
        return;
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const stamp = Date.now();
      let storagePath = `committees/${committee.id}/${stamp}_${safeName}`;
      if (isGeneralHandbook) {
        storagePath = `general/${stamp}_${safeName}`;
      } else if (!isOperator && myDelegation) {
        storagePath = `committees/${committee.id}/delegations/${myDelegation.id}/${stamp}_${safeName}`;
      }

      const { error: uploadErr } = await supabase.storage
        .from("mun-documents")
        .upload(storagePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadErr) {
        setNotice({ type: "error", text: `Error al subir PDF: ${uploadErr.message}` });
        return;
      }

      const reg = await registerMunDocumentAction({
        committeeId: isGeneralHandbook ? null : committee.id,
        committeeSlug: committee.slug,
        scope: isGeneralHandbook ? "general" : "committee",
        category,
        title,
        storagePath,
        sizeBytes: file.size,
        delegationId: !isOperator ? myDelegation?.id ?? null : null,
        isOperator,
      });

      if (!reg.ok) {
        setNotice({ type: "error", text: reg.error ?? "No se pudo registrar el documento." });
        return;
      }

      setDocuments((prev) => [
        {
          id: reg.documentId ?? `doc-${stamp}`,
          committee_id: isGeneralHandbook ? null : committee.id,
          scope: isGeneralHandbook ? "general" : "committee",
          category,
          title,
          file_name: `${stamp}_${safeName}`,
          size_bytes: file.size,
          visibility: isOperator ? "participants" : "owner_and_staff",
          owner_delegation_id: !isOperator ? myDelegation?.id ?? null : null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      formRef.current?.reset();
      setNotice({ type: "ok", text: reg.message ?? "Documento cargado." });
    } catch {
      setNotice({ type: "error", text: "Error inesperado al subir el archivo." });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleVisibility = async (doc: MunDocumentDTO) => {
    const isHidden = doc.visibility === "staff_only";
    const nextVisibility: "participants" | "staff_only" = isHidden
      ? "participants"
      : "staff_only";

    if (!configured) {
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, visibility: nextVisibility } : d))
      );
      setNotice({
        type: "ok",
        text: isHidden
          ? "Documento visible nuevamente para los delegados."
          : "Documento ocultado a delegados (solo Mesa).",
      });
      return;
    }

    setBusyId(doc.id);
    const res = await toggleMunDocumentVisibilityAction({
      documentId: doc.id,
      committeeSlug: committee.slug,
      nextVisibility,
    });
    setBusyId(null);
    if (res.ok) {
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, visibility: nextVisibility } : d))
      );
      setNotice({ type: "ok", text: res.message ?? "Visibilidad actualizada." });
    } else {
      setNotice({ type: "error", text: res.error ?? "No se pudo cambiar la visibilidad." });
    }
  };

  const handleDelete = async (doc: MunDocumentDTO) => {
    if (!window.confirm(`¿Eliminar definitivamente el documento "${doc.title}"?`)) return;

    if (!configured) {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice({ type: "ok", text: "Documento eliminado en vista local." });
      return;
    }

    setBusyId(doc.id);
    const res = await deleteMunDocumentAction({
      documentId: doc.id,
      committeeSlug: committee.slug,
    });
    setBusyId(null);
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice({ type: "ok", text: res.message ?? "Documento eliminado." });
    } else {
      setNotice({ type: "error", text: res.error ?? "No se pudo eliminar el documento." });
    }
  };

  const canUpload = isOperator || Boolean(myDelegation);

  const renderDocRow = (doc: MunDocumentDTO) => {
    const isHidden = doc.visibility === "staff_only";
    const canManageDoc =
      isClubAdmin || (isOperator && doc.scope !== "general" && doc.committee_id === committee.id);

    return (
      <div
        key={doc.id}
        className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 ${
          isHidden ? "bg-marino/[0.04]" : ""
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
              {getDocCategoryLabel(doc.category, committee.engine)}
            </span>
            {doc.scope === "general" ? (
              <span className="rounded-full border border-marino/20 px-2 py-0.5 text-[10px] uppercase text-marino/70">
                General del Modelo
              </span>
            ) : null}
            {isHidden ? (
              <span className="rounded-full border border-ladrillo/40 bg-ladrillo/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                Oculto a delegados
              </span>
            ) : null}
            {doc.owner_delegation_id ? (
              <span className="rounded-full border border-marino/20 bg-crema px-2.5 py-0.5 text-[10px] font-medium text-marino">
                {delegationNameMap.get(doc.owner_delegation_id) ?? "Delegación"}
              </span>
            ) : null}
            <span className="text-[11px] text-marino/55">
              {doc.file_name} · {formatBytes(doc.size_bytes)}
            </span>
          </div>
          <p className="text-sm font-medium text-marino">{doc.title}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyId === doc.id}
            onClick={() => openPdfViewer(doc)}
          >
            {busyId === doc.id ? "Cargando..." : "Ver PDF"}
          </Button>
          {canManageDoc && !doc.owner_delegation_id ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyId === doc.id}
              onClick={() => handleToggleVisibility(doc)}
            >
              {isHidden ? "Mostrar a delegados" : "Ocultar"}
            </Button>
          ) : null}
          {canManageDoc ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyId === doc.id}
              onClick={() => handleDelete(doc)}
              className="!border-ladrillo/35 !text-ladrillo hover:!bg-ladrillo/10"
            >
              Eliminar
            </Button>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Cabecera independiente del repositorio documental del comité */}
      <header className="stepped-corner-sm bg-navy-architectural rounded-[24px] p-6 text-crema shadow-[0_20px_50px_rgba(17,34,66,0.2)] sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link href="/mun" className="text-crema/65 hover:text-crema">
                ← Comités
              </Link>
              <span className="text-crema/30">/</span>
              <Link href={`/mun/${committee.slug}`} className="text-crema/65 hover:text-crema">
                {committee.acronym}
              </Link>
              <span className="text-crema/30">/</span>
              <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                Biblioteca de Documentos PDF
              </span>
            </div>
            <h1 className="text-2xl font-light uppercase tracking-[0.05em] text-crema sm:text-3xl">
              Documentos · {committee.name}
            </h1>
            <p className="max-w-2xl text-sm font-light text-crema/75">
              Espacio documental independiente de las sesiones de debate. Aquí la Mesa publica
              handbooks, guías y resoluciones para sus delegados, y cada delegación entrega su hoja
              de postura.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href={`/mun/${committee.slug}`}
              className="rounded-[12px] border border-crema/25 px-4 py-2 text-xs font-medium text-crema hover:bg-crema/10"
            >
              Vista del comité
            </Link>
            {isOperator ? (
              <Link
                href={`/mun/${committee.slug}/mesa`}
                className="rounded-[12px] bg-dorado px-4 py-2 text-xs font-semibold text-marino hover:bg-[#d1ae68]"
              >
                Ir a Sesiones (Consola Mesa) →
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {notice ? (
        <div
          className={`rounded-[14px] border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
              : "border-marino/20 bg-crema-elevada text-marino"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna izquierda: Carga de PDFs (4 cols) */}
        <section className="glass-cream h-fit rounded-[22px] p-6 space-y-4 lg:col-span-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              {isOperator
                ? committee.engine === "plenary"
                  ? "Compartir con senadores"
                  : "Compartir con delegados"
                : committee.engine === "plenary"
                  ? "Entrega de senador / bancada"
                  : "Entrega de delegación"}{" "}
              · PDF máx. 20 MB
            </p>
            <h2 className="mt-1 text-lg font-medium text-marino">
              {isOperator
                ? "Publicar documento oficial"
                : committee.engine === "plenary"
                  ? "Subir iniciativa, posicionamiento o carpeta"
                  : "Subir hoja de postura o proyecto"}
            </h2>
          </div>

          <form ref={formRef} onSubmit={handleUploadPdf} className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Título del documento
              </label>
              <Input
                name="title"
                placeholder={
                  isOperator
                    ? committee.engine === "plenary"
                      ? "Ej. Iniciativa Base · Reforma Fiscal"
                      : "Ej. Guía de Estudio · Tópico A"
                    : committee.engine === "plenary"
                      ? "Ej. Carpeta de Investigación / Iniciativa — Senador"
                      : "Ej. Hoja de Postura — Tu delegación"
                }
                required
                disabled={!canUpload || uploading}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Tipo de documento
              </label>
              <Select
                name="category"
                defaultValue={isOperator ? "committee_guide" : "position_paper"}
                disabled={!canUpload || uploading}
              >
                {isOperator ? (
                  committee.engine === "plenary" ? (
                    <>
                      <option value="committee_guide">Iniciativa / Carpeta base</option>
                      <option value="protocol">Protocolo Parlamentario</option>
                      <option value="working_paper">Punto de Acuerdo</option>
                      <option value="draft_resolution">Propuesta / Carpeta de Investigación</option>
                      <option value="resolution">Dictamen Oficial</option>
                      <option value="other">Otro material PDF</option>
                      {isClubAdmin ? (
                        <option value="handbook">Handbook General (todos los comités)</option>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <option value="committee_guide">Guía del Comité</option>
                      <option value="protocol">Protocolo Oficial</option>
                      <option value="working_paper">Hoja de Trabajo</option>
                      <option value="draft_resolution">Anteproyecto / Proyecto de Resolución</option>
                      <option value="resolution">Resolución Oficial Aprobada</option>
                      <option value="other">Otro material PDF</option>
                      {isClubAdmin ? (
                        <option value="handbook">Handbook General (todos los comités)</option>
                      ) : null}
                    </>
                  )
                ) : committee.engine === "plenary" ? (
                  <>
                    <option value="position_paper">Posicionamiento / Iniciativa</option>
                    <option value="draft_resolution">Carpeta de Investigación / Punto de Acuerdo</option>
                  </>
                ) : (
                  <>
                    <option value="position_paper">Hoja de Postura</option>
                    <option value="draft_resolution">Proyecto de Resolución</option>
                  </>
                )}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Archivo PDF
              </label>
              <input
                name="file"
                type="file"
                accept="application/pdf,.pdf"
                required
                disabled={!canUpload || uploading}
                className="block w-full rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-xs text-marino file:mr-3 file:rounded-[8px] file:border-0 file:bg-marino file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-crema"
              />
            </div>

            <Button type="submit" disabled={!canUpload || uploading} className="w-full">
              {uploading ? "Subiendo PDF..." : "Subir documento PDF"}
            </Button>
          </form>
        </section>

        {/* Columna derecha: Documentos oficiales + Entregas (8 cols) */}
        <div className="space-y-8 lg:col-span-8">
          <section className="space-y-3">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                  Compartidos por la Mesa Directiva y Generales
                </p>
                <h2 className="mt-0.5 text-xl font-light uppercase tracking-[0.04em] text-marino">
                  Handbooks, guías y resoluciones ({sharedByMesa.length})
                </h2>
              </div>
            </div>
            <div className="divide-y divide-marino/10 overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
              {sharedByMesa.length === 0 ? (
                <p className="p-6 text-sm text-marino/65">
                  Aún no hay documentos oficiales compartidos en este comité.
                </p>
              ) : (
                sharedByMesa.map(renderDocRow)
              )}
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                {isOperator
                  ? committee.engine === "plenary"
                    ? "Recibidas de senadores y bancadas (incluye Carpetas de Investigación)"
                    : "Recibidas de delegaciones"
                  : "Tus entregas privadas para la Mesa"}
              </p>
              <h2 className="mt-0.5 text-xl font-light uppercase tracking-[0.04em] text-marino">
                {committee.engine === "plenary"
                  ? `Iniciativas, posicionamientos y carpetas (${delegateDeliveries.length})`
                  : `Hojas de postura y proyectos (${delegateDeliveries.length})`}
              </h2>
            </div>
            <div className="divide-y divide-marino/10 overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
              {delegateDeliveries.length === 0 ? (
                <p className="p-6 text-sm text-marino/65">
                  Aún no hay hojas de postura o entregas registradas.
                </p>
              ) : (
                delegateDeliveries.map(renderDocRow)
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Visor PDF integrado */}
      {viewerDoc ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marino/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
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
                <p className="max-w-lg text-sm font-light text-crema/85">{viewerDoc.note}</p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
