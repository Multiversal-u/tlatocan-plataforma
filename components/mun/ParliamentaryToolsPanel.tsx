"use client";

import React, { useState } from "react";
import type { DelegationRecord } from "@/lib/protocols/shared/types";
import {
  PARLIAMENTARY_MOTIONS,
  formatDesafueroFormula,
  validateAllusionChain,
  validateDesafueroSubmission,
  type DesafueroDossier,
  type ParliamentaryMotionDef,
} from "@/lib/protocols/plenary/engine";
import { Button, Input, Select } from "@/components/ui/Primitives";

export interface ParliamentaryToolsPanelProps {
  delegations: DelegationRecord[];
  sessionStarted: boolean;
  sessionStatus: "open" | "suspended" | "closed";
  activeMotionInterrupt: { label: string; proposer: string; note?: string } | null;
  activeIllustration: { title: string; presenter: string; imageUrl?: string } | null;
  dossiers: DesafueroDossier[];
  onAddDossier: (dossier: DesafueroDossier) => void;
  onUpdateDossierMesaStatus: (id: string, status: "admitted" | "dismissed") => void;
  onTriggerMotion: (motion: ParliamentaryMotionDef, proposerName: string, note: string) => void;
  onClearMotionInterrupt: () => void;
  onGrantPrivilegeFloor: (delegationId: string) => void;
  onSetIllustration: (ill: { title: string; presenter: string; imageUrl?: string } | null) => void;
  onLaunchVote: (params: {
    title: string;
    subject: "motion" | "point_of_agreement" | "desafuero";
    majority: "simple" | "qualified";
    desafueroDossierId?: string;
  }) => void;
  onSuspendSession: () => void;
  onCloseSession: () => void;
  onLog: (category: string, text: string) => void;
  onAlert: (alert: { type: "ok" | "error"; text: string }) => void;
}

type ParlSubTab = "mociones" | "desafuero" | "ilustracion";

