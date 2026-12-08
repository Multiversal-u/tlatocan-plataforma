"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  canAddSpeaker,
  computeNominalQueue,
  computeQuorumAndMajorities,
  evaluateDelegationSanctions,
  evaluateVote,
  getEligibleVoters,
  sortDelegationsAlphabetically,
  validateBallot,
} from "@/lib/protocols/shared/calculations";
import type {
  AttendanceRecord,
  BallotChoice,
  BallotRecord,
  DelegationRecord,
  MajorityKind,
  RollCallStatus,
  SanctionKind,
  SanctionRecord,
  SpeakerEntryRecord,
  VoteMode,
  VoteSubjectType,
} from "@/lib/protocols/shared/types";
import {
  UN_DEFAULTS,
  UN_POINTS,
  UN_PROCEDURAL_MOTIONS,
  UN_RESOLUTION_STAGES,
  UN_YIELD_OPTIONS,
  evaluateAmendment,
  evaluateDraftResolutionEligibility,
  evaluateWorkingPaperEndorsement,
  validateUnCaucus,
} from "@/lib/protocols/un/engine";
import {
  PLENARY_DEFAULTS,
  PLENARY_MOTIONS,
  PLENARY_POINTS,
  PLENARY_RESOLUTION_STAGES,
  PLENARY_RIGHTS,
  validateExtraordinaryQuestions,
  validatePlenaryDebate,
  validateRoundRobin,
} from "@/lib/protocols/plenary/engine";
import {
  MAX_COMMITTEE_TOPICS,
  STAFF_ROLE_LABELS,
  buildDefaultAttendance,
  getBroadcastChannelName,
  type CommitteeDTO,
  type CommitteeLivePayload,
  type CommitteeTopicDTO,
} from "@/lib/mun/demo";
import {
  addCommitteeTopicAction,
  deleteCommitteeTopicAction,
  publishCommitteeLiveStateAction,
} from "@/app/(app)/mun/actions";
import { Button, Input, Select } from "@/components/ui/Primitives";

type MesaTab = "debate" | "votacion" | "documentos" | "sanciones" | "config";

interface BitacoraItem {
  id: string;
  at: string;
  category: string;
  text: string;
}

interface DiplomaticNoteItem {
  id: string;
  at: string;
  from: string;
  to: string;
  summary: string;
  status: "pending" | "approved" | "denied";
}

interface EvidenceChallengeItem {
  id: string;
  delegationId: string;
  delegationName: string;
  claim: string;
  sessionRaised: number;
  status: "pending" | "verified" | "sanctioned";
}

interface PlenaryAmendmentItem {
  id: string;
  from: string;
  text: string;
  decision: "pending" | "accepted" | "rejected";
}

interface ActiveCaucusState {
  kind: "moderated" | "unmoderated" | "formal_debate" | "simple_debate" | "round_robin";
  label: string;
  topic: string;
  initialMinutes: number;
  totalMinutes: number;
  remainingSec: number;
  extended: boolean;
}

interface ResolutionTrackerItem {
  id: string;
  title: string;
  stage: (typeof UN_RESOLUTION_STAGES)[number]["key"];
  endorsersCount: number;
  sponsorsCount: number;
  signatoriesCount: number;
  amendmentSupporters: number;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface MesaConsoleProps {
  configured: boolean;
  committee: CommitteeDTO;
}

export function MesaConsole({ configured, committee }: MesaConsoleProps) {
  const isUn = committee.engine === "un";
  const vetoEnabled = Boolean(isUn && committee.config.veto_enabled);

  const [tab, setTab] = useState<MesaTab>("debate");
  const [sessionNumber, setSessionNumber] = useState<number>(1);
  const [sessionStatus, setSessionStatus] = useState<"open" | "suspended" | "closed">("open");
  const [electronicDevicesAuthorized, setElectronicDevicesAuthorized] = useState<boolean>(false);

  // Gestión de hasta 3 tópicos por la Mesa
  const [topics, setTopics] = useState<CommitteeTopicDTO[]>(committee.topics);
  const [activeTopicId, setActiveTopicId] = useState<string>(committee.topics[0]?.id ?? "");
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicDesc, setNewTopicDesc] = useState("");
  const [newTopicCutoff, setNewTopicCutoff] = useState("");
  const [isTopicPending, startTopicTransition] = useTransition();

