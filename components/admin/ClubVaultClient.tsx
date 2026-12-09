"use client";

import React, { useMemo, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteVaultDocumentAction,
  registerVaultDocumentAction,
  toggleVaultArchivedAction,
  type VaultCategory,
  type VaultDocDTO,
} from "@/app/admin/archivo/actions";
import { Button, Input, Select } from "@/components/ui/Primitives";

const CATEGORY_LABELS: Record<VaultCategory, string> = {
  oficio: "Oficio",
  acta: "Acta de sesión",
  estatuto: "Estatuto / Reglamento",
  convenio: "Convenio / Aval FCA",
  finanzas: "Finanzas / Presupuesto",
  constancia: "Constancia / Reconocimiento",
  formato_manual: "Manual / Formato oficial",
  memoria_grafica: "Memoria gráfica / Identidad",
  otro: "Otro archivo",
};

const MAX_BYTES = 25 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ClubVaultClient({
  configured,
  initialDocs,
}: {
  configured: boolean;
  initialDocs: VaultDocDTO[];
}) {
  const [docs, setDocs] = useState<VaultDocDTO[]>(initialDocs);
  const [filterCategory, setFilterCategory] = useState<"all" | VaultCategory>("all");
  const [showArchived, setShowArchived] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string | null;
    mimeType: string;
    note?: string;
  } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (!showArchived && d.archived) return false;
      if (filterCategory !== "all" && d.category !== filterCategory) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.folio.toLowerCase().includes(q) ||
        d.notes.toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q)
      );
    });
  }, [docs, filterCategory, query, showArchived]);

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get("title") ?? "").trim();
    const category = String(fd.get("category") ?? "oficio") as VaultCategory;
    const folio = String(fd.get("folio") ?? "").trim();
    const issuedDate = String(fd.get("issuedDate") ?? "").trim() || null;
    const notes = String(fd.get("notes") ?? "").trim();
    const file = fd.get("file");

    if (title.length < 2) {
      setNotice({ type: "error", text: "Escribe un título para el archivo." });
      return;
    }
    if (!(file instanceof File) || file.size === 0) {
      setNotice({ type: "error", text: "Selecciona un archivo para subir." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setNotice({ type: "error", text: "El archivo supera el límite de 25 MB." });
      return;
    }

    if (!configured) {
      const demoUrl = URL.createObjectURL(file);
      const localDoc: VaultDocDTO = {
        id: `vault-${Date.now()}`,
        title,
        category,
        folio,
        issued_date: issuedDate,
        notes,
        storage_path: `local/${file.name}`,
        file_name: file.name,
        mime_type: file.type || "application/pdf",
        size_bytes: file.size,
        created_at: new Date().toISOString(),
        demo_url: demoUrl,
      };
      setDocs((prev) => [localDoc, ...prev]);
      formRef.current?.reset();
      setNotice({ type: "ok", text: `Archivo "${title}" guardado en vista local.` });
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
      const storagePath = `${category}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("club-vault")
        .upload(storagePath, file, {
          contentType: file.type || "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        setNotice({
          type: "error",
          text: `Error al subir a club-vault: ${uploadError.message} (verifica que ejecutaste 0006_audit_and_mesa_vault.sql).`,
        });
        return;
      }

      const res = await registerVaultDocumentAction({
        title,
        category,
        folio,
        issuedDate,
        notes,
        storagePath,
        fileName: file.name,
        mimeType: file.type || "application/pdf",
        sizeBytes: file.size,
      });

      if (!res.ok || !res.doc) {
        setNotice({ type: "error", text: res.error ?? "No se pudo registrar el archivo." });
        return;
      }

      setDocs((prev) => [res.doc!, ...prev]);
      formRef.current?.reset();
      setNotice({ type: "ok", text: `Archivo "${res.doc.title}" resguardado en el archivo.` });
    } catch {
      setNotice({ type: "error", text: "Error inesperado al subir el archivo." });
    } finally {
      setUploading(false);
    }
  };

  const openDocument = async (doc: VaultDocDTO) => {
    if (doc.demo_url) {
      setPreviewDoc({ title: doc.title, url: doc.demo_url, mimeType: doc.mime_type });
      return;
    }
    setLoadingId(doc.id);
    try {
      const res = await fetch(`/api/admin/vault/${doc.id}`);
      const data = await res.json();
      if (data.url) {
        setPreviewDoc({
          title: doc.title,
          url: data.url,
          mimeType: data.mimeType ?? doc.mime_type,
        });
      } else {
        setPreviewDoc({
          title: doc.title,
          url: null,
          mimeType: doc.mime_type,
          note: data.error ?? "No se pudo abrir el archivo.",
        });
      }
    } catch {
      setPreviewDoc({
        title: doc.title,
        url: null,
        mimeType: doc.mime_type,
        note: "Error de red al solicitar el enlace firmado.",
      });
    } finally {
      setLoadingId(null);
    }
  };

  const handleToggleArchive = async (doc: VaultDocDTO) => {
    const next = !doc.archived;
    if (!configured) {
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, archived: next } : d)));
      setNotice({
        type: "ok",
        text: next ? "Archivo ocultado de la vista principal." : "Archivo restaurado.",
      });
      return;
    }
    setLoadingId(doc.id);
    const res = await toggleVaultArchivedAction(doc.id, next);
    setLoadingId(null);
    if (res.ok) {
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, archived: next } : d)));
      setNotice({
        type: "ok",
        text: next ? "Archivo ocultado (archivado)." : "Archivo visible nuevamente.",
      });
    } else {
      setNotice({ type: "error", text: res.error ?? "No se pudo actualizar." });
    }
  };

  const handleDelete = async (doc: VaultDocDTO) => {
    if (!window.confirm(`¿Eliminar definitivamente "${doc.title}" del archivo?`)) return;
    if (!configured) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice({ type: "ok", text: "Archivo eliminado de la vista local." });
      return;
    }
    setLoadingId(doc.id);
    const res = await deleteVaultDocumentAction(doc.id);
    setLoadingId(null);
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice({ type: "ok", text: "Archivo eliminado del resguardo." });
    } else {
      setNotice({ type: "error", text: res.error ?? "No se pudo eliminar." });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Formulario de carga (5 cols) */}
      <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4 lg:col-span-5 h-fit">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
            Resguardo privado · Solo Mesa Directiva del Club
          </p>
          <h2 className="mt-1 text-xl font-light text-marino">
            Subir oficio o documento institucional
          </h2>
          <p className="mt-1 text-xs text-marino/70">
            Almacenado en el bucket privado <code>club-vault</code> (PDF, Word, Excel o imagen, máx.
            25 MB). Ningún miembro regular ni Externo MUN tiene acceso.
          </p>
        </div>

        {notice ? (
          <div
            className={`rounded-[12px] border px-3.5 py-2.5 text-xs ${
              notice.type === "error"
                ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
                : "border-marino/20 bg-crema text-marino"
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        <form ref={formRef} onSubmit={handleUpload} className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
              Título del documento
            </label>
            <Input
              name="title"
              placeholder="Ej. Oficio de solicitud de auditorio FCA · APEMUN 2026"
              required
              disabled={uploading}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Categoría
              </label>
              <Select name="category" defaultValue="oficio" disabled={uploading}>
                {(Object.keys(CATEGORY_LABELS) as VaultCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Folio / Referencia
              </label>
              <Input name="folio" placeholder="Ej. TLAT-OF-2026-014" disabled={uploading} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Fecha de emisión
              </label>
              <Input name="issuedDate" type="date" disabled={uploading} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
                Notas breves
              </label>
              <Input name="notes" placeholder="Destinatario o seguimiento" disabled={uploading} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-marino/70">
              Archivo (PDF, DOCX, XLSX, PNG, JPG)
            </label>
            <input
              name="file"
              type="file"
              accept=".pdf,.doc,.docx,.xlsx,.png,.jpg,.jpeg"
              required
              disabled={uploading}
              className="block w-full rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-xs text-marino file:mr-3 file:rounded-[8px] file:border-0 file:bg-marino file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-crema"
            />
          </div>

          <Button type="submit" disabled={uploading} className="w-full">
            {uploading ? "Subiendo al archivo..." : "Guardar en archivo de Mesa"}
          </Button>
        </form>
      </section>

      {/* Listado y filtros (7 cols) */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extralight text-marino">
            Archivo institucional ({filtered.length})
          </h2>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, folio o nota..."
            className="max-w-xs !py-2 !text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...(Object.keys(CATEGORY_LABELS) as VaultCategory[])] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs transition-colors ${
                filterCategory === cat
                  ? "bg-marino font-medium text-dorado"
                  : "border border-marino/15 bg-crema-elevada text-marino/75 hover:border-marino/40"
              }`}
            >
              {cat === "all" ? "Todos" : CATEGORY_LABELS[cat]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`ml-auto cursor-pointer rounded-full px-3 py-1 text-xs transition-colors ${
              showArchived
                ? "bg-ladrillo font-medium text-crema"
                : "border border-marino/20 text-marino/70 hover:border-marino"
            }`}
          >
            {showArchived ? "Ocultando archivados: NO" : "Ver ocultos / archivados"}
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-8 text-sm text-marino/70">
            No hay documentos que coincidan con este filtro.
          </div>
        ) : (
          <div className="divide-y divide-marino/10 overflow-hidden rounded-[20px] border border-marino/12 bg-crema-elevada">
            {filtered.map((doc) => (
              <article
                key={doc.id}
                className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                      {CATEGORY_LABELS[doc.category]}
                    </span>
                    {doc.folio ? (
                      <span className="tabular-nums rounded border border-marino/20 bg-crema px-2 py-0.5 text-[11px] font-medium text-marino">
                        {doc.folio}
                      </span>
                    ) : null}
                    {doc.issued_date ? (
                      <span className="text-[11px] text-marino/60">{doc.issued_date}</span>
                    ) : null}
                  </div>
                  <h3 className="text-sm font-medium text-marino">{doc.title}</h3>
                  {doc.notes ? <p className="text-xs text-marino/70">{doc.notes}</p> : null}
                  <p className="text-[11px] text-marino/55">
                    {doc.file_name} · {formatBytes(doc.size_bytes)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingId === doc.id}
                    onClick={() => openDocument(doc)}
                  >
                    {loadingId === doc.id ? "Abriendo..." : "Abrir"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingId === doc.id}
                    onClick={() => handleToggleArchive(doc)}
                  >
                    {doc.archived ? "Mostrar" : "Ocultar"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingId === doc.id}
                    onClick={() => handleDelete(doc)}
                    className="!border-ladrillo/35 !text-ladrillo hover:!bg-ladrillo/10"
                  >
                    Eliminar
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Modal visor / descarga */}
      {previewDoc ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marino/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-[22px] border border-crema/20 bg-marino text-crema shadow-2xl">
            <div className="flex items-center justify-between border-b border-crema/15 px-5 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dorado">
                  Archivo Privado · Mesa Directiva
                </p>
                <p className="text-sm font-medium text-crema">{previewDoc.title}</p>
              </div>
              <div className="flex items-center gap-2">
                {previewDoc.url ? (
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[10px] border border-crema/25 px-3 py-1.5 text-xs text-crema hover:bg-crema/10"
                  >
                    Descargar / Abrir ↗
                  </a>
                ) : null}
                <Button type="button" size="sm" onClick={() => setPreviewDoc(null)}>
                  Cerrar
                </Button>
              </div>
            </div>
            {previewDoc.url && previewDoc.mimeType.includes("pdf") ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.title}
                className="h-full w-full flex-1 bg-crema"
              />
            ) : previewDoc.url && previewDoc.mimeType.startsWith("image/") ? (
              <div className="flex flex-1 items-center justify-center overflow-auto bg-marino-elevado p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-h-full max-w-full rounded-lg"
                />
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <p className="max-w-lg text-sm font-light text-crema/85">
                  {previewDoc.note ??
                    "Este tipo de archivo se descarga directamente desde el enlace seguro."}
                </p>
                {previewDoc.url ? (
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[12px] bg-dorado px-5 py-2.5 text-xs font-semibold text-marino"
                  >
                    Descargar archivo ahora
                  </a>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