export function ParliamentaryToolsPanel({
  delegations,
  sessionStarted,
  sessionStatus,
  activeMotionInterrupt,
  activeIllustration,
  dossiers,
  onAddDossier,
  onUpdateDossierMesaStatus,
  onTriggerMotion,
  onClearMotionInterrupt,
  onGrantPrivilegeFloor,
  onSetIllustration,
  onLaunchVote,
  onSuspendSession,
  onCloseSession,
  onLog,
  onAlert,
}: ParliamentaryToolsPanelProps) {
  const [subTab, setSubTab] = useState<ParlSubTab>("mociones");

  // Estado de mociones parlamentarias
  const [proposerId, setProposerId] = useState<string>(delegations[0]?.id ?? "");
  const [motionNote, setMotionNote] = useState<string>("");
  const [allusionDepth, setAllusionDepth] = useState<number>(0);

  // Estado de Moción de Ilustración
  const [illTitle, setIllTitle] = useState<string>("");
  const [illUrl, setIllUrl] = useState<string>("");
  const [illPresenterId, setIllPresenterId] = useState<string>(delegations[0]?.id ?? "");

  // Estado de Carpeta de Investigación (Desafuero)
  const [desTargetId, setDesTargetId] = useState<string>(delegations[0]?.id ?? "");
  const [desProposerId, setDesProposerId] = useState<string>(
    delegations[1]?.id ?? delegations[0]?.id ?? ""
  );
  const [desAccusation, setDesAccusation] = useState<string>("");
  const [desEvidence, setDesEvidence] = useState<string>("");
  const [desBeforeSession, setDesBeforeSession] = useState<boolean>(!sessionStarted);

  const getName = (id: string) =>
    delegations.find((d) => d.id === id)?.name ?? "Senador/a";

  const handleInvokeMotion = (motion: ParliamentaryMotionDef) => {
    if (sessionStatus === "closed") {
      onAlert({ type: "error", text: "La sesión fue clausurada." });
      return;
    }

    const proposerName = getName(proposerId);
    const note = motionNote.trim();

    // Validación estricta de Alusiones Personales (Diapositiva 11: máx. 2 niveles)
    if (motion.key === "alusiones_personales" || motion.key === "alusion_sobre_alusion") {
      const check = validateAllusionChain(allusionDepth);
      if (!check.allowed) {
        onAlert({
          type: "error",
          text:
            check.reason ??
            "No existe moción de alusión sobre alusión sobre alusión. Usa Moción de Rectificación.",
        });
        onLog(
          "Alusión bloqueada",
          `${proposerName} intentó 3er nivel de alusión (prohibido por protocolo; redirigir a Rectificación).`
        );
        return;
      }
      setAllusionDepth(check.nextDepth);
      onTriggerMotion(motion, proposerName, note || check.label);
      setMotionNote("");
      return;
    }

    // Moción de Rectificación reinicia cadena de alusiones
    if (motion.key === "rectificacion") {
      setAllusionDepth(0);
    }

    if (motion.key === "suspension") {
      onTriggerMotion(motion, proposerName, note || "Pausa temporal del Parlamento");
      onSuspendSession();
      setMotionNote("");
      return;
    }

    if (motion.key === "clausura") {
      onTriggerMotion(motion, proposerName, note || "Clausura formal de la sesión");
      onCloseSession();
      setMotionNote("");
      return;
    }

    if (motion.key === "ilustracion") {
      setSubTab("ilustracion");
      setIllPresenterId(proposerId);
      onTriggerMotion(motion, proposerName, note || "Solicitud de proyección visual en el foro");
      setMotionNote("");
      return;
    }

    if (motion.key === "punto_de_acuerdo") {
      const subjectTitle = note || `Punto de Acuerdo presentado por ${proposerName}`;
      onTriggerMotion(motion, proposerName, subjectTitle);
      onLaunchVote({
        title: subjectTitle,
        subject: "point_of_agreement",
        majority: "simple",
      });
      setMotionNote("");
      return;
    }

    if (motion.key === "remocion") {
      const subjectTitle = note || `Moción de Remoción de integrante de Mesa (${proposerName})`;
      onTriggerMotion(motion, proposerName, subjectTitle);
      onLaunchVote({
        title: subjectTitle,
        subject: "motion",
        majority: "qualified",
      });
      setMotionNote("");
      return;
    }

    onTriggerMotion(motion, proposerName, note);
    setMotionNote("");
  };

  const handleRegisterDossier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desTargetId || !desAccusation.trim()) {
      onAlert({
        type: "error",
        text: "Indica el Senador/a señalado/a y el motivo de la Carpeta de Investigación.",
      });
      return;
    }
    if (!desEvidence.trim()) {
      onAlert({
        type: "error",
        text: "La Carpeta de Investigación requiere pruebas o evidencias adjuntas (Diapositiva 14).",
      });
      return;
    }

    const dossier: DesafueroDossier = {
      id: `des-${Date.now()}`,
      targetDelegationId: desTargetId,
      targetName: getName(desTargetId),
      proposerName: getName(desProposerId),
      accusationSummary: desAccusation.trim(),
      evidenceSummary: desEvidence.trim(),
      submittedBeforeSession: desBeforeSession,
      mesaStatus: "pending_review",
      plenaryResult: "not_voted",
      createdAt: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
    };

    onAddDossier(dossier);
    setDesAccusation("");
    setDesEvidence("");
    onAlert({
      type: "ok",
      text: `Carpeta de Investigación registrada contra ${dossier.targetName}. Revisa y admite antes de llevarla al pleno.`,
    });
  };

  const handleSubmitDossierToPlenary = (dossier: DesafueroDossier) => {
    const check = validateDesafueroSubmission({
      submittedBeforeSession: dossier.submittedBeforeSession,
      hasEvidence: Boolean(dossier.evidenceSummary.trim()),
      mesaStatus: dossier.mesaStatus,
    });
    if (!check.valid) {
      onAlert({ type: "error", text: check.reason ?? "No procede el desafuero." });
      return;
    }

    onLog(
      "Juicio de Procedencia",
      `Presentada solicitud formal de desafuero contra ${dossier.targetName} (requiere Mayoría Calificada 3/4).`
    );
    onLaunchVote({
      title: `Juicio de Procedencia (Desafuero) contra ${dossier.targetName}`,
      subject: "desafuero",
      majority: "qualified",
      desafueroDossierId: dossier.id,
    });
  };

  const grouped = {
    conduccion: PARLIAMENTARY_MOTIONS.filter((m) => m.category === "conduccion"),
    intervencion: PARLIAMENTARY_MOTIONS.filter((m) => m.category === "intervencion"),
    especial: PARLIAMENTARY_MOTIONS.filter((m) => m.category === "especial"),
  };

  return (
    <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
            Protocolo Parlamentario en sala
          </h3>
          <p className="text-[11px] text-marino/65">
            Las mociones pueden presentarse en cualquier momento, incluso interrumpiendo al orador.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["mociones", "Mociones (13)"],
              ["desafuero", `Desafuero (${dossiers.length})`],
              ["ilustracion", "Ilustración"],
            ] as [ParlSubTab, string][]
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k)}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium ${
                subTab === k
                  ? "bg-marino text-dorado"
                  : "border border-marino/15 text-marino/75 hover:border-marino"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Aviso de moción activa pausando orador */}
      {activeMotionInterrupt ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-marino px-4 py-3 text-xs text-crema">
          <div>
            <span className="font-semibold uppercase tracking-[0.1em] text-dorado">
              Atendiendo moción:
            </span>{" "}
            <strong>{activeMotionInterrupt.label}</strong> · {activeMotionInterrupt.proposer}
            {activeMotionInterrupt.note ? (
              <span className="block text-crema/75">{activeMotionInterrupt.note}</span>
            ) : null}
          </div>
          <Button type="button" size="sm" onClick={onClearMotionInterrupt}>
            Resolver y reanudar
          </Button>
        </div>
      ) : null}

      {/* SUB-PESTAÑA 1: CATÁLOGO DE MOCIONES PARLAMENTARIAS */}
      {subTab === "mociones" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <Select
              value={proposerId}
              onChange={(e) => setProposerId(e.target.value)}
              className="sm:col-span-5 !py-2 !text-xs"
            >
              {delegations.map((d) => (
                <option key={d.id} value={d.id}>
                  Senador/a: {d.name}
                </option>
              ))}
            </Select>
            <Input
              value={motionNote}
              onChange={(e) => setMotionNote(e.target.value)}
              placeholder="Motivo, pregunta o asunto de la moción (opcional)"
              className="sm:col-span-7 !py-2 !text-xs"
            />
          </div>

          {/* Control de Alusiones Personales (máx. 2 niveles) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-marino/12 bg-crema px-3.5 py-2 text-xs">
            <span className="text-marino/80">
              Cadena de alusiones actual:{" "}
              <strong className={allusionDepth >= 2 ? "text-ladrillo" : "text-marino"}>
                {allusionDepth === 0
                  ? "0 (Libre)"
                  : allusionDepth === 1
                    ? "1/2 (Alusión personal usada)"
                    : "2/2 (Tope alcanzado — usar Rectificación)"}
              </strong>
            </span>
            {allusionDepth > 0 ? (
              <button
                type="button"
                onClick={() => setAllusionDepth(0)}
                className="cursor-pointer text-[11px] font-medium text-marino underline"
              >
                Reiniciar cadena
              </button>
            ) : null}
          </div>

          <div className="space-y-3">
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
                Conducción del Parlamento
              </p>
              <div className="flex flex-wrap gap-1.5">
                {grouped.conduccion.map((m) => (
                  <Button
                    key={m.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    title={m.description}
                    onClick={() => handleInvokeMotion(m)}
                  >
                    {m.label.replace("Moción de ", "")}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
                Intervención, alusiones y defensa del legislador
              </p>
              <div className="flex flex-wrap gap-1.5">
                {grouped.intervencion.map((m) => {
                  const disabledThirdAllusion =
                    (m.key === "alusiones_personales" || m.key === "alusion_sobre_alusion") &&
                    allusionDepth >= 2;
                  return (
                    <Button
                      key={m.key}
                      type="button"
                      variant={disabledThirdAllusion ? "danger" : "outline"}
                      size="sm"
                      title={m.description}
                      onClick={() => handleInvokeMotion(m)}
                    >
                      {m.label.replace("Moción de ", "")}
                    </Button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onGrantPrivilegeFloor(proposerId)}
                  className="cursor-pointer rounded-[10px] bg-marino px-3 py-1.5 text-[11px] font-medium text-dorado hover:bg-marino-elevado"
                  title="Si procede Moción de Privilegio Personal, concede el uso de la palabra al senador seleccionado"
                >
                  + Conceder palabra (Privilegio)
                </button>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
                Especiales (Ilustración, Punto de Acuerdo y Remoción)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {grouped.especial.map((m) => (
                  <Button
                    key={m.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    title={m.description}
                    onClick={() => handleInvokeMotion(m)}
                  >
                    {m.label.replace("Moción de ", "")}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* SUB-PESTAÑA 2: DESAFUERO / JUICIO DE PROCEDENCIA (Diapositivas 14–15) */}
      {subTab === "desafuero" ? (
        <div className="space-y-4 text-xs">
          <div className="rounded-[12px] border border-marino/15 bg-crema p-3.5 text-marino/80 leading-relaxed">
            <strong className="text-marino">Regla de Desafuero (Juicio de Procedencia):</strong> No
            puede presentarse directamente como moción. La <strong>Carpeta de Investigación</strong>{" "}
            con pruebas debe entregarse a la Mesa <strong>antes de iniciar la sesión</strong>, ser
            revisada y admitida, presentarse ante el pleno con la fórmula oficial y aprobarse por{" "}
            <strong>Mayoría Calificada (3/4 partes)</strong>.
          </div>

          <form onSubmit={handleRegisterDossier} className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Select
                value={desTargetId}
                onChange={(e) => setDesTargetId(e.target.value)}
                className="!py-2 !text-xs"
              >
                {delegations.map((d) => (
                  <option key={d.id} value={d.id}>
                    Senador/a acusado/a: {d.name}
                  </option>
                ))}
              </Select>
              <Select
                value={desProposerId}
                onChange={(e) => setDesProposerId(e.target.value)}
                className="!py-2 !text-xs"
              >
                {delegations.map((d) => (
                  <option key={d.id} value={d.id}>
                    Presenta: {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <Input
              value={desAccusation}
              onChange={(e) => setDesAccusation(e.target.value)}
              placeholder="Causa o acusación detallada en la Carpeta de Investigación"
              className="!py-2 !text-xs"
              required
            />
            <Input
              value={desEvidence}
              onChange={(e) => setDesEvidence(e.target.value)}
              placeholder="Pruebas / evidencias entregadas (imágenes, documentos o informe)"
              className="!py-2 !text-xs"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-marino">
                <input
                  type="checkbox"
                  checked={desBeforeSession}
                  onChange={(e) => setDesBeforeSession(e.target.checked)}
                />
                Entregada a la Mesa Directiva antes de iniciar la sesión
              </label>
              <Button type="submit" size="sm">
                Registrar carpeta
              </Button>
            </div>
          </form>

          {dossiers.length > 0 ? (
            <div className="space-y-3 border-t border-marino/12 pt-3">
              {dossiers.map((dos) => (
                <div
                  key={dos.id}
                  className="rounded-[14px] border border-marino/15 bg-crema p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-marino">
                      Contra: {dos.targetName}{" "}
                      <span className="font-normal text-marino/65">
                        (por {dos.proposerName} · {dos.createdAt})
                      </span>
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        dos.plenaryResult === "approved"
                          ? "bg-ladrillo text-crema"
                          : dos.mesaStatus === "admitted"
                            ? "bg-marino text-dorado"
                            : dos.mesaStatus === "dismissed"
                              ? "border border-ladrillo/40 text-ladrillo"
                              : "border border-marino/25 text-marino/75"
                      }`}
                    >
                      {dos.plenaryResult === "approved"
                        ? "Desaforado (Aprobado 3/4)"
                        : dos.plenaryResult === "rejected"
                          ? "Juicio rechazado"
                          : dos.mesaStatus === "admitted"
                            ? "Carpeta admitida por Mesa"
                            : dos.mesaStatus === "dismissed"
                              ? "Desechada"
                              : "En revisión de Mesa"}
                    </span>
                  </div>
                  <p className="text-marino/80">
                    <strong>Causa:</strong> {dos.accusationSummary}
                  </p>
                  <p className="text-marino/75">
                    <strong>Evidencia:</strong> {dos.evidenceSummary}
                  </p>
                  {!dos.submittedBeforeSession ? (
                    <p className="font-medium text-ladrillo">
                      ⚠ Registrada fuera de tiempo (no entregada antes de iniciar la sesión).
                    </p>
                  ) : null}

                  {dos.mesaStatus === "pending_review" ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onUpdateDossierMesaStatus(dos.id, "admitted")}
                      >
                        Admitir carpeta
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onUpdateDossierMesaStatus(dos.id, "dismissed")}
                      >
                        Desechar
                      </Button>
                    </div>
                  ) : null}

                  {dos.mesaStatus === "admitted" && dos.plenaryResult === "not_voted" ? (
                    <div className="space-y-2.5 rounded-[12px] bg-marino p-3.5 text-crema">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-dorado">
                        Fórmula protocolaria para presentar ante el pleno
                      </p>
                      <p className="italic leading-relaxed text-crema/90">
                        {formatDesafueroFormula(dos.targetName)}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSubmitDossierToPlenary(dos)}
                      >
                        Someter Juicio de Procedencia a votación (Calificada 3/4) →
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* SUB-PESTAÑA 3: MOCIÓN DE ILUSTRACIÓN (Proyección de imágenes en el foro) */}
      {subTab === "ilustracion" ? (
        <div className="space-y-3 text-xs">
          <p className="text-marino/75">
            Muestra en vivo en el <strong>Tablero de Proyección</strong> un recurso gráfico o imagen
            enviado por un legislador mediante Moción de Ilustración.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select
              value={illPresenterId}
              onChange={(e) => setIllPresenterId(e.target.value)}
              className="!py-2 !text-xs"
            >
              {delegations.map((d) => (
                <option key={d.id} value={d.id}>
                  Presenta: {d.name}
                </option>
              ))}
            </Select>
            <Input
              value={illTitle}
              onChange={(e) => setIllTitle(e.target.value)}
              placeholder="Título o descripción de la ilustración"
              className="!py-2 !text-xs"
            />
            <Input
              value={illUrl}
              onChange={(e) => setIllUrl(e.target.value)}
              type="url"
              placeholder="URL directa de imagen https://... (opcional)"
              className="sm:col-span-2 !py-2 !text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!illTitle.trim()) {
                  onAlert({ type: "error", text: "Escribe un título para la ilustración." });
                  return;
                }
                const presenter = getName(illPresenterId);
                onSetIllustration({
                  title: illTitle.trim(),
                  presenter,
                  imageUrl: illUrl.trim() || undefined,
                });
                onLog("Moción de Ilustración", `${presenter} proyecta: ${illTitle.trim()}.`);
                onAlert({ type: "ok", text: "Ilustración enviada al Tablero de Proyección." });
              }}
            >
              Proyectar en tablero
            </Button>
            {activeIllustration ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onSetIllustration(null);
                  onLog("Moción de Ilustración", "Proyección de ilustración retirada.");
                }}
              >
                Retirar de proyección
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