  const [phaseLabel, setPhaseLabel] = useState<string>(
    isUn ? "Lista de Oradores · Protocolo ONU" : "Debate en Pleno · Protocolo Plenario"
  );
  const [alert, setAlert] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // Padrón base + sanciones acumuladas por comité
  const [sanctions, setSanctions] = useState<SanctionRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() =>
    buildDefaultAttendance(committee.delegations)
  );

  // Recalcular standings y awardIneligible por comité en función de sanciones
  const delegations: DelegationRecord[] = useMemo(() => {
    return sortDelegationsAlphabetically(committee.delegations).map((d) => {
      const delSanctions = sanctions.filter((s) => s.delegationId === d.id);
      if (delSanctions.length === 0) return d;
      const evalRes = evaluateDelegationSanctions({
        engine: committee.engine,
        sanctions: delSanctions,
      });
      return {
        ...d,
        standing: evalRes.standing,
        awardIneligible: d.awardIneligible || evalRes.awardIneligible,
      };
    });
  }, [committee.delegations, committee.engine, sanctions]);

  const delegationById = useMemo(
    () => new Map(delegations.map((d) => [d.id, d])),
    [delegations]
  );

  const quorum = useMemo(
    () =>
      computeQuorumAndMajorities({
        engine: committee.engine,
        delegations,
        attendance,
        establishedTotal: committee.config.established_total || delegations.length,
      }),
    [committee.engine, committee.config.established_total, delegations, attendance]
  );

  // Lista de oradores (en ONU solo se suspende, no se cierra; sin duplicados activos)
  const [speakerEntries, setSpeakerEntries] = useState<SpeakerEntryRecord[]>([]);
  const [speakerListSuspended, setSpeakerListSuspended] = useState<boolean>(false);
  const [selectedAddSpeakerId, setSelectedAddSpeakerId] = useState<string>(
    delegations[0]?.id ?? ""
  );

  // Reloj monotónico del orador
  const [timerDurationSec, setTimerDurationSec] = useState<number>(
    isUn ? UN_DEFAULTS.speakerLimitSeconds : PLENARY_DEFAULTS.roundRobinMaxSeconds
  );
  const [timerRemainingSec, setTimerRemainingSec] = useState<number>(
    isUn ? UN_DEFAULTS.speakerLimitSeconds : PLENARY_DEFAULTS.roundRobinMaxSeconds
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const endTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  // Caucus / Debate Formal / Simple / Round Robin
  const [activeCaucus, setActiveCaucus] = useState<ActiveCaucusState | null>(null);
  const [caucusKind, setCaucusKind] = useState<ActiveCaucusState["kind"]>(
    isUn ? "moderated" : "formal_debate"
  );
  const [caucusTopic, setCaucusTopic] = useState<string>("");
  const [caucusMinutes, setCaucusMinutes] = useState<number>(isUn ? 10 : 15);
  const [caucusProposerId, setCaucusProposerId] = useState<string>(delegations[0]?.id ?? "");
  const [caucusSeconderId, setCaucusSeconderId] = useState<string>(delegations[1]?.id ?? "");
  const [extensionMinutes, setExtensionMinutes] = useState<number>(5);
  const [roundRobinSec, setRoundRobinSec] = useState<number>(60);
  const [roundRobinOrder, setRoundRobinOrder] = useState<"alphabetical" | "clockwise">(
    "alphabetical"
  );

  // Sesión Extraordinaria de 2 preguntas (aplica a ONU p. 8 y Plenario Art. 1.3)
  const [extraordinaryQuestions, setExtraordinaryQuestions] = useState<number>(2);
  const [extraordinaryTargetId, setExtraordinaryTargetId] = useState<string>(
    delegations[0]?.id ?? ""
  );

  // Punto de Evidencia (ONU p. 8: 1 sesión para comprobar fuente o amonestación)
  const [evidenceTargetId, setEvidenceTargetId] = useState<string>(delegations[0]?.id ?? "");
  const [evidenceClaim, setEvidenceClaim] = useState<string>("");
  const [evidenceChallenges, setEvidenceChallenges] = useState<EvidenceChallengeItem[]>([]);

  // Notas Diplomáticas (ONU p. 4/8 y Plenario Art. 1.6, con aprobación/denegación por la Mesa)
  const [diplomaticNotes, setDiplomaticNotes] = useState<DiplomaticNoteItem[]>([]);
  const [noteFromId, setNoteFromId] = useState<string>(delegations[0]?.id ?? "");
  const [noteToId, setNoteToId] = useState<string>(delegations[1]?.id ?? "");
  const [noteSummary, setNoteSummary] = useState<string>("");

  // Plenario: Comité de Escritura + Flujo Documental + Enmiendas a discreción de la Mesa (Art. 1.8–1.10)
  const [writingCommitteeIds, setWritingCommitteeIds] = useState<string[]>([]);
  const [plenaryDocStage, setPlenaryDocStage] =
    useState<(typeof PLENARY_RESOLUTION_STAGES)[number]["key"]>("working_paper");
  const [plenaryAmendments, setPlenaryAmendments] = useState<PlenaryAmendmentItem[]>([]);
  const [plenaryAmendFrom, setPlenaryAmendFrom] = useState<string>(delegations[0]?.id ?? "");
  const [plenaryAmendText, setPlenaryAmendText] = useState<string>("");

  // ONU: Seguimiento de Documentos y Enmiendas
  const [resolutions, setResolutions] = useState<ResolutionTrackerItem[]>([
    {
      id: "res-1",
      title: "Proyecto 1.1 · Documento Resolutivo del Comité",
      stage: "possible_working_paper",
      endorsersCount: 3,
      sponsorsCount: 3,
      signatoriesCount: 2,
      amendmentSupporters: 2,
    },
  ]);
  const [newDocTitle, setNewDocTitle] = useState("");

  // Bitácora cronológica
  const [bitacora, setBitacora] = useState<BitacoraItem[]>([
    {
      id: "b-init",
      at: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      category: "Sesión",
      text: `Consola inicializada para ${committee.name} (${isUn ? "Protocolo ONU" : "Protocolo Plenario"}).`,
    },
  ]);

  const logEvent = useCallback((category: string, text: string) => {
    setBitacora((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        at: new Date().toLocaleTimeString("es-MX", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        category,
        text,
      },
      ...prev,
    ]);
  }, []);

  // Estado de Votación (Económica y Nominal en 3 rondas)
  const [voteTitle, setVoteTitle] = useState<string>(
    isUn ? "Anteproyecto de Resolución 1.1" : "Proyecto de Resolución del Comité"
  );
  const [voteSubject, setVoteSubject] = useState<VoteSubjectType>("resolution");
  const [voteMajority, setVoteMajority] = useState<MajorityKind>("simple");
  const [voteMode, setVoteMode] = useState<VoteMode>("nominal");
  const [voteRound, setVoteRound] = useState<1 | 2 | 3>(1);
  const [voteOpen, setVoteOpen] = useState<boolean>(false);
  const [ballots, setBallots] = useState<BallotRecord[]>([]);
  const [passedOrder, setPassedOrder] = useState<string[]>([]);
  const [explanationChecked, setExplanationChecked] = useState<boolean>(false);
  const [econFor, setEconFor] = useState<number>(0);
  const [econAgainst, setEconAgainst] = useState<number>(0);
  const [econAbstain, setEconAbstain] = useState<number>(0);
  const [lastVoteEval, setLastVoteEval] = useState<ReturnType<typeof evaluateVote> | null>(null);

  // Sanciones UI state
  const [sanctionDelegationId, setSanctionDelegationId] = useState<string>(delegations[0]?.id ?? "");
  const [sanctionKind, setSanctionKind] = useState<SanctionKind>("warning_call");
  const [sanctionNote, setSanctionNote] = useState<string>("");

  // Orador actual y cola
  const currentSpeakerEntry = useMemo(
    () => speakerEntries.find((s) => s.status === "speaking") ?? null,
    [speakerEntries]
  );
  const queuedSpeakers = useMemo(
    () =>
      speakerEntries
        .filter((s) => s.status === "queued")
        .sort((a, b) => a.position - b.position),
    [speakerEntries]
  );

  // Elegibles para votación actual
  const eligibleVoters = useMemo(
    () =>
      getEligibleVoters({
        delegations,
        attendance,
        subjectType: voteSubject,
        roundNo: voteRound,
      }),
    [delegations, attendance, voteSubject, voteRound]
  );

  const nominalQueue = useMemo(
    () =>
      computeNominalQueue({
        eligibleDelegations: eligibleVoters,
        ballots,
        passedOrder,
      }),
    [eligibleVoters, ballots, passedOrder]
  );

  const explanationAllowedInRound = isUn ? voteRound === 1 : voteRound === 1 || voteRound === 2;

  const liveVoteEval = useMemo(() => {
    if (!voteOpen && lastVoteEval) return lastVoteEval;
    if (voteMode === "economic") {
      const synthBallots: BallotRecord[] = [];
      let idx = 0;
      for (let i = 0; i < econFor && idx < eligibleVoters.length; i += 1, idx += 1) {
        synthBallots.push({ delegationId: eligibleVoters[idx].id, choice: "for" });
      }
      for (let i = 0; i < econAgainst && idx < eligibleVoters.length; i += 1, idx += 1) {
        synthBallots.push({ delegationId: eligibleVoters[idx].id, choice: "against" });
      }
      for (let i = 0; i < econAbstain && idx < eligibleVoters.length; i += 1, idx += 1) {
        synthBallots.push({ delegationId: eligibleVoters[idx].id, choice: "abstain" });
      }
      return evaluateVote({
        engine: committee.engine,
        subjectType: voteSubject,
        majorityKind: voteMajority,
        roundNo: voteRound,
        eligibleDelegations: eligibleVoters,
        ballots: synthBallots,
        vetoEnabled: false,
        establishedTotal: committee.config.established_total || delegations.length,
        totalCommitteeDelegations: delegations.length,
      });
    }
    return evaluateVote({
      engine: committee.engine,
      subjectType: voteSubject,
      majorityKind: voteMajority,
      roundNo: voteRound,
      eligibleDelegations: eligibleVoters,
      ballots,
      vetoEnabled,
      establishedTotal: committee.config.established_total || delegations.length,
      totalCommitteeDelegations: delegations.length,
    });
  }, [
    voteOpen,
    lastVoteEval,
    voteMode,
    econFor,
    econAgainst,
    econAbstain,
    eligibleVoters,
    committee.engine,
    committee.config.established_total,
    voteSubject,
    voteMajority,
    voteRound,
    ballots,
    vetoEnabled,
    delegations.length,
  ]);

  // Motor de reloj monotónico
  const stopTimerLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickTimer = useCallback(() => {
    if (endTsRef.current === null) return;
    const leftSec = Math.max(0, Math.ceil((endTsRef.current - performance.now()) / 1000));
    setTimerRemainingSec(leftSec);
    if (leftSec <= 0) {
      endTsRef.current = null;
      setTimerRunning(false);
      return;
    }
    rafRef.current = requestAnimationFrame(tickTimer);
  }, []);

  const toggleSpeakerTimer = () => {
    if (timerRunning) {
      stopTimerLoop();
      endTsRef.current = null;
      setTimerRunning(false);
      return;
    }
    const base = timerRemainingSec <= 0 ? timerDurationSec : timerRemainingSec;
    endTsRef.current = performance.now() + base * 1000;
    setTimerRunning(true);
    rafRef.current = requestAnimationFrame(tickTimer);
  };

  const resetSpeakerTimer = (seconds?: number) => {
    stopTimerLoop();
    endTsRef.current = null;
    setTimerRunning(false);
    const next = seconds ?? timerDurationSec;
    setTimerDurationSec(next);
    setTimerRemainingSec(next);
  };

  useEffect(() => () => stopTimerLoop(), [stopTimerLoop]);

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === activeTopicId) ?? topics[0] ?? null,
    [topics, activeTopicId]
  );

  const activeTopicTitle = activeTopic?.title ?? committee.description;

  const livePayload: CommitteeLivePayload = useMemo(() => {
    const currentDel = currentSpeakerEntry
      ? delegationById.get(currentSpeakerEntry.delegationId)
      : null;

    const majorityLabels: Record<MajorityKind, string> = {
      simple: "Mayoría Simple",
      qualified: "Mayoría Calificada (2/3)",
      absolute: "Mayoría Absoluta (50%+1)",
    };

    return {
      committeeSlug: committee.slug,
      committeeName: committee.name,
      acronym: committee.acronym,
      engine: committee.engine,
      sessionNumber,
      sessionStatus,
      electronicDevicesAuthorized,
      activeTopicTitle,
      historicalCutoff: activeTopic?.historical_cutoff ?? null,
      phaseLabel,
      currentSpeakerName: currentDel?.name ?? null,
      currentSpeakerBadge:
        currentDel?.delegationType === "veto"
          ? "Miembro con Veto"
          : currentDel?.delegationType === "observer"
            ? "Observador"
            : null,
      timerDurationSec,
      timerRemainingSec,
      timerRunning,
      timerUrgent: timerRemainingSec > 0 && timerRemainingSec <= 15,
      upcomingSpeakers: queuedSpeakers
        .map((q) => delegationById.get(q.delegationId)?.name)
        .filter((n): n is string => Boolean(n)),
      quorum: {
        presentTotal: quorum.presentTotal,
        presentVoting: quorum.presentVoting,
        quorumRequired: quorum.quorumRequired,
        hasQuorum: quorum.hasQuorum,
        qualifiedTwoThirds: quorum.qualifiedTwoThirds,
        absoluteHalfPlusOne: quorum.absoluteHalfPlusOne,
      },
      activeCaucus: activeCaucus
        ? {
            label: activeCaucus.label,
            topic: activeCaucus.topic,
            totalMinutes: activeCaucus.totalMinutes,
            remainingSec: activeCaucus.remainingSec,
            extended: activeCaucus.extended,
          }
        : null,
      activeVote:
        voteOpen || lastVoteEval
          ? {
              title: voteTitle,
              mode: voteMode,
              roundNo: voteRound,
              majorityLabel: majorityLabels[voteMajority],
              votesFor: liveVoteEval.votesFor,
              votesAgainst: liveVoteEval.votesAgainst,
              votesAbstain: liveVoteEval.votesAbstain,
              currentVoterName:
                voteOpen && voteMode === "nominal" ? nominalQueue.current?.name ?? null : null,
              result: voteOpen ? "open" : liveVoteEval.result,
              vetoedBy: liveVoteEval.vetoedBy,
              autoApprovedUnanimous: liveVoteEval.autoApprovedUnanimous,
              abstentionsExceededHalf: liveVoteEval.abstentionsExceededHalf,
            }
          : null,
      updatedAt: new Date().toISOString(),
    };
  }, [
    committee.slug,
    committee.name,
    committee.acronym,
    committee.engine,
    sessionNumber,
    sessionStatus,
    electronicDevicesAuthorized,
    activeTopicTitle,
    activeTopic?.historical_cutoff,
    phaseLabel,
    currentSpeakerEntry,
    delegationById,
    timerDurationSec,
    timerRemainingSec,
    timerRunning,
    queuedSpeakers,
    quorum,
    activeCaucus,
    voteOpen,
    lastVoteEval,
    voteTitle,
    voteMode,
    voteRound,
    voteMajority,
    liveVoteEval,
    nominalQueue.current?.name,
  ]);

  useEffect(() => {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const ch = new BroadcastChannel(getBroadcastChannelName(committee.slug));
      ch.postMessage(livePayload);
      ch.close();
    }
    if (!configured) return;
    const handle = setTimeout(() => {
      void publishCommitteeLiveStateAction(committee.id, livePayload);
    }, 450);
    return () => clearTimeout(handle);
  }, [configured, committee.id, committee.slug, livePayload]);

  // Acciones de Pase de lista
  const setDelegationRoll = (delegationId: string, status: RollCallStatus) => {
    setAttendance((prev) => {
      const exists = prev.some((a) => a.delegationId === delegationId);
      if (exists) {
        return prev.map((a) => (a.delegationId === delegationId ? { ...a, status } : a));
      }
      return [...prev, { delegationId, status }];
    });
  };

  // Acciones de Lista de Oradores
  const addSpeakerToQueue = (delegationId: string) => {
    const check = canAddSpeaker(speakerEntries, delegationId);
    if (!check.allowed) {
      setAlert({ type: "error", text: check.reason ?? "Delegación duplicada." });
      return;
    }
    const del = delegationById.get(delegationId);
    if (!del || del.standing === "expelled" || del.standing === "out_of_session") {
      setAlert({ type: "error", text: "Esta delegación no puede intervenir por sanción vigente." });
      return;
    }

    const nextPos = speakerEntries.length + 1;
    setSpeakerEntries((prev) => [
      ...prev,
      {
        id: `sp-${Date.now()}-${nextPos}`,
        delegationId,
        position: nextPos,
        status: currentSpeakerEntry ? "queued" : "speaking",
      },
    ]);
    logEvent("Oradores", `${del.name} agregada a la lista de oradores.`);
    setAlert(null);
  };

  const loadAlphabeticalPositioning = () => {
    const presentIds = new Set(
      attendance.filter((a) => a.status !== "absent").map((a) => a.delegationId)
    );
    const ordered = sortDelegationsAlphabetically(
      delegations.filter(
        (d) =>
          presentIds.has(d.id) &&
          d.standing !== "expelled" &&
          d.standing !== "out_of_session"
      )
    );
    const entries: SpeakerEntryRecord[] = ordered.map((d, idx) => ({
      id: `pos-${Date.now()}-${idx}`,
      delegationId: d.id,
      position: idx + 1,
      status: idx === 0 ? "speaking" : "queued",
    }));
    setSpeakerEntries(entries);
    setPhaseLabel("Ronda de Posicionamiento Oficial (orden alfabético)");
    resetSpeakerTimer(isUn ? 120 : 90);
    logEvent(
      "Posicionamiento",
      `Cargadas ${entries.length} delegaciones presentes en orden alfabético.`
    );
    setAlert({ type: "ok", text: `Ronda alfabética cargada (${entries.length} delegaciones).` });
  };

  const advanceToNextSpeaker = (yieldLabel?: string) => {
    if (currentSpeakerEntry) {
      const delName = delegationById.get(currentSpeakerEntry.delegationId)?.name ?? "Delegación";
      if (yieldLabel) {
        logEvent("Ceder tiempo", `${delName} cedió su tiempo restante: ${yieldLabel}.`);
      } else {
        logEvent("Oradores", `${delName} concluyó su intervención.`);
      }
    }

    const nextQueued = queuedSpeakers[0] ?? null;
    setSpeakerEntries((prev) =>
      prev.map((e) => {
        if (currentSpeakerEntry && e.id === currentSpeakerEntry.id) {
          return { ...e, status: "done" };
        }
        if (nextQueued && e.id === nextQueued.id) {
          return { ...e, status: "speaking" };
        }
        return e;
      })
    );
    resetSpeakerTimer();
  };

  // Acciones de Caucus / Debate / Round Robin
  const startCaucusOrDebate = () => {
    if (sessionStatus === "closed") {
      setAlert({
        type: "error",
        text: "La sesión está cerrada; abre una nueva sesión antes de introducir mociones.",
      });
      return;
    }

    if (isUn) {
      const validation = validateUnCaucus({ durationMinutes: caucusMinutes });
      if (!validation.valid) {
        setAlert({ type: "error", text: validation.reason ?? "Duración inválida." });
        return;
      }
      const label = caucusKind === "moderated" ? "Caucus Moderado" : "Caucus Inmoderado";
      setActiveCaucus({
        kind: caucusKind,
        label,
        topic: caucusTopic.trim() || activeTopicTitle,
        initialMinutes: caucusMinutes,
        totalMinutes: caucusMinutes,
        remainingSec: caucusMinutes * 60,
        extended: false,
      });
      setPhaseLabel(`${label} (${caucusMinutes} min)`);
      logEvent(
        "Caucus ONU",
        `Iniciado ${label} de ${caucusMinutes} min: ${caucusTopic || "General"}.`
      );
      setAlert({ type: "ok", text: `${label} abierto (${caucusMinutes} min).` });
      return;
    }

    if (caucusKind === "round_robin") {
      const rr = validateRoundRobin({
        secondsPerSpeaker: roundRobinSec,
        order: roundRobinOrder,
      });
      if (!rr.valid) {
        setAlert({ type: "error", text: rr.reason ?? "Configuración de Round Robin inválida." });
        return;
      }
      setActiveCaucus({
        kind: "round_robin",
        label: `Round Robin (${roundRobinOrder === "alphabetical" ? "Alfabético" : "Sentido horario"})`,
        topic: caucusTopic.trim() || "Respuesta a crisis",
        initialMinutes: Math.ceil(roundRobinSec / 60),
        totalMinutes: Math.ceil(roundRobinSec / 60),
        remainingSec: roundRobinSec,
        extended: false,
      });
      resetSpeakerTimer(roundRobinSec);
      setPhaseLabel(`Round Robin post-crisis · ${roundRobinSec} s por delegación`);
      logEvent(
        "Round Robin",
        `Activado Round Robin (${roundRobinSec} s, orden ${roundRobinOrder === "alphabetical" ? "alfabético" : "horario"}).`
      );
      setAlert({ type: "ok", text: `Round Robin iniciado (${roundRobinSec} s por orador).` });
      return;
    }

    const validation = validatePlenaryDebate({
      durationMinutes: caucusMinutes,
      proposedById: caucusProposerId,
      secondedById: caucusSeconderId,
    });
    if (!validation.valid) {
      setAlert({ type: "error", text: validation.reason ?? "Debate inválido." });
      return;
    }
    const label = caucusKind === "formal_debate" ? "Debate Formal" : "Debate Simple";
    setActiveCaucus({
      kind: caucusKind,
      label,
      topic: caucusTopic.trim() || activeTopicTitle,
      initialMinutes: caucusMinutes,
      totalMinutes: caucusMinutes,
      remainingSec: caucusMinutes * 60,
      extended: false,
    });
    setPhaseLabel(`${label} (${caucusMinutes} min)`);
    logEvent(
      "Debate Plenario",
      `${label} (${caucusMinutes} min) propuesto por ${delegationById.get(caucusProposerId)?.name} y secundado por ${delegationById.get(caucusSeconderId)?.name}.`
    );
    setAlert({ type: "ok", text: `${label} abierto (${caucusMinutes} min).` });
  };

  const extendActiveUnCaucus = () => {
    if (!activeCaucus || !isUn) return;
    const validation = validateUnCaucus({
      durationMinutes: extensionMinutes,
      isExtension: true,
      initialDurationMinutes: activeCaucus.initialMinutes,
      alreadyExtended: activeCaucus.extended,
    });
    if (!validation.valid) {
      setAlert({ type: "error", text: validation.reason ?? "No se puede extender." });
      return;
    }
    setActiveCaucus({
      ...activeCaucus,
      totalMinutes: activeCaucus.totalMinutes + extensionMinutes,
      remainingSec: activeCaucus.remainingSec + extensionMinutes * 60,
      extended: true,
    });
    logEvent("Extensión de Caucus", `Extendido ${extensionMinutes} min (extensión única).`);
    setAlert({ type: "ok", text: `Caucus extendido ${extensionMinutes} min.` });
  };

  // Acciones de Votación
  const startNewVote = (round: 1 | 2 | 3 = 1) => {
    setVoteRound(round);
    setBallots([]);
    setPassedOrder([]);
    setExplanationChecked(false);
    setEconFor(0);
    setEconAgainst(0);
    setEconAbstain(0);
    setLastVoteEval(null);
    setVoteOpen(true);
    setPhaseLabel(
      `Votación ${voteMode === "nominal" ? `Nominal (Ronda ${round})` : "Económica"} · ${voteTitle}`
    );
    logEvent(
      "Votación",
      `Abierta votación ${voteMode === "nominal" ? `nominal ronda ${round}` : "económica"} sobre "${voteTitle}".`
    );
    setAlert(null);
  };

  const castNominalBallot = (choice: BallotChoice) => {
    const voter = nominalQueue.current;
    if (!voter || !voteOpen) return;

    const useExplanation =
      explanationAllowedInRound &&
      (choice === "for" || choice === "against") &&
      explanationChecked;
    const check = validateBallot({
      engine: committee.engine,
      roundNo: voteRound,
      choice,
      explanationRight: useExplanation,
    });
    if (!check.valid) {
      setAlert({ type: "error", text: check.reason ?? "Voto no permitido en esta ronda." });
      return;
    }

    if (choice === "pass") {
      if (passedOrder.includes(voter.id)) {
        setAlert({
          type: "error",
          text: `${voter.name} ya pasó una vez en esta ronda; debe emitir voto definitivo.`,
        });
        return;
      }
      setPassedOrder((prev) => [...prev, voter.id]);
      setBallots((prev) => [
        ...prev.filter((b) => b.delegationId !== voter.id),
        { delegationId: voter.id, choice: "pass" },
      ]);
      logEvent("Votación", `${voter.name} indicó "Pasar" (pasa al final de la ronda).`);
      return;
    }

    setBallots((prev) => [
      ...prev.filter((b) => b.delegationId !== voter.id),
      { delegationId: voter.id, choice, explanationRight: useExplanation },
    ]);
    setExplanationChecked(false);
    logEvent(
      "Votación",
      `${voter.name} votó ${
        choice === "for" ? "A favor" : choice === "against" ? "En contra" : "Abstención"
      }${useExplanation ? " (con derecho a explicación)" : ""}.`
    );
    setAlert(null);
  };

  const closeVoteAndTally = () => {
    setVoteOpen(false);
    setLastVoteEval(liveVoteEval);
    const outcomeText =
      liveVoteEval.result === "vetoed"
        ? `VETADO por ${liveVoteEval.vetoedBy.join(", ")}`
        : liveVoteEval.autoApprovedUnanimous
          ? "APROBADO AUTOMÁTICAMENTE POR UNANIMIDAD (1ª ronda Plenario)"
          : liveVoteEval.result === "approved"
            ? "APROBADO"
            : "RECHAZADO";
    logEvent(
      "Resultado de votación",
      `"${voteTitle}" → ${outcomeText} (A favor: ${liveVoteEval.votesFor}, En contra: ${liveVoteEval.votesAgainst}, Abstenciones: ${liveVoteEval.votesAbstain}).`
    );
    setPhaseLabel(`Resultado: ${outcomeText}`);
  };

  // Registrar sanción por comité
  const recordSanction = (override?: { delegationId: string; kind: SanctionKind; note: string }) => {
    const targetId = override?.delegationId ?? sanctionDelegationId;
    const kind = override?.kind ?? sanctionKind;
    const note = (override?.note ?? sanctionNote).trim();
    if (!targetId) return;
    const del = delegationById.get(targetId);
    if (!del) return;

    const newRecord: SanctionRecord = {
      id: `sanc-${Date.now()}`,
      delegationId: targetId,
      kind,
      note,
    };
    const nextList = [...sanctions, newRecord];
    setSanctions(nextList);

    const summary = evaluateDelegationSanctions({
      engine: committee.engine,
      sanctions: nextList.filter((s) => s.delegationId === targetId),
    });

    logEvent(
      "Sanción",
      `${del.name}: ${
        kind === "warning_call"
          ? "Llamada de atención"
          : kind === "direct_admonition"
            ? "Amonestación directa"
            : "Amonestación"
      }${note ? ` (${note})` : ""} → ${summary.summary}.`
    );
    if (!override) setSanctionNote("");
    setAlert({ type: "ok", text: `${del.name} · ${summary.summary}` });
  };

  // Gestión de tópicos por la Mesa (máximo 3)
  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (topics.length >= MAX_COMMITTEE_TOPICS) {
      setAlert({
        type: "error",
        text: `Este comité ya tiene el máximo permitido de ${MAX_COMMITTEE_TOPICS} tópicos.`,
      });
      return;
    }
    if (newTopicTitle.trim().length < 3) {
      setAlert({ type: "error", text: "Escribe un título de al menos 3 caracteres." });
      return;
    }

    if (!configured) {
      const localTopic: CommitteeTopicDTO = {
        id: `topic-${Date.now()}`,
        position: topics.length + 1,
        title: newTopicTitle.trim(),
        description: newTopicDesc.trim(),
        historical_cutoff: newTopicCutoff || null,
        is_current: topics.length === 0,
      };
      setTopics((prev) => [...prev, localTopic]);
      if (!activeTopicId) setActiveTopicId(localTopic.id);
      setNewTopicTitle("");
      setNewTopicDesc("");
      setNewTopicCutoff("");
      logEvent("Agenda", `Agregado Tópico ${localTopic.position}: "${localTopic.title}".`);
      setAlert({ type: "ok", text: `Tópico ${localTopic.position} agregado.` });
      return;
    }

    startTopicTransition(async () => {
      const fd = new FormData();
      fd.set("committeeId", committee.id);
      fd.set("committeeSlug", committee.slug);
      fd.set("title", newTopicTitle.trim());
      fd.set("description", newTopicDesc.trim());
      fd.set("historicalCutoff", newTopicCutoff);
      const res = await addCommitteeTopicAction(fd);
      if (res.ok && res.topic) {
        setTopics((prev) => [...prev, res.topic!]);
        if (!activeTopicId) setActiveTopicId(res.topic.id);
        setNewTopicTitle("");
        setNewTopicDesc("");
        setNewTopicCutoff("");
        logEvent("Agenda", `Agregado Tópico ${res.topic.position}: "${res.topic.title}".`);
        setAlert({ type: "ok", text: res.message ?? "Tópico agregado." });
      } else {
        setAlert({ type: "error", text: res.error ?? "No se pudo agregar el tópico." });
      }
    });
  };

  const handleDeleteTopic = (topicId: string) => {
    if (!configured) {
      setTopics((prev) =>
        prev.filter((t) => t.id !== topicId).map((t, idx) => ({ ...t, position: idx + 1 }))
      );
      if (activeTopicId === topicId) setActiveTopicId("");
      setAlert({ type: "ok", text: "Tópico eliminado." });
      return;
    }
    startTopicTransition(async () => {
      const res = await deleteCommitteeTopicAction({
        topicId,
        committeeId: committee.id,
        committeeSlug: committee.slug,
      });
      if (res.ok) {
        setTopics((prev) => prev.filter((t) => t.id !== topicId));
        if (activeTopicId === topicId) setActiveTopicId("");
        setAlert({ type: "ok", text: "Tópico eliminado." });
      } else {
        setAlert({ type: "error", text: res.error ?? "No se pudo eliminar el tópico." });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabecera de la Consola de Mesa en marino institucional */}
      <header className="rounded-[24px] bg-marino p-6 text-crema shadow-[0_20px_50px_rgba(17,34,66,0.22)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/mun/${committee.slug}`}
                className="text-xs text-crema/65 hover:text-crema"
              >
                ← Vista Delegado
              </Link>
              <span className="text-crema/30">/</span>
              <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                Consola Mesa · {isUn ? "Motor ONU" : "Motor Plenario"}
                {vetoEnabled ? " · Veto activo" : ""}
              </span>
              <span className="text-xs text-crema/70">
                Sesión {sessionNumber} ·{" "}
                {sessionStatus === "open"
                  ? "Abierta"
                  : sessionStatus === "suspended"
                    ? "Pospuesta"
                    : "Cerrada"}
              </span>
              {activeTopic?.historical_cutoff ? (
                <span className="rounded-full border border-dorado/35 px-2.5 py-0.5 text-[10px] font-semibold text-dorado">
                  Corte histórico: {activeTopic.historical_cutoff}
                </span>
              ) : null}
            </div>
            <h1 className="mt-2 text-2xl font-light uppercase tracking-[0.05em] text-crema sm:text-3xl">
              {committee.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !electronicDevicesAuthorized;
                setElectronicDevicesAuthorized(next);
                logEvent(
                  "Dispositivos electrónicos",
                  next
                    ? "Mesa autorizó uso de laptops/tablets exclusivamente para redacción de resolutivos."
                    : "Mesa revocó el permiso de dispositivos electrónicos (prohibidos en debate)."
                );
              }}
              className={`cursor-pointer rounded-[12px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                electronicDevicesAuthorized
                  ? "border-dorado bg-dorado/20 text-dorado"
                  : "border-crema/20 text-crema/80 hover:bg-crema/10"
              }`}
            >
              Dispositivos: {electronicDevicesAuthorized ? "Autorizados (redacción)" : "Prohibidos"}
            </button>
            <Link
              href={`/mun/${committee.slug}/proyeccion`}
              target="_blank"
              className="rounded-[12px] bg-dorado px-4 py-2.5 text-xs font-semibold text-marino hover:bg-[#d1ae68]"
            >
              Abrir Proyección ↗
            </Link>
          </div>
        </div>

        {/* Barra de métricas vivas (Quórum y Mayorías) */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="glass-on-navy rounded-[14px] p-3.5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-crema/65">Quórum</p>
            <p className="tabular-nums mt-1 text-xl font-medium">
              {quorum.presentTotal} / {quorum.quorumRequired}
            </p>
            <p
              className={`text-[11px] ${quorum.hasQuorum ? "text-dorado" : "text-ladrillo-suave"}`}
            >
              {quorum.hasQuorum ? "Alcanzado" : `Faltan ${quorum.missingForQuorum}`}
            </p>
          </div>
          <div className="glass-on-navy rounded-[14px] p-3.5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-crema/65">Con voto</p>
            <p className="tabular-nums mt-1 text-xl font-medium">{quorum.presentVoting}</p>
            <p className="text-[11px] text-crema/60">Solo presentes: {quorum.presentOnly}</p>
          </div>
          <div className="glass-on-navy rounded-[14px] p-3.5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-crema/65">Mayoría Simple</p>
            <p className="mt-1 text-sm font-medium text-dorado">A favor &gt; En contra</p>
            <p className="text-[11px] text-crema/60">Sin abstenciones</p>
          </div>
          <div className="glass-on-navy rounded-[14px] p-3.5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-crema/65">Calificada (2/3)</p>
            <p className="tabular-nums mt-1 text-xl font-medium text-dorado">
              {quorum.qualifiedTwoThirds}
            </p>
            <p className="text-[11px] text-crema/60">Abstenciones cuentan</p>
          </div>
          <div className="glass-on-navy rounded-[14px] p-3.5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-crema/65">
              Absoluta (50%+1)
            </p>
            <p className="tabular-nums mt-1 text-xl font-medium">{quorum.absoluteHalfPlusOne}</p>
            <p className="text-[11px] text-crema/60">
              {isUn ? "Base: con voto" : "Base: total comité"}
            </p>
          </div>
        </div>

        {/* Pestañas */}
        <nav
          className="mt-6 flex flex-wrap gap-2 border-t border-crema/12 pt-4"
          aria-label="Secciones de la consola"
        >
          {(
            [
              ["debate", "Debate y Oradores"],
              ["votacion", "Votación"],
              ["documentos", isUn ? "Documentos, Notas y Enmiendas" : "Escritura, Resolución y Notas"],
              ["sanciones", "Sanciones y Bitácora"],
              ["config", `Tópicos (${topics.length}/3) y Sesión`],
            ] as [MesaTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                tab === key
                  ? "bg-dorado font-semibold text-marino"
                  : "text-crema/80 hover:bg-crema/10 hover:text-crema"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {alert ? (
        <div
          className={`rounded-[14px] border px-4 py-3 text-sm ${
            alert.type === "error"
              ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
              : "border-marino/20 bg-crema-elevada text-marino"
          }`}
        >
          {alert.text}
        </div>
      ) : null}

      {/* ============================================================
          TAB 1: DEBATE, PASE DE LISTA, ORADORES, CAUCUS Y PUNTOS
      ============================================================ */}
      {tab === "debate" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {/* Orador actual y cronómetro */}
            <section className="rounded-[22px] bg-marino p-6 text-crema space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                    En uso de la palabra
                  </p>
                  <h2 className="mt-1 text-2xl font-light uppercase tracking-[0.04em]">
                    {currentSpeakerEntry
                      ? delegationById.get(currentSpeakerEntry.delegationId)?.name
                      : "Sin orador activo"}
                  </h2>
                </div>
                <span
                  className={`tabular-nums text-5xl font-light ${
                    timerRemainingSec > 0 && timerRemainingSec <= 15
                      ? "text-ladrillo-suave"
                      : "text-crema"
                  }`}
                >
                  {formatClock(timerRemainingSec)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" onClick={toggleSpeakerTimer}>
                  {timerRunning ? "Pausar" : "Iniciar reloj"}
                </Button>
                <Button type="button" variant="glass" size="sm" onClick={() => resetSpeakerTimer()}>
                  Reiniciar
                </Button>
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => advanceToNextSpeaker()}
                >
                  Siguiente orador →
                </Button>
                <div className="ml-auto flex gap-1.5">
                  {[30, 60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => resetSpeakerTimer(sec)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] tabular-nums ${
                        timerDurationSec === sec
                          ? "bg-dorado font-semibold text-marino"
                          : "border border-crema/20 text-crema/75 hover:bg-crema/10"
                      }`}
                    >
                      {formatClock(sec)}
                    </button>
                  ))}
                </div>
              </div>

              {isUn && currentSpeakerEntry ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-crema/12 pt-4">
                  <span className="text-[11px] uppercase tracking-[0.1em] text-crema/60">
                    Ceder tiempo restante:
                  </span>
                  {UN_YIELD_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => advanceToNextSpeaker(opt.label)}
                      className="cursor-pointer rounded-full border border-crema/20 px-3 py-1 text-xs text-crema hover:bg-crema/10"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            {/* Lista de oradores */}
            <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                    Lista de Oradores {speakerListSuspended ? "(Suspendida)" : "(Abierta)"}
                  </h3>
                  <p className="text-xs text-marino/65">
                    {isUn
                      ? "Regla ONU: límite 2:00, sin delegaciones duplicadas activas; nunca se cierra, solo se suspende."
                      : "Orden alfabético de posicionamientos e intervenciones en debate formal."}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadAlphabeticalPositioning}
                  >
                    Posicionamientos (A–Z)
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const next = !speakerListSuspended;
                      setSpeakerListSuspended(next);
                      logEvent(
                        "Lista de oradores",
                        next ? "Lista de oradores suspendida." : "Lista de oradores reanudada."
                      );
                    }}
                  >
                    {speakerListSuspended ? "Reanudar lista" : "Suspender lista"}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Select
                  value={selectedAddSpeakerId}
                  onChange={(e) => setSelectedAddSpeakerId(e.target.value)}
                  className="min-w-[220px] flex-1"
                  disabled={speakerListSuspended}
                >
                  {delegations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  disabled={speakerListSuspended}
                  onClick={() => addSpeakerToQueue(selectedAddSpeakerId)}
                >
                  + Agregar orador
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {queuedSpeakers.length === 0 ? (
                  <p className="text-xs text-marino/60">No hay oradores en espera.</p>
                ) : (
                  queuedSpeakers.map((entry, idx) => (
                    <span
                      key={entry.id}
                      className="inline-flex items-center gap-2 rounded-full border border-marino/20 bg-crema px-3.5 py-1.5 text-xs text-marino"
                    >
                      <strong className="tabular-nums">{idx + 1}.</strong>
                      {delegationById.get(entry.delegationId)?.name}
                      <button
                        type="button"
                        onClick={() =>
                          setSpeakerEntries((prev) => prev.filter((e) => e.id !== entry.id))
                        }
                        className="cursor-pointer text-marino/45 hover:text-ladrillo"
                        aria-label="Quitar de la lista"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </section>

            {/* Caucus ONU o Debates Plenario + Round Robin */}
            <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                  {isUn
                    ? "Caucus Moderado e Inmoderado (5–25 min)"
                    : "Debate Formal / Simple (10–25 min) y Round Robin"}
                </h3>
                {activeCaucus ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      logEvent("Cierre", `Finalizado ${activeCaucus.label}.`);
                      setActiveCaucus(null);
                      setPhaseLabel(isUn ? "Lista de Oradores · Protocolo ONU" : "Debate en Pleno");
                    }}
                  >
                    Cerrar {activeCaucus.label}
                  </Button>
                ) : null}
              </div>

              {activeCaucus ? (
                <div className="rounded-[16px] bg-marino p-4 text-crema space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                        {activeCaucus.label} · {activeCaucus.totalMinutes} min totales
                      </p>
                      <p className="text-sm">{activeCaucus.topic}</p>
                    </div>
                    {isUn && !activeCaucus.extended ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, activeCaucus.initialMinutes - 1)}
                          value={extensionMinutes}
                          onChange={(e) => setExtensionMinutes(Number(e.target.value) || 1)}
                          className="w-16 rounded-[8px] border border-crema/25 bg-marino-elevado px-2 py-1 text-xs text-crema"
                        />
                        <Button type="button" size="sm" onClick={extendActiveUnCaucus}>
                          Extender (1 vez)
                        </Button>
                      </div>
                    ) : isUn ? (
                      <span className="text-xs text-crema/65">
                        Extensión única ya utilizada (sin extensión de extensión)
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <Select
                  value={caucusKind}
                  onChange={(e) => setCaucusKind(e.target.value as ActiveCaucusState["kind"])}
                  className="sm:col-span-5"
                >
                  {isUn ? (
                    <>
                      <option value="moderated">Caucus Moderado (5–25 min)</option>
                      <option value="unmoderated">Caucus Inmoderado (5–25 min)</option>
                    </>
                  ) : (
                    <>
                      <option value="formal_debate">Debate Formal (10–25 min)</option>
                      <option value="simple_debate">Debate Simple (10–25 min)</option>
                      <option value="round_robin">Round Robin post-crisis (máx 1:30)</option>
                    </>
                  )}
                </Select>

                <Input
                  value={caucusTopic}
                  onChange={(e) => setCaucusTopic(e.target.value)}
                  placeholder="Subtópico o motivo de la moción"
                  className="sm:col-span-5"
                />

                {caucusKind === "round_robin" ? (
                  <Input
                    type="number"
                    min={15}
                    max={90}
                    value={roundRobinSec}
                    onChange={(e) => setRoundRobinSec(Number(e.target.value) || 60)}
                    placeholder="Segundos"
                    className="sm:col-span-2"
                  />
                ) : (
                  <Input
                    type="number"
                    min={isUn ? 5 : 10}
                    max={25}
                    value={caucusMinutes}
                    onChange={(e) => setCaucusMinutes(Number(e.target.value) || 10)}
                    placeholder="Min"
                    className="sm:col-span-2"
                  />
                )}

                {!isUn && caucusKind === "round_robin" ? (
                  <Select
                    value={roundRobinOrder}
                    onChange={(e) =>
                      setRoundRobinOrder(e.target.value as "alphabetical" | "clockwise")
                    }
                    className="sm:col-span-6"
                  >
                    <option value="alphabetical">Orden alfabético</option>
                    <option value="clockwise">Sentido horario</option>
                  </Select>
                ) : null}

                {!isUn && caucusKind !== "round_robin" ? (
                  <>
                    <Select
                      value={caucusProposerId}
                      onChange={(e) => setCaucusProposerId(e.target.value)}
                      className="sm:col-span-6"
                    >
                      {delegations.map((d) => (
                        <option key={d.id} value={d.id}>
                          Propone: {d.name}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={caucusSeconderId}
                      onChange={(e) => setCaucusSeconderId(e.target.value)}
                      className="sm:col-span-6"
                    >
                      {delegations.map((d) => (
                        <option key={d.id} value={d.id}>
                          Secunda: {d.name}
                        </option>
                      ))}
                    </Select>
                  </>
                ) : null}

                <div className="sm:col-span-12 flex justify-end">
                  <Button type="button" variant="secondary" onClick={startCaucusOrDebate}>
                    Iniciar{" "}
                    {caucusKind === "round_robin" ? "Round Robin" : isUn ? "Caucus" : "Debate"}
                  </Button>
                </div>
              </div>
            </section>

            {/* Puntos, Derechos, Sesión Extraordinaria (ambos motores) y Control de Sesión */}
            <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                Puntos, Derechos y Mociones de Procedimiento
              </h3>
              <div className="flex flex-wrap gap-2">
                {(isUn ? UN_POINTS : PLENARY_POINTS).map((pt) => (
                  <Button
                    key={pt.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      logEvent("Punto", `${pt.label} atendido por la Mesa.`);
                      setAlert({ type: "ok", text: `${pt.label} registrado en bitácora.` });
                    }}
                  >
                    {pt.label}
                  </Button>
                ))}
                {isUn ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      logEvent(
                        "Derecho a Réplica",
                        "Derecho a Réplica aprobado vía nota diplomática (se solicita disculpa formal, pública y honesta)."
                      );
                      setAlert({ type: "ok", text: "Derecho a Réplica registrado." });
                    }}
                  >
                    Derecho a Réplica
                  </Button>
                ) : (
                  PLENARY_RIGHTS.map((r) => (
                    <Button
                      key={r.key}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        logEvent("Derecho", `${r.label} concedido en Pleno.`);
                        setAlert({ type: "ok", text: `${r.label} registrado.` });
                      }}
                    >
                      {r.label}
                    </Button>
                  ))
                )}
              </div>

              {/* Sesión extraordinaria de 2 preguntas (ONU p. 8 y Plenario Art. 1.3) */}
              <div className="flex flex-wrap items-center gap-2.5 border-t border-marino/10 pt-3">
                <span className="text-xs font-medium text-marino">
                  Sesión Extraordinaria (1–2 preguntas dirigidas
                  {isUn ? " + 1 subsecuente c/u" : ""}):
                </span>
                <Select
                  value={extraordinaryTargetId}
                  onChange={(e) => setExtraordinaryTargetId(e.target.value)}
                  className="max-w-[210px] !py-1.5 !text-xs"
                >
                  {delegations.map((d) => (
                    <option key={d.id} value={d.id}>
                      Dirigida a: {d.name}
                    </option>
                  ))}
                </Select>
                <input
                  type="number"
                  min={1}
                  max={2}
                  value={extraordinaryQuestions}
                  onChange={(e) => setExtraordinaryQuestions(Number(e.target.value) || 1)}
                  className="w-14 rounded-[10px] border border-marino/20 bg-crema px-2.5 py-1.5 text-xs text-marino"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const v = validateExtraordinaryQuestions(extraordinaryQuestions);
                    if (!v.valid) {
                      setAlert({ type: "error", text: v.reason ?? "Inválido" });
                      return;
                    }
                    const targetName =
                      delegationById.get(extraordinaryTargetId)?.name ?? "Orador";
                    logEvent(
                      "Sesión Extraordinaria",
                      `Sesión extraordinaria de ${extraordinaryQuestions} pregunta(s) dirigida(s) a ${targetName}${isUn ? " (con subsecuente; sujeto a aceptación del orador)" : ""}.`
                    );
                    setPhaseLabel(
                      `Sesión Extraordinaria (${extraordinaryQuestions} preguntas a ${targetName})`
                    );
                  }}
                >
                  Abrir Extraordinaria
                </Button>
              </div>

              {/* Control oficial de apertura / posposición / cierre de sesión */}
              <div className="flex flex-wrap items-center gap-2 border-t border-marino/10 pt-3">
                <Button
                  type="button"
                  variant={sessionStatus === "open" ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSessionStatus("open");
                    setPhaseLabel(
                      isUn ? "Sesión abierta · Protocolo ONU" : "Sesión inaugurada · Plenario"
                    );
                    logEvent("Sesión", `Sesión ${sessionNumber} declarada abierta.`);
                  }}
                >
                  Abrir sesión
                </Button>
                {!isUn ? (
                  <Button
                    type="button"
                    variant={sessionStatus === "suspended" ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => {
                      setSessionStatus("suspended");
                      setPhaseLabel("Sesión pospuesta · Espacio no protocolario");
                      logEvent("Moción Plenario", "Moción para posponer sesión aprobada.");
                    }}
                  >
                    Posponer sesión
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant={sessionStatus === "closed" ? "danger" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSessionStatus("closed");
                    setActiveCaucus(null);
                    setPhaseLabel(`Sesión ${sessionNumber} cerrada oficialmente`);
                    logEvent(
                      "Cierre de sesión",
                      `Sesión ${sessionNumber} concluida oficialmente (no se admiten más mociones ni puntos).`
                    );
                  }}
                >
                  Cerrar sesión
                </Button>
                {isUn ? (
                  <span className="ml-auto text-[11px] text-marino/60">
                    {UN_PROCEDURAL_MOTIONS.length} mociones ONU · {PLENARY_MOTIONS.length > 0 ? "Foro abierto" : ""}
                  </span>
                ) : null}
              </div>

              {/* Punto de Evidencia (ONU p. 8: plazo de 1 sesión o amonestación) */}
              {isUn ? (
                <div className="space-y-2.5 border-t border-marino/10 pt-3">
                  <p className="text-xs font-semibold text-marino">
                    Seguimiento de Punto de Evidencia (plazo: 1 sesión para presentar fuente)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Select
                      value={evidenceTargetId}
                      onChange={(e) => setEvidenceTargetId(e.target.value)}
                      className="max-w-[200px] !py-1.5 !text-xs"
                    >
                      {delegations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={evidenceClaim}
                      onChange={(e) => setEvidenceClaim(e.target.value)}
                      placeholder="Dato o cifra cuestionada"
                      className="flex-1 !py-1.5 !text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const del = delegationById.get(evidenceTargetId);
                        if (!del || !evidenceClaim.trim()) return;
                        setEvidenceChallenges((prev) => [
                          {
                            id: `ev-${Date.now()}`,
                            delegationId: del.id,
                            delegationName: del.name,
                            claim: evidenceClaim.trim(),
                            sessionRaised: sessionNumber,
                            status: "pending",
                          },
                          ...prev,
                        ]);
                        logEvent(
                          "Punto de Evidencia",
                          `Solicitada fuente a ${del.name} por "${evidenceClaim.trim()}" (plazo: 1 sesión).`
                        );
                        setEvidenceClaim("");
                      }}
                    >
                      Registrar requerimiento
                    </Button>
                  </div>

                  {evidenceChallenges.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-marino/15 bg-crema px-3 py-2 text-xs"
                    >
                      <div>
                        <strong>{ev.delegationName}</strong> (Sesión {ev.sessionRaised}):{" "}
                        {ev.claim}
                      </div>
                      {ev.status === "pending" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEvidenceChallenges((prev) =>
                                prev.map((x) =>
                                  x.id === ev.id ? { ...x, status: "verified" } : x
                                )
                              );
                              logEvent(
                                "Punto de Evidencia",
                                `${ev.delegationName} comprobó su fuente satisfactoriamente.`
                              );
                            }}
                          >
                            Fuente comprobada ✓
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setEvidenceChallenges((prev) =>
                                prev.map((x) =>
                                  x.id === ev.id ? { ...x, status: "sanctioned" } : x
                                )
                              );
                              recordSanction({
                                delegationId: ev.delegationId,
                                kind: "admonition",
                                note: `No acreditó fuente de Punto de Evidencia: ${ev.claim}`,
                              });
                            }}
                          >
                            Sin fuente → Amonestar
                          </Button>
                        </div>
                      ) : (
                        <span className="font-semibold text-marino/70">
                          {ev.status === "verified" ? "✓ Fuente válida" : "Amonestada"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          </div>

          {/* Columna derecha (5 cols): Pase de Lista en vivo */}
          <aside className="rounded-[22px] border border-marino/12 bg-crema-elevada p-5 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                  Pase de lista ({delegations.length})
                </h3>
                <p className="text-xs text-marino/65">Recalcula quórum y mayorías al instante.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttendance(buildDefaultAttendance(delegations))}
              >
                Todos presentes
              </Button>
            </div>

            <div className="max-h-[720px] divide-y divide-marino/10 overflow-y-auto pr-1">
              {delegations.map((del) => {
                const status =
                  attendance.find((a) => a.delegationId === del.id)?.status ?? "absent";
                const isObserver =
                  del.delegationType === "observer" || del.standing === "observer_temp";
                const lockedOut =
                  del.standing === "expelled" || del.standing === "out_of_session";

                return (
                  <div key={del.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-marino">{del.name}</p>
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          {del.delegationType === "veto" ? (
                            <span className="rounded bg-marino px-1.5 py-0.5 font-semibold text-dorado">
                              VETO
                            </span>
                          ) : null}
                          {isObserver ? (
                            <span className="rounded border border-marino/30 px-1.5 py-0.5 text-marino/75">
                              Observador
                            </span>
                          ) : null}
                          {del.awardIneligible ? (
                            <span className="rounded bg-ladrillo/15 px-1.5 py-0.5 font-medium text-ladrillo">
                              Sin premio
                            </span>
                          ) : null}
                          {lockedOut ? (
                            <span className="rounded bg-ladrillo px-1.5 py-0.5 text-crema">
                              {del.standing === "expelled" ? "Expulsado" : "Fuera de sesión"}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ["present_voting", isUn ? "Pres. c/voto" : "Pres. y vot."],
                          ["present", isUn ? "Presente" : "Solo pres."],
                          ["absent", "Ausente"],
                        ] as [RollCallStatus, string][]
                      ).map(([st, lbl]) => {
                        const disabledOpt =
                          lockedOut || (st === "present_voting" && isObserver);
                        const active = status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={disabledOpt}
                            onClick={() => setDelegationRoll(del.id, st)}
                            className={`cursor-pointer rounded-[8px] border px-2 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-35 ${
                              active
                                ? st === "absent"
                                  ? "border-ladrillo bg-ladrillo text-crema"
                                  : st === "present_voting"
                                    ? "border-marino bg-marino text-dorado"
                                    : "border-marino bg-marino/15 text-marino"
                                : "border-marino/15 bg-crema text-marino/70 hover:border-marino/40"
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      ) : null}

      {/* ============================================================
          TAB 2: VOTACIÓN (ECONÓMICA Y NOMINAL 3 RONDAS)
      ============================================================ */}
      {tab === "votacion" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-5 lg:col-span-7">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Configuración de votación
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                value={voteTitle}
                onChange={(e) => setVoteTitle(e.target.value)}
                placeholder="Asunto a votar"
                className="sm:col-span-2"
              />
              <Select
                value={voteSubject}
                onChange={(e) => setVoteSubject(e.target.value as VoteSubjectType)}
              >
                <option value="resolution">Documento / Resolución oficial</option>
                <option value="amendment">Enmienda</option>
                <option value="motion">Moción de procedimiento</option>
              </Select>
              <Select
                value={voteMajority}
                onChange={(e) => setVoteMajority(e.target.value as MajorityKind)}
              >
                <option value="simple">Mayoría Simple (A favor &gt; En contra)</option>
                <option value="qualified">Mayoría Calificada (2/3 · abst. cuentan)</option>
                <option value="absolute">Mayoría Absoluta (50%+1 · abst. cuentan)</option>
              </Select>
              <Select
                value={voteMode}
                onChange={(e) => setVoteMode(e.target.value as VoteMode)}
              >
                <option value="nominal">Votación Nominal (orden alfabético · 3 rondas)</option>
                {!isUn ? (
                  <option value="economic">Votación Económica (mano alzada)</option>
                ) : null}
              </Select>
              <Select
                value={String(voteRound)}
                onChange={(e) => setVoteRound(Number(e.target.value) as 1 | 2 | 3)}
              >
                <option value="1">Ronda 1 (con Derecho a Explicación)</option>
                <option value="2">
                  {isUn
                    ? "Ronda 2 (sin Derecho a Explicación)"
                    : "Ronda 2 (Plenario: con Derecho a Explicación)"}
                </option>
                <option value="3">
                  Ronda 3 · Reconsideración (solo A favor / En contra, sin observadores)
                </option>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button type="button" onClick={() => startNewVote(voteRound)}>
                Abrir votación (Ronda {voteRound})
              </Button>
              {voteOpen ? (
                <Button type="button" variant="secondary" onClick={closeVoteAndTally}>
                  Cerrar y dictaminar resultado
                </Button>
              ) : null}
              {!voteOpen && lastVoteEval && voteMode === "nominal" && voteRound < 3 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => startNewVote((voteRound + 1) as 2 | 3)}
                >
                  Pasar a Ronda {voteRound + 1} →
                </Button>
              ) : null}
            </div>

            {voteOpen && voteMode === "nominal" ? (
              <div className="rounded-[20px] bg-marino p-6 text-crema space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-[0.12em] text-dorado">
                    Captura alfabética · Ronda {voteRound}
                  </span>
                  <span className="tabular-nums text-crema/70">
                    {nominalQueue.completedCount} / {nominalQueue.totalCount} emitidos
                  </span>
                </div>

                {nominalQueue.current ? (
                  <>
                    <div>
                      <p className="text-xs text-crema/60">Delegación en turno:</p>
                      <p className="mt-1 text-2xl font-light uppercase tracking-[0.04em]">
                        {nominalQueue.current.name}
                      </p>
                      {nominalQueue.current.delegationType === "veto" && vetoEnabled ? (
                        <p className="mt-1 text-xs text-dorado">
                          Miembro permanente con derecho a veto en resoluciones/enmiendas.
                        </p>
                      ) : null}
                    </div>

                    {explanationAllowedInRound ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-crema/85">
                        <input
                          type="checkbox"
                          checked={explanationChecked}
                          onChange={(e) => setExplanationChecked(e.target.checked)}
                        />
                        Con derecho a explicación (solo aplica a A favor / En contra)
                      </label>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => castNominalBallot("for")}
                        className="cursor-pointer rounded-[12px] bg-dorado px-3 py-3 text-xs font-bold uppercase tracking-[0.08em] text-marino hover:bg-[#d1ae68]"
                      >
                        ✓ A favor
                      </button>
                      <button
                        type="button"
                        onClick={() => castNominalBallot("against")}
                        className="cursor-pointer rounded-[12px] border-2 border-crema/60 bg-marino-elevado px-3 py-3 text-xs font-bold uppercase tracking-[0.08em] text-crema hover:bg-crema/10"
                      >
                        ✕ En contra
                      </button>
                      <button
                        type="button"
                        disabled={voteRound === 3}
                        onClick={() => castNominalBallot("abstain")}
                        className="cursor-pointer rounded-[12px] border border-dashed border-crema/40 px-3 py-3 text-xs font-medium uppercase tracking-[0.08em] text-crema/85 hover:bg-crema/10 disabled:opacity-30"
                      >
                        ○ Abstención
                      </button>
                      <button
                        type="button"
                        disabled={
                          voteRound === 3 || passedOrder.includes(nominalQueue.current.id)
                        }
                        onClick={() => castNominalBallot("pass")}
                        className="cursor-pointer rounded-[12px] border border-crema/20 px-3 py-3 text-xs font-medium uppercase tracking-[0.08em] text-crema/75 hover:bg-crema/10 disabled:opacity-30"
                      >
                        ↷ Pasar
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-dorado">
                    Todas las delegaciones elegibles han emitido su voto. Haz clic en &ldquo;Cerrar y
                    dictaminar resultado&rdquo;.
                  </p>
                )}
              </div>
            ) : null}

            {voteOpen && voteMode === "economic" ? (
              <div className="rounded-[20px] bg-marino p-6 text-crema space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-dorado">
                  Captura rápida · Votación Económica (Elegibles: {eligibleVoters.length})
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-xs text-dorado">✓ A favor</span>
                    <input
                      type="number"
                      min={0}
                      max={eligibleVoters.length}
                      value={econFor}
                      onChange={(e) => setEconFor(Number(e.target.value) || 0)}
                      className="tabular-nums w-full rounded-[10px] border border-crema/25 bg-marino-elevado px-3 py-2 text-lg text-crema"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-crema">✕ En contra</span>
                    <input
                      type="number"
                      min={0}
                      max={eligibleVoters.length}
                      value={econAgainst}
                      onChange={(e) => setEconAgainst(Number(e.target.value) || 0)}
                      className="tabular-nums w-full rounded-[10px] border border-crema/25 bg-marino-elevado px-3 py-2 text-lg text-crema"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-crema/75">○ Abstenciones</span>
                    <input
                      type="number"
                      min={0}
                      max={eligibleVoters.length}
                      value={econAbstain}
                      onChange={(e) => setEconAbstain(Number(e.target.value) || 0)}
                      className="tabular-nums w-full rounded-[10px] border border-crema/25 bg-marino-elevado px-3 py-2 text-lg text-crema"
                    />
                  </label>
                </div>
              </div>
            ) : null}
          </section>

          <aside className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-5 lg:col-span-5">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Cómputo en tiempo real
            </h3>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-[14px] bg-dorado p-3 text-marino">
                <p className="text-[10px] font-bold uppercase">✓ A favor</p>
                <p className="tabular-nums mt-1 text-3xl font-semibold">{liveVoteEval.votesFor}</p>
              </div>
              <div className="rounded-[14px] border-2 border-marino bg-crema p-3 text-marino">
                <p className="text-[10px] font-bold uppercase">✕ En contra</p>
                <p className="tabular-nums mt-1 text-3xl font-semibold">
                  {liveVoteEval.votesAgainst}
                </p>
              </div>
              <div className="rounded-[14px] border border-dashed border-marino/40 bg-crema p-3 text-marino/80">
                <p className="text-[10px] font-semibold uppercase">○ Abst.</p>
                <p className="tabular-nums mt-1 text-3xl font-light">{liveVoteEval.votesAbstain}</p>
              </div>
            </div>

            {liveVoteEval.abstentionsExceededHalf ? (
              <div className="rounded-[12px] border border-ladrillo/40 bg-ladrillo/10 px-3.5 py-2.5 text-xs text-ladrillo">
                Aviso Protocolo ONU (p. 6): las abstenciones superan el 50% de los posibles votos.
              </div>
            ) : null}

            <div className="rounded-[14px] bg-marino p-4 text-xs text-crema space-y-1.5">
              <p>
                Elegibles en esta votación:{" "}
                <strong className="tabular-nums">{liveVoteEval.eligibleCount}</strong>
              </p>
              <p>
                Umbral requerido:{" "}
                <strong className="text-dorado">
                  {liveVoteEval.thresholdRequired !== null
                    ? `${liveVoteEval.thresholdRequired} votos a favor`
                    : "A favor > En contra"}
                </strong>
              </p>
              <p className="pt-1 font-semibold uppercase tracking-[0.1em] text-dorado">
                Proyección:{" "}
                {liveVoteEval.vetoed
                  ? `Vetado por ${liveVoteEval.vetoedBy.join(", ")}`
                  : liveVoteEval.autoApprovedUnanimous
                    ? "Aprobado automático por unanimidad (1ª ronda)"
                    : liveVoteEval.passed
                      ? "Aprobado"
                      : "Rechazado"}
              </p>
            </div>

            {ballots.length > 0 ? (
              <div className="max-h-[300px] space-y-1.5 overflow-y-auto">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/60">
                  Boletas nominales capturadas
                </p>
                {ballots.map((b) => (
                  <div
                    key={b.delegationId}
                    className="flex items-center justify-between rounded-[10px] border border-marino/10 bg-crema px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-marino">
                      {delegationById.get(b.delegationId)?.name}
                    </span>
                    <span className="text-marino/75">
                      {b.choice === "for"
                        ? "✓ A favor"
                        : b.choice === "against"
                          ? "✕ En contra"
                          : b.choice === "abstain"
                            ? "○ Abstención"
                            : "↷ Pasó"}
                      {b.explanationRight ? " · c/Explicación" : ""}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}

      {/* ============================================================
          TAB 3: FLUJO DOCUMENTAL (ONU O PLENARIO) + NOTAS DIPLOMÁTICAS
      ============================================================ */}
      {tab === "documentos" ? (
        <div className="space-y-6">
          {isUn ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-3 rounded-[20px] border border-marino/12 bg-crema-elevada p-5">
                <Input
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="Título de nueva Hoja de Trabajo o Anteproyecto"
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (!newDocTitle.trim()) return;
                    setResolutions((prev) => [
                      {
                        id: `res-${Date.now()}`,
                        title: newDocTitle.trim(),
                        stage: "possible_working_paper",
                        endorsersCount: 0,
                        sponsorsCount: 0,
                        signatoriesCount: 0,
                        amendmentSupporters: 0,
                      },
                      ...prev,
                    ]);
                    logEvent(
                      "Documentos ONU",
                      `Registrado "${newDocTitle.trim()}" como Posible Hoja de Trabajo.`
                    );
                    setNewDocTitle("");
                  }}
                >
                  + Registrar documento
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {resolutions.map((doc) => {
                  const wpCheck = evaluateWorkingPaperEndorsement(
                    doc.endorsersCount,
                    quorum.presentVoting
                  );
                  const draftCheck = evaluateDraftResolutionEligibility({
                    sponsorsCount: doc.sponsorsCount,
                    signatoriesCount: doc.signatoriesCount,
                  });
                  const amendCheck = evaluateAmendment({
                    supportersCount: doc.amendmentSupporters,
                    presentVoting: quorum.presentVoting,
                  });

                  return (
                    <article
                      key={doc.id}
                      className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-medium text-marino">{doc.title}</h3>
                          <p className="mt-0.5 text-xs text-marino/65">
                            Etapa actual:{" "}
                            <strong>
                              {UN_RESOLUTION_STAGES.find((s) => s.key === doc.stage)?.label}
                            </strong>
                          </p>
                        </div>
                        <Select
                          value={doc.stage}
                          onChange={(e) => {
                            const nextStage = e.target.value as ResolutionTrackerItem["stage"];
                            setResolutions((prev) =>
                              prev.map((r) => (r.id === doc.id ? { ...r, stage: nextStage } : r))
                            );
                            logEvent("Flujo ONU", `"${doc.title}" avanzó a ${nextStage}.`);
                          }}
                          className="max-w-[220px] !py-2 !text-xs"
                        >
                          {UN_RESOLUTION_STAGES.map((st) => (
                            <option key={st.key} value={st.key}>
                              {st.label}
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <label className="rounded-[12px] border border-marino/12 bg-crema p-3 space-y-1">
                          <span className="font-medium text-marino">
                            Aval 1/3 (req. {wpCheck.required})
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={doc.endorsersCount}
                            onChange={(e) =>
                              setResolutions((prev) =>
                                prev.map((r) =>
                                  r.id === doc.id
                                    ? { ...r, endorsersCount: Number(e.target.value) || 0 }
                                    : r
                                )
                              )
                            }
                            className="w-full rounded border border-marino/15 px-2 py-1 text-sm"
                          />
                          <span
                            className={
                              wpCheck.qualified ? "font-semibold text-marino" : "text-ladrillo"
                            }
                          >
                            {wpCheck.qualified ? "✓ Califica a Hoja de Trabajo" : "Aval insuficiente"}
                          </span>
                        </label>

                        <div className="rounded-[12px] border border-marino/12 bg-crema p-3 space-y-1">
                          <span className="font-medium text-marino">
                            Anteproyecto (3 patroc. + firm.)
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={doc.sponsorsCount}
                              onChange={(e) =>
                                setResolutions((prev) =>
                                  prev.map((r) =>
                                    r.id === doc.id
                                      ? { ...r, sponsorsCount: Number(e.target.value) || 0 }
                                      : r
                                  )
                                )
                              }
                              placeholder="Patroc."
                              className="w-full rounded border border-marino/15 px-2 py-1 text-sm"
                            />
                            <input
                              type="number"
                              min={0}
                              value={doc.signatoriesCount}
                              onChange={(e) =>
                                setResolutions((prev) =>
                                  prev.map((r) =>
                                    r.id === doc.id
                                      ? { ...r, signatoriesCount: Number(e.target.value) || 0 }
                                      : r
                                  )
                                )
                              }
                              placeholder="Firm."
                              className="w-full rounded border border-marino/15 px-2 py-1 text-sm"
                            />
                          </div>
                          <span
                            className={
                              draftCheck.qualified ? "font-semibold text-marino" : "text-ladrillo"
                            }
                          >
                            {draftCheck.qualified ? "✓ Listo para Anteproyecto" : draftCheck.reason}
                          </span>
                        </div>

                        <label className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-marino/12 bg-crema p-3">
                          <div>
                            <span className="font-medium text-marino">
                              Enmienda · 15% para debate (req. {amendCheck.requiredToDebate}) · 2/3
                              para aprobar ({amendCheck.qualifiedThreshold})
                            </span>
                            <p
                              className={
                                amendCheck.canDebate
                                  ? "font-semibold text-marino"
                                  : "text-marino/65"
                              }
                            >
                              {amendCheck.canDebate
                                ? "✓ Puede abrirse a debate de enmienda (unanimidad incorpora directo)"
                                : "Faltan apoyos para el 15%"}
                            </p>
                          </div>
                          <input
                            type="number"
                            min={0}
                            value={doc.amendmentSupporters}
                            onChange={(e) =>
                              setResolutions((prev) =>
                                prev.map((r) =>
                                  r.id === doc.id
                                    ? { ...r, amendmentSupporters: Number(e.target.value) || 0 }
                                    : r
                                )
                              )
                            }
                            className="w-20 rounded border border-marino/15 px-2 py-1 text-sm"
                          />
                        </label>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            /* PLENARIO: Comité de Escritura + Flujo Documental + Enmiendas a discreción de la Mesa (Art. 1.8–1.10) */
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4 lg:col-span-6">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                    Comité de Escritura (Art. 1.8 · con Oficial de Conferencias)
                  </h3>
                  <p className="mt-1 text-xs text-marino/70">
                    Marca qué representaciones redactan en espacio privado mientras el Pleno continúa
                    en Debate Formal.
                  </p>
                </div>
                <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                  {delegations.map((d) => {
                    const inWriting = writingCommitteeIds.includes(d.id);
                    return (
                      <label
                        key={d.id}
                        className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-4 py-2.5 text-sm ${
                          inWriting
                            ? "border-marino bg-marino text-crema"
                            : "border-marino/12 bg-crema text-marino"
                        }`}
                      >
                        <span>{d.name}</span>
                        <input
                          type="checkbox"
                          checked={inWriting}
                          onChange={() => {
                            setWritingCommitteeIds((prev) =>
                              prev.includes(d.id)
                                ? prev.filter((id) => id !== d.id)
                                : [...prev, d.id]
                            );
                            logEvent(
                              "Comité de Escritura",
                              `${d.name} ${inWriting ? "regresó al Pleno" : "ingresó al Comité de Escritura"}.`
                            );
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4 lg:col-span-6">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                    Hoja de Resolución y Enmiendas (Art. 1.9–1.10)
                  </h3>
                  <p className="mt-1 text-xs text-marino/70">
                    Las enmiendas a la Hoja de Trabajo se envían por nota diplomática y quedan a
                    discreción de la Mesa (no se someten a votación del foro).
                  </p>
                </div>

                <Select
                  value={plenaryDocStage}
                  onChange={(e) => {
                    const val = e.target.value as (typeof PLENARY_RESOLUTION_STAGES)[number]["key"];
                    setPlenaryDocStage(val);
                    const lbl = PLENARY_RESOLUTION_STAGES.find((s) => s.key === val)?.label ?? val;
                    setPhaseLabel(lbl);
                    logEvent("Flujo Plenario", `Etapa documental actualizada: ${lbl}`);
                  }}
                >
                  {PLENARY_RESOLUTION_STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </Select>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <Select
                    value={plenaryAmendFrom}
                    onChange={(e) => setPlenaryAmendFrom(e.target.value)}
                    className="sm:col-span-5"
                  >
                    {delegations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    value={plenaryAmendText}
                    onChange={(e) => setPlenaryAmendText(e.target.value)}
                    placeholder="Cambio específico propuesto por nota"
                    className="sm:col-span-5"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="sm:col-span-2"
                    onClick={() => {
                      if (!plenaryAmendText.trim()) return;
                      const from = delegationById.get(plenaryAmendFrom)?.name ?? "Representación";
                      setPlenaryAmendments((prev) => [
                        {
                          id: `pa-${Date.now()}`,
                          from,
                          text: plenaryAmendText.trim(),
                          decision: "pending",
                        },
                        ...prev,
                      ]);
                      logEvent("Enmienda Plenario", `Recibida propuesta de ${from}: "${plenaryAmendText.trim()}".`);
                      setPlenaryAmendText("");
                    }}
                  >
                    Añadir
                  </Button>
                </div>

                <div className="max-h-[200px] space-y-2 overflow-y-auto">
                  {plenaryAmendments.map((am) => (
                    <div
                      key={am.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-marino/12 bg-crema px-3 py-2 text-xs"
                    >
                      <div>
                        <strong>{am.from}:</strong> {am.text}
                      </div>
                      {am.decision === "pending" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setPlenaryAmendments((prev) =>
                                prev.map((x) =>
                                  x.id === am.id ? { ...x, decision: "accepted" } : x
                                )
                              );
                              logEvent("Enmienda Plenario", `Mesa aceptó enmienda de ${am.from}.`);
                            }}
                          >
                            Aceptar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setPlenaryAmendments((prev) =>
                                prev.map((x) =>
                                  x.id === am.id ? { ...x, decision: "rejected" } : x
                                )
                              );
                              logEvent("Enmienda Plenario", `Mesa rechazó enmienda de ${am.from}.`);
                            }}
                          >
                            Rechazar
                          </Button>
                        </div>
                      ) : (
                        <span className="font-semibold text-marino/70">
                          {am.decision === "accepted" ? "✓ Incorporada" : "Rechazada"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Notas Diplomáticas (habilitadas en AMBOS protocolos con Aprobar / Denegar por Mesa) */}
          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                Notas Diplomáticas (revisión y autorización por la Mesa)
              </h3>
              <p className="mt-1 text-xs text-marino/70">
                Registra notas entre delegaciones o hacia la Mesa; el Presidente puede aprobarlas o
                denegarlas según pertinencia al tópico y lenguaje diplomático.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Select
                value={noteFromId}
                onChange={(e) => setNoteFromId(e.target.value)}
                className="sm:col-span-3"
              >
                {delegations.map((d) => (
                  <option key={d.id} value={d.id}>
                    De: {d.name}
                  </option>
                ))}
              </Select>
              <Select
                value={noteToId}
                onChange={(e) => setNoteToId(e.target.value)}
                className="sm:col-span-3"
              >
                <option value="MESA">Para: Mesa Directiva</option>
                {delegations.map((d) => (
                  <option key={d.id} value={d.id}>
                    Para: {d.name}
                  </option>
                ))}
              </Select>
              <Input
                value={noteSummary}
                onChange={(e) => setNoteSummary(e.target.value)}
                placeholder="Asunto o extracto de la nota diplomática"
                className="sm:col-span-4"
              />
              <Button
                type="button"
                className="sm:col-span-2"
                onClick={() => {
                  if (!noteSummary.trim()) return;
                  const from = delegationById.get(noteFromId)?.name ?? "Delegación";
                  const to =
                    noteToId === "MESA"
                      ? "Mesa Directiva"
                      : delegationById.get(noteToId)?.name ?? "Delegación";
                  setDiplomaticNotes((prev) => [
                    {
                      id: `note-${Date.now()}`,
                      at: new Date().toLocaleTimeString("es-MX", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                      from,
                      to,
                      summary: noteSummary.trim(),
                      status: "pending",
                    },
                    ...prev,
                  ]);
                  logEvent("Nota Diplomática", `${from} → ${to}: ${noteSummary.trim()}`);
                  setNoteSummary("");
                }}
              >
                Registrar
              </Button>
            </div>

            <div className="max-h-[260px] space-y-2 overflow-y-auto">
              {diplomaticNotes.length === 0 ? (
                <p className="text-xs text-marino/60">Sin notas diplomáticas registradas.</p>
              ) : (
                diplomaticNotes.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-marino/12 bg-crema p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-marino">
                        {n.from} → {n.to} <span className="font-normal text-marino/55">({n.at})</span>
                      </p>
                      <p className="mt-0.5 text-marino/80">{n.summary}</p>
                    </div>
                    {n.status === "pending" ? (
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            setDiplomaticNotes((prev) =>
                              prev.map((x) => (x.id === n.id ? { ...x, status: "approved" } : x))
                            )
                          }
                        >
                          Autorizar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDiplomaticNotes((prev) =>
                              prev.map((x) => (x.id === n.id ? { ...x, status: "denied" } : x))
                            )
                          }
                        >
                          Denegar
                        </Button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          n.status === "approved"
                            ? "bg-marino text-dorado"
                            : "bg-ladrillo/15 text-ladrillo"
                        }`}
                      >
                        {n.status === "approved" ? "Autorizada" : "Denegada"}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}

      {/* ============================================================
          TAB 4: SANCIONES POR COMITÉ Y BITÁCORA
      ============================================================ */}
      {tab === "sanciones" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-5 lg:col-span-6">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                Control disciplinario (acumulado por comité)
              </h3>
              <p className="mt-1 text-xs text-marino/70">
                {isUn
                  ? "1ª amonestación: sin reconocimiento · 2ª: fuera de sesión · 3ª: expulsión."
                  : "En Plenario, 3 llamadas de atención generan automáticamente 1 amonestación. 1ª: sin reconocimiento · 2ª: observador por 1 sesión · 3ª: expulsión."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <Select
                value={sanctionDelegationId}
                onChange={(e) => setSanctionDelegationId(e.target.value)}
              >
                {delegations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              <Select
                value={sanctionKind}
                onChange={(e) => setSanctionKind(e.target.value as SanctionKind)}
              >
                <option value="warning_call">Llamada de atención</option>
                <option value="admonition">Amonestación</option>
                <option value="direct_admonition">
                  Amonestación directa (falta grave / dispositivos / IA / vestimenta)
                </option>
              </Select>
              <Input
                value={sanctionNote}
                onChange={(e) => setSanctionNote(e.target.value)}
                placeholder="Motivo breve (opcional)"
              />
              <Button type="button" variant="danger" onClick={() => recordSanction()}>
                Aplicar sanción
              </Button>
            </div>

            <div className="space-y-2 border-t border-marino/10 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/65">
                Resumen por delegación sancionada
              </p>
              {delegations
                .map((d) => ({
                  d,
                  evalRes: evaluateDelegationSanctions({
                    engine: committee.engine,
                    sanctions: sanctions.filter((s) => s.delegationId === d.id),
                  }),
                }))
                .filter((x) => x.evalRes.warningCalls > 0 || x.evalRes.admonitions > 0)
                .map(({ d, evalRes }) => (
                  <div
                    key={d.id}
                    className="rounded-[12px] border border-ladrillo/30 bg-crema p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-semibold text-marino">
                      <span>{d.name}</span>
                      <span className="text-ladrillo">
                        {evalRes.warningCalls} llam. · {evalRes.admonitions} amon.
                      </span>
                    </div>
                    <p className="text-marino/75">{evalRes.summary}</p>
                  </div>
                ))}
            </div>
          </section>

          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4 lg:col-span-6">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Bitácora cronológica de sesión ({bitacora.length})
            </h3>
            <div className="max-h-[520px] divide-y divide-marino/10 overflow-y-auto">
              {bitacora.map((item) => (
                <div key={item.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between text-marino/55">
                    <span className="font-semibold uppercase tracking-[0.08em] text-marino">
                      {item.category}
                    </span>
                    <span className="tabular-nums">{item.at}</span>
                  </div>
                  <p className="mt-0.5 text-marino/85">{item.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {/* ============================================================
          TAB 5: GESTIÓN DE TÓPICOS (HASTA 3 POR LA MESA) Y SESIÓN
      ============================================================ */}
      {tab === "config" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                  Tópicos del comité ({topics.length} / {MAX_COMMITTEE_TOPICS})
                </h3>
                <p className="mt-0.5 text-xs text-marino/70">
                  La Mesa del comité puede registrar y administrar hasta {MAX_COMMITTEE_TOPICS}{" "}
                  tópicos (con fecha de corte opcional para comités históricos).
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {topics.length === 0 ? (
                <p className="text-xs text-marino/60">Aún no hay tópicos registrados.</p>
              ) : (
                topics.map((t, idx) => {
                  const isSelected = activeTopic?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      className={`rounded-[14px] border p-4 ${
                        isSelected
                          ? "border-marino bg-marino text-crema"
                          : "border-marino/12 bg-crema text-marino"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p
                            className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                              isSelected ? "text-dorado" : "text-marino/60"
                            }`}
                          >
                            Tópico {idx + 1}
                            {isSelected ? " · Proyectado actualmente" : ""}
                            {t.historical_cutoff ? ` · Corte: ${t.historical_cutoff}` : ""}
                          </p>
                          <p className="mt-0.5 text-sm font-medium">{t.title}</p>
                          {t.description ? (
                            <p
                              className={`mt-1 text-xs ${
                                isSelected ? "text-crema/75" : "text-marino/70"
                              }`}
                            >
                              {t.description}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          {!isSelected ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setActiveTopicId(t.id);
                                logEvent("Agenda", `Tópico activo cambiado a: "${t.title}".`);
                              }}
                            >
                              Activar
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant={isSelected ? "glass" : "outline"}
                            size="sm"
                            disabled={isTopicPending}
                            onClick={() => handleDeleteTopic(t.id)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {topics.length < MAX_COMMITTEE_TOPICS ? (
              <form
                onSubmit={handleAddTopic}
                className="space-y-3 border-t border-marino/12 pt-4"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-marino/75">
                  Agregar tópico ({topics.length + 1} de {MAX_COMMITTEE_TOPICS})
                </p>
                <Input
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="Título completo del tópico"
                  required
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    value={newTopicDesc}
                    onChange={(e) => setNewTopicDesc(e.target.value)}
                    placeholder="Contexto breve (opcional)"
                  />
                  <label className="block">
                    <span className="mb-1 block text-[10px] uppercase tracking-[0.08em] text-marino/65">
                      Fecha de corte histórica (opcional · Art. 4)
                    </span>
                    <Input
                      type="date"
                      value={newTopicCutoff}
                      onChange={(e) => setNewTopicCutoff(e.target.value)}
                    />
                  </label>
                </div>
                <Button type="submit" disabled={isTopicPending}>
                  {isTopicPending ? "Guardando..." : "+ Agregar tópico"}
                </Button>
              </form>
            ) : (
              <p className="rounded-[12px] border border-marino/15 bg-crema px-3.5 py-2.5 text-xs text-marino/75">
                Límite alcanzado: este comité ya cuenta con los {MAX_COMMITTEE_TOPICS} tópicos
                máximos permitidos. Elimina uno si necesitas sustituirlo.
              </p>
            )}
          </section>

          <section className="space-y-6 lg:col-span-5">
            <div className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                Control de sesión
              </h3>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-marino">Número de sesión</span>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={sessionNumber}
                  onChange={(e) => setSessionNumber(Number(e.target.value) || 1)}
                />
              </label>
            </div>

            <div className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                Mesa Directiva asignada
              </h3>
              <div className="space-y-2">
                {committee.staff.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded-[12px] border border-marino/12 bg-crema px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium text-marino">{st.full_name}</span>
                    <span className="text-xs uppercase tracking-[0.08em] text-marino/65">
                      {STAFF_ROLE_LABELS[st.staff_role]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
