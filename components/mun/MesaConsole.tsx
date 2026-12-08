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
  UN_RESOLUTION_STAGES,
  evaluateAmendment,
  evaluateDraftResolutionEligibility,
  evaluateWorkingPaperEndorsement,
  validateUnCaucus,
} from "@/lib/protocols/un/engine";
import {
  PLENARY_DEFAULTS,
  PLENARY_POINTS,
  PLENARY_RESOLUTION_STAGES,
  PLENARY_RIGHTS,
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
import {
  MesaBitacoraPanel,
  MesaEstadisticasPanel,
  type BitacoraEventItem,
  type SessionHistoryRecord,
} from "./MesaBitacoraStats";
import { Button, Input, Select } from "@/components/ui/Primitives";

type MesaTab = "debate" | "votacion" | "bitacora" | "estadisticas" | "config";
type ProtocolSubDrawer = "puntos" | "notas" | "resolutivo";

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
  kind:
    | "moderated"
    | "unmoderated"
    | "general_debate"
    | "formal_debate"
    | "simple_debate"
    | "round_robin";
  label: string;
  topic: string;
  initialMinutes: number;
  totalMinutes: number;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  extended: boolean;
  unlimited?: boolean;
  mcList: string[]; // últimas participaciones a mano alzada
}

interface VoteRoundSnapshot {
  roundNo: 1 | 2 | 3;
  definitive: boolean;
  yes: string[];
  no: string[];
  abstain: string[];
  daeList: string[];
  result: "open" | "approved" | "rejected" | "vetoed";
  vetoedBy: string[];
  autoApprovedUnanimous: boolean;
  abstentionsExceededHalf: boolean;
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

const TOPIC_LETTERS = ["A", "B", "C"] as const;

export function MesaConsole({
  configured,
  committee,
}: {
  configured: boolean;
  committee: CommitteeDTO;
}) {
  const isUn = committee.engine === "un";
  const vetoConfigured = Boolean(isUn && committee.config.veto_enabled);

  // 5 pestañas idénticas a MUN Manager
  const [tab, setTab] = useState<MesaTab>("debate");
  const [protocolDrawer, setProtocolDrawer] = useState<ProtocolSubDrawer>("puntos");

  // Sesiones e historial (estilo MUN Manager: Sesión 1, 2, ...)
  const [sessions, setSessions] = useState<SessionHistoryRecord[]>(() => [
    {
      id: 1,
      startedAt: null,
      closedAt: null,
      attendance: [],
      metrics: {},
    },
  ]);
  const [currentSessionNumber, setCurrentSessionNumber] = useState<number>(1);
  const [sessionStarted, setSessionStarted] = useState<boolean>(false);
  const [sessionStatus, setSessionStatus] = useState<"open" | "suspended" | "closed">("open");
  const [passingRollCall, setPassingRollCall] = useState<boolean>(false);
  const [rollCallIndex, setRollCallIndex] = useState<number>(0);

  const [electronicDevicesAuthorized, setElectronicDevicesAuthorized] = useState<boolean>(false);
  const [phaseLabel, setPhaseLabel] = useState<string>(
    "Pase de lista inicial · Esperando quórum"
  );
  const [alert, setAlert] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // Tópicos A, B, C (hasta 3 por comité, editables por la Mesa)
  const [topics, setTopics] = useState<CommitteeTopicDTO[]>(committee.topics);
  const [activeTopicId, setActiveTopicId] = useState<string>(committee.topics[0]?.id ?? "");
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicDesc, setNewTopicDesc] = useState("");
  const [newTopicCutoff, setNewTopicCutoff] = useState("");
  const [isTopicPending, startTopicTransition] = useTransition();

  // Sanciones acumuladas por comité
  const [sanctions, setSanctions] = useState<SanctionRecord[]>([]);
  const [sanctionDelegationId, setSanctionDelegationId] = useState<string>(
    committee.delegations[0]?.id ?? ""
  );
  const [sanctionKind, setSanctionKind] = useState<SanctionKind>("warning_call");
  const [sanctionNote, setSanctionNote] = useState<string>("");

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

  const currentSession = useMemo(
    () => sessions.find((s) => s.id === currentSessionNumber) ?? sessions[0],
    [sessions, currentSessionNumber]
  );

  const attendance = currentSession.attendance;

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

  // Bitácora cronológica de eventos
  const [events, setEvents] = useState<BitacoraEventItem[]>([
    {
      id: "ev-init",
      sessionNumber: 1,
      at: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      category: "Sesión",
      text: `Consola inicializada para ${committee.name} (${isUn ? "Protocolo ONU" : "Protocolo Plenario"}).`,
    },
  ]);

  const logEvent = useCallback(
    (category: string, text: string) => {
      setEvents((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          sessionNumber: currentSessionNumber,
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
    },
    [currentSessionNumber]
  );

  const incrementMetric = useCallback(
    (delegationId: string, field: "sl" | "mc" | "q" | "c") => {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== currentSessionNumber) return s;
          const prevM = s.metrics[delegationId] ?? { sl: 0, mc: 0, q: 0, c: 0 };
          return {
            ...s,
            metrics: {
              ...s.metrics,
              [delegationId]: { ...prevM, [field]: prevM[field] + 1 },
            },
          };
        })
      );
    },
    [currentSessionNumber]
  );

  // Actualizar asistencia de la sesión actual
  const setDelegationRoll = useCallback(
    (delegationId: string, status: RollCallStatus) => {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== currentSessionNumber) return s;
          const exists = s.attendance.some((a) => a.delegationId === delegationId);
          const nextAtt = exists
            ? s.attendance.map((a) => (a.delegationId === delegationId ? { ...a, status } : a))
            : [...s.attendance, { delegationId, status }];
          return { ...s, attendance: nextAtt };
        })
      );
    },
    [currentSessionNumber]
  );

  // Lista de oradores (en ONU solo se suspende, sin duplicados activos)
  const [speakerEntries, setSpeakerEntries] = useState<SpeakerEntryRecord[]>([]);
  const [speakerListSuspended, setSpeakerListSuspended] = useState<boolean>(false);
  const [selectedAddSpeakerId, setSelectedAddSpeakerId] = useState<string>(
    delegations[0]?.id ?? ""
  );

  // Panel Post-Discurso (igual a MUN Manager: Sesión Ext. / Preguntas / Comentarios / Mesa)
  const [postSpeech, setPostSpeech] = useState<{
    mode: "sp" | "p" | "c" | "m";
    label: string;
    speakerName: string;
    participants: string[];
  } | null>(null);
  const [postSpeechAddId, setPostSpeechAddId] = useState<string>(delegations[0]?.id ?? "");

  // Reloj monotónico del Orador
  const [timerDurationSec, setTimerDurationSec] = useState<number>(
    isUn ? UN_DEFAULTS.speakerLimitSeconds : PLENARY_DEFAULTS.roundRobinMaxSeconds
  );
  const [timerRemainingSec, setTimerRemainingSec] = useState<number>(
    isUn ? UN_DEFAULTS.speakerLimitSeconds : PLENARY_DEFAULTS.roundRobinMaxSeconds
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const endTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  // Modo de Debate / Caucus activo (con su propio reloj monotónico)
  const [activeCaucus, setActiveCaucus] = useState<ActiveCaucusState | null>(null);
  const [caucusMinutesInput, setCaucusMinutesInput] = useState<number>(isUn ? 10 : 15);
  const [caucusTopicInput, setCaucusTopicInput] = useState<string>("");
  const [caucusProposerId, setCaucusProposerId] = useState<string>(delegations[0]?.id ?? "");
  const [caucusSeconderId, setCaucusSeconderId] = useState<string>(delegations[1]?.id ?? "");
  const [caucusExtensionInput, setCaucusExtensionInput] = useState<number>(5);
  const [roundRobinSecInput, setRoundRobinSecInput] = useState<number>(60);
  const [roundRobinOrder, setRoundRobinOrder] = useState<"alphabetical" | "clockwise">(
    "alphabetical"
  );
  const [mcRegisterId, setMcRegisterId] = useState<string>(delegations[0]?.id ?? "");
  const caucusEndTsRef = useRef<number | null>(null);
  const caucusRafRef = useRef<number | null>(null);

  // Votación rápida en la pestaña Debate (exacto como MUN Manager líneas 578–625)
  const [quickYes, setQuickYes] = useState<number>(0);
  const [quickNo, setQuickNo] = useState<number>(0);
  const [quickAbs, setQuickAbs] = useState<number>(0);
  const [quickMajority, setQuickMajority] = useState<MajorityKind>("simple");

  // Protocolo complementario (Evidencia ONU, Notas Diplomáticas, Comité de Escritura, Flujo Resolutivo)
  const [evidenceTargetId, setEvidenceTargetId] = useState<string>(delegations[0]?.id ?? "");
  const [evidenceClaim, setEvidenceClaim] = useState<string>("");
  const [evidenceChallenges, setEvidenceChallenges] = useState<EvidenceChallengeItem[]>([]);
  const [diplomaticNotes, setDiplomaticNotes] = useState<DiplomaticNoteItem[]>([]);
  const [noteFromId, setNoteFromId] = useState<string>(delegations[0]?.id ?? "");
  const [noteToId, setNoteToId] = useState<string>("MESA");
  const [noteSummary, setNoteSummary] = useState<string>("");
  const [writingCommitteeIds, setWritingCommitteeIds] = useState<string[]>([]);
  const [plenaryDocStage, setPlenaryDocStage] =
    useState<(typeof PLENARY_RESOLUTION_STAGES)[number]["key"]>("working_paper");
  const [plenaryAmendments, setPlenaryAmendments] = useState<PlenaryAmendmentItem[]>([]);
  const [plenaryAmendFrom, setPlenaryAmendFrom] = useState<string>(delegations[0]?.id ?? "");
  const [plenaryAmendText, setPlenaryAmendText] = useState<string>("");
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

  // =========================================================================
  // PESTAÑA VOTACIÓN (exacta estructura 5/7 de MUN Manager con rondas apiladas)
  // =========================================================================
  const [voteTitle, setVoteTitle] = useState<string>(
    isUn ? "Anteproyecto de Resolución 1.1" : "Proyecto de Resolución del Comité"
  );
  const [voteSubject, setVoteSubject] = useState<VoteSubjectType>("resolution");
  const [voteMode, setVoteMode] = useState<VoteMode>("nominal");
  const [voteMajority, setVoteMajority] = useState<MajorityKind>("qualified");
  const [voteRound, setVoteRound] = useState<1 | 2 | 3>(1);
  const [voteDefinitive, setVoteDefinitive] = useState<boolean>(false);
  const [permitirDae, setPermitirDae] = useState<boolean>(true);
  const [permitirAbs, setPermitirAbs] = useState<boolean>(true);
  const [permitirPass, setPermitirPass] = useState<boolean>(true);
  const [voteVetoEnabled, setVoteVetoEnabled] = useState<boolean>(vetoConfigured);
  const [voteOpen, setVoteOpen] = useState<boolean>(false);
  const [ballots, setBallots] = useState<BallotRecord[]>([]);
  const [absentInRound, setAbsentInRound] = useState<string[]>([]);
  const [passedOrder, setPassedOrder] = useState<string[]>([]);
  const [daeChecked, setDaeChecked] = useState<boolean>(false);
  const [voteRoundsHistory, setVoteRoundsHistory] = useState<VoteRoundSnapshot[]>([]);
  const [econFor, setEconFor] = useState<number>(0);
  const [econAgainst, setEconAgainst] = useState<number>(0);
  const [econAbstain, setEconAbstain] = useState<number>(0);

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

  // Elegibles para votación formal
  const eligibleVoters = useMemo(
    () =>
      getEligibleVoters({
        delegations,
        attendance,
        subjectType: voteSubject,
        roundNo: voteRound,
      }).filter((d) => !absentInRound.includes(d.id)),
    [delegations, attendance, voteSubject, voteRound, absentInRound]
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

  const explanationAllowedInRound =
    permitirDae && (isUn ? voteRound === 1 : voteRound === 1 || voteRound === 2);

  const liveVoteEval = useMemo(() => {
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
      vetoEnabled: voteVetoEnabled && vetoConfigured,
      establishedTotal: committee.config.established_total || delegations.length,
      totalCommitteeDelegations: delegations.length,
    });
  }, [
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
    voteVetoEnabled,
    vetoConfigured,
    delegations.length,
  ]);

  // Evaluación de Votación Rápida (pestaña Debate)
  const quickVoteEval = useMemo(() => {
    const presentDels = delegations.filter(
      (d) => (attendance.find((a) => a.delegationId === d.id)?.status ?? "absent") !== "absent"
    );
    const synth: BallotRecord[] = [];
    let i = 0;
    for (let k = 0; k < quickYes && i < presentDels.length; k += 1, i += 1) {
      synth.push({ delegationId: presentDels[i].id, choice: "for" });
    }
    for (let k = 0; k < quickNo && i < presentDels.length; k += 1, i += 1) {
      synth.push({ delegationId: presentDels[i].id, choice: "against" });
    }
    for (let k = 0; k < quickAbs && i < presentDels.length; k += 1, i += 1) {
      synth.push({ delegationId: presentDels[i].id, choice: "abstain" });
    }
    return evaluateVote({
      engine: committee.engine,
      subjectType: "motion",
      majorityKind: quickMajority,
      roundNo: 1,
      eligibleDelegations: presentDels,
      ballots: synth,
      vetoEnabled: false,
      establishedTotal: committee.config.established_total || delegations.length,
      totalCommitteeDelegations: delegations.length,
    });
  }, [
    delegations,
    attendance,
    quickYes,
    quickNo,
    quickAbs,
    committee.engine,
    committee.config.established_total,
    quickMajority,
  ]);

  // =========================================================================
  // RELOJES MONOTÓNICOS (Orador + Caucus)
  // =========================================================================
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

  const stopCaucusLoop = useCallback(() => {
    if (caucusRafRef.current !== null) {
      cancelAnimationFrame(caucusRafRef.current);
      caucusRafRef.current = null;
    }
  }, []);

  const tickCaucus = useCallback(() => {
    if (caucusEndTsRef.current === null) return;
    const leftSec = Math.max(0, Math.ceil((caucusEndTsRef.current - performance.now()) / 1000));
    setActiveCaucus((prev) => (prev ? { ...prev, remainingSec: leftSec } : null));
    if (leftSec <= 0) {
      caucusEndTsRef.current = null;
      setActiveCaucus((prev) => (prev ? { ...prev, running: false } : null));
      return;
    }
    caucusRafRef.current = requestAnimationFrame(tickCaucus);
  }, []);

  const toggleCaucusTimer = () => {
    if (!activeCaucus || activeCaucus.unlimited) return;
    if (activeCaucus.running) {
      stopCaucusLoop();
      caucusEndTsRef.current = null;
      setActiveCaucus((prev) => (prev ? { ...prev, running: false } : null));
      return;
    }
    const base =
      activeCaucus.remainingSec <= 0 ? activeCaucus.durationSec : activeCaucus.remainingSec;
    caucusEndTsRef.current = performance.now() + base * 1000;
    setActiveCaucus((prev) => (prev ? { ...prev, running: true } : null));
    caucusRafRef.current = requestAnimationFrame(tickCaucus);
  };

  useEffect(() => {
    return () => {
      stopTimerLoop();
      stopCaucusLoop();
    };
  }, [stopTimerLoop, stopCaucusLoop]);

  // =========================================================================
  // SINCRONIZACIÓN EN VIVO CON PROYECCIÓN (BroadcastChannel + Supabase Realtime)
  // =========================================================================
  const activeTopic = useMemo(
    () => topics.find((t) => t.id === activeTopicId) ?? topics[0] ?? null,
    [topics, activeTopicId]
  );
  const activeTopicTitle = activeTopic?.title ?? committee.description;

  const latestRound = voteRoundsHistory[0] ?? null;

  const livePayload: CommitteeLivePayload = useMemo(() => {
    const currentDel = currentSpeakerEntry
      ? delegationById.get(currentSpeakerEntry.delegationId)
      : null;

    const majorityLabels: Record<MajorityKind, string> = {
      simple: "Mayoría Simple",
      qualified: "Mayoría Calificada (2/3)",
      absolute: "Mayoría Absoluta (50%+1)",
    };

    const showCaucusClock = Boolean(activeCaucus && !activeCaucus.unlimited);
    const displayDuration = showCaucusClock ? activeCaucus!.durationSec : timerDurationSec;
    const displayRemaining = showCaucusClock ? activeCaucus!.remainingSec : timerRemainingSec;
    const displayRunning = showCaucusClock ? activeCaucus!.running : timerRunning;

    return {
      committeeSlug: committee.slug,
      committeeName: committee.name,
      acronym: committee.acronym,
      engine: committee.engine,
      sessionNumber: currentSessionNumber,
      sessionStatus,
      electronicDevicesAuthorized,
      activeTopicTitle,
      historicalCutoff: activeTopic?.historical_cutoff ?? null,
      phaseLabel,
      currentSpeakerName: activeCaucus
        ? activeCaucus.mcList[0]
          ? delegationById.get(activeCaucus.mcList[0])?.name ?? activeCaucus.label
          : activeCaucus.label
        : currentDel?.name ?? null,
      currentSpeakerBadge:
        !activeCaucus && currentDel?.delegationType === "veto"
          ? "Miembro con Veto"
          : !activeCaucus && currentDel?.delegationType === "observer"
            ? "Observador"
            : null,
      timerDurationSec: displayDuration,
      timerRemainingSec: displayRemaining,
      timerRunning: displayRunning,
      timerUrgent: displayRemaining > 0 && displayRemaining <= 15,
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
        voteOpen || latestRound
          ? {
              title: voteTitle,
              mode: voteMode,
              roundNo: voteOpen ? voteRound : latestRound!.roundNo,
              majorityLabel: majorityLabels[voteMajority],
              votesFor: voteOpen ? liveVoteEval.votesFor : latestRound!.yes.length,
              votesAgainst: voteOpen ? liveVoteEval.votesAgainst : latestRound!.no.length,
              votesAbstain: voteOpen ? liveVoteEval.votesAbstain : latestRound!.abstain.length,
              currentVoterName:
                voteOpen && voteMode === "nominal" ? nominalQueue.current?.name ?? null : null,
              result: voteOpen ? "open" : latestRound!.result,
              vetoedBy: voteOpen ? liveVoteEval.vetoedBy : latestRound!.vetoedBy,
              autoApprovedUnanimous: voteOpen
                ? liveVoteEval.autoApprovedUnanimous
                : latestRound!.autoApprovedUnanimous,
              abstentionsExceededHalf: voteOpen
                ? liveVoteEval.abstentionsExceededHalf
                : latestRound!.abstentionsExceededHalf,
            }
          : null,
      updatedAt: new Date().toISOString(),
    };
  }, [
    committee.slug,
    committee.name,
    committee.acronym,
    committee.engine,
    currentSessionNumber,
    sessionStatus,
    electronicDevicesAuthorized,
    activeTopicTitle,
    activeTopic?.historical_cutoff,
    phaseLabel,
    activeCaucus,
    currentSpeakerEntry,
    delegationById,
    timerDurationSec,
    timerRemainingSec,
    timerRunning,
    queuedSpeakers,
    quorum,
    voteOpen,
    latestRound,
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

  // =========================================================================
  // FLUJO DE PASE DE LISTA Y SESIONES (estilo MUN Manager)
  // =========================================================================
  const rollCallEligibleList = useMemo(
    () => delegations.filter((d) => d.standing !== "expelled" && d.standing !== "out_of_session"),
    [delegations]
  );

  const startRollCall = () => {
    setSessions((prev) =>
      prev.map((s) => (s.id === currentSessionNumber ? { ...s, attendance: [] } : s))
    );
    setRollCallIndex(0);
    setPassingRollCall(true);
    setPhaseLabel(`Sesión ${currentSessionNumber} · Pase de lista en curso`);
  };

  const markRollCallStep = (status: RollCallStatus) => {
    const del = rollCallEligibleList[rollCallIndex];
    if (!del) return;
    setDelegationRoll(del.id, status);
    setRollCallIndex((idx) => idx + 1);
  };

  const markAllPresentAndStart = () => {
    const full = buildDefaultAttendance(delegations);
    const nowIso = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionNumber ? { ...s, attendance: full, startedAt: nowIso } : s
      )
    );
    setPassingRollCall(false);
    setSessionStarted(true);
    setSessionStatus("open");
    setPhaseLabel(isUn ? "Lista de Oradores · Protocolo ONU" : "Debate en Pleno · Plenario");
    logEvent(
      "Sesión",
      `Sesión ${currentSessionNumber} iniciada con todas las delegaciones activas presentes.`
    );
  };

  const confirmStartSession = () => {
    const nowIso = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    setSessions((prev) =>
      prev.map((s) => (s.id === currentSessionNumber ? { ...s, startedAt: nowIso } : s))
    );
    setPassingRollCall(false);
    setSessionStarted(true);
    setSessionStatus("open");
    setPhaseLabel(isUn ? "Lista de Oradores · Protocolo ONU" : "Debate en Pleno · Plenario");
    logEvent(
      "Sesión",
      `Sesión ${currentSessionNumber} inaugurada oficialmente con quórum (${quorum.presentTotal}/${quorum.quorumRequired}).`
    );
  };

  const startNextSession = () => {
    const nextNum = sessions.length + 1;
    setSessions((prev) => [
      ...prev,
      { id: nextNum, startedAt: null, closedAt: null, attendance: [], metrics: {} },
    ]);
    setCurrentSessionNumber(nextNum);
    setSessionStarted(false);
    setSessionStatus("open");
    setPassingRollCall(false);
    setRollCallIndex(0);
    setActiveCaucus(null);
    setPostSpeech(null);
    setPhaseLabel(`Sesión ${nextNum} · Pendiente de pase de lista`);
    logEvent("Sesión", `Creada Sesión ${nextNum}.`);
  };

  const closeCurrentSession = () => {
    stopTimerLoop();
    stopCaucusLoop();
    const nowIso = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    setSessions((prev) =>
      prev.map((s) => (s.id === currentSessionNumber ? { ...s, closedAt: nowIso } : s))
    );
    setSessionStatus("closed");
    setActiveCaucus(null);
    setPostSpeech(null);
    setPhaseLabel(`Sesión ${currentSessionNumber} cerrada oficialmente`);
    logEvent(
      "Cierre de sesión",
      `Sesión ${currentSessionNumber} cerrada oficialmente (no se admiten más mociones ni puntos).`
    );
  };

  // =========================================================================
  // ORADORES Y POST-DISCURSO
  // =========================================================================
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
    logEvent("Lista de Oradores", `${del.name} agregada a la lista.`);
    setAlert(null);
  };

  const moveQueuedSpeaker = (entryId: string, dir: -1 | 1) => {
    const ordered = [...queuedSpeakers];
    const idx = ordered.findIndex((e) => e.id === entryId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return;
    const posA = ordered[idx].position;
    const posB = ordered[swapIdx].position;
    setSpeakerEntries((prev) =>
      prev.map((e) => {
        if (e.id === ordered[idx].id) return { ...e, position: posB };
        if (e.id === ordered[swapIdx].id) return { ...e, position: posA };
        return e;
      })
    );
  };

  const loadAlphabeticalPositioning = () => {
    const presentIds = new Set(
      attendance.filter((a) => a.status !== "absent").map((a) => a.delegationId)
    );
    const ordered = sortDelegationsAlphabetically(
      delegations.filter(
        (d) =>
          (presentIds.size === 0 || presentIds.has(d.id)) &&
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
    setActiveCaucus(null);
    setPhaseLabel("Ronda de Posicionamiento Oficial (orden alfabético)");
    resetSpeakerTimer(isUn ? 120 : 90);
    logEvent("Posicionamiento", `Ronda alfabética cargada (${entries.length} delegaciones).`);
  };

  const openPostSpeech = (mode: "sp" | "p" | "c" | "m") => {
    if (!currentSpeakerEntry) return;
    const speakerName = delegationById.get(currentSpeakerEntry.delegationId)?.name ?? "Orador";
    stopTimerLoop();
    setTimerRunning(false);

    if (mode === "m") {
      logEvent("Ceder tiempo", `${speakerName} cedió el tiempo restante a la Mesa.`);
      advanceToNextSpeaker();
      return;
    }

    const labels = {
      sp: `Sesión Extraordinaria (hasta 2 preguntas${isUn ? " + subsecuente" : ""}) a ${speakerName}`,
      p: `Tiempo cedido a Preguntas para ${speakerName}`,
      c: `Tiempo cedido a Comentarios sobre ${speakerName}`,
    };
    setPostSpeech({ mode, label: labels[mode], speakerName, participants: [] });
    logEvent("Ceder tiempo", labels[mode]);
  };

  const registerPostSpeechParticipant = () => {
    if (!postSpeech || !postSpeechAddId) return;
    const metricKey = postSpeech.mode === "c" ? "c" : "q";
    incrementMetric(postSpeechAddId, metricKey);
    const name = delegationById.get(postSpeechAddId)?.name ?? "Delegación";
    setPostSpeech((prev) =>
      prev ? { ...prev, participants: [postSpeechAddId, ...prev.participants] } : null
    );
    logEvent(
      postSpeech.mode === "c" ? "Comentario" : "Pregunta",
      `${name} participó en: ${postSpeech.label}.`
    );
  };

  const advanceToNextSpeaker = () => {
    if (currentSpeakerEntry) {
      incrementMetric(currentSpeakerEntry.delegationId, "sl");
      const name = delegationById.get(currentSpeakerEntry.delegationId)?.name ?? "Delegación";
      logEvent("Oradores", `${name} concluyó su intervención en Lista de Oradores.`);
    }
    setPostSpeech(null);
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

  // =========================================================================
  // MODOS DE DEBATE (1 clic, estilo MUN Manager)
  // =========================================================================
  const openDebateMode = (kind: ActiveCaucusState["kind"]) => {
    if (sessionStatus === "closed") {
      setAlert({ type: "error", text: "La sesión está cerrada; inicia una Nueva Sesión." });
      return;
    }
    stopCaucusLoop();
    caucusEndTsRef.current = null;

    if (kind === "general_debate") {
      setActiveCaucus({
        kind,
        label: "Debate General",
        topic: caucusTopicInput.trim() || activeTopicTitle,
        initialMinutes: 0,
        totalMinutes: 0,
        durationSec: 0,
        remainingSec: 0,
        running: false,
        extended: false,
        unlimited: true,
        mcList: [],
      });
      setPhaseLabel("Debate General");
      logEvent("Modo de Debate", "Abierto Debate General.");
      setAlert(null);
      return;
    }

    if (kind === "round_robin") {
      const rr = validateRoundRobin({
        secondsPerSpeaker: roundRobinSecInput,
        order: roundRobinOrder,
      });
      if (!rr.valid) {
        setAlert({ type: "error", text: rr.reason ?? "Round Robin inválido." });
        return;
      }
      setActiveCaucus({
        kind,
        label: `Round Robin (${roundRobinOrder === "alphabetical" ? "Alfabético" : "Horario"})`,
        topic: caucusTopicInput.trim() || "Respuesta a crisis",
        initialMinutes: 1,
        totalMinutes: 1,
        durationSec: roundRobinSecInput,
        remainingSec: roundRobinSecInput,
        running: false,
        extended: false,
        mcList: [],
      });
      setPhaseLabel(`Round Robin post-crisis · ${roundRobinSecInput} s por representación`);
      logEvent("Round Robin", `Iniciado Round Robin (${roundRobinSecInput} s).`);
      setAlert(null);
      return;
    }

    if (kind === "moderated" || kind === "unmoderated") {
      const v = validateUnCaucus({ durationMinutes: caucusMinutesInput });
      if (!v.valid) {
        setAlert({ type: "error", text: v.reason ?? "Duración de caucus inválida." });
        return;
      }
      const label = kind === "moderated" ? "Caucus Moderado" : "Caucus Inmoderado";
      setActiveCaucus({
        kind,
        label,
        topic: caucusTopicInput.trim() || activeTopicTitle,
        initialMinutes: caucusMinutesInput,
        totalMinutes: caucusMinutesInput,
        durationSec: caucusMinutesInput * 60,
        remainingSec: caucusMinutesInput * 60,
        running: false,
        extended: false,
        mcList: [],
      });
      setPhaseLabel(`${label} (${caucusMinutesInput} min)`);
      logEvent("Caucus ONU", `Abierto ${label} de ${caucusMinutesInput} min.`);
      setAlert(null);
      return;
    }

    // Debate Formal / Simple (Plenario: 10–25 min, secundado)
    const v = validatePlenaryDebate({
      durationMinutes: caucusMinutesInput,
      proposedById: caucusProposerId,
      secondedById: caucusSeconderId,
    });
    if (!v.valid) {
      setAlert({ type: "error", text: v.reason ?? "Moción de debate inválida." });
      return;
    }
    const label = kind === "formal_debate" ? "Debate Formal" : "Debate Simple";
    setActiveCaucus({
      kind,
      label,
      topic: caucusTopicInput.trim() || activeTopicTitle,
      initialMinutes: caucusMinutesInput,
      totalMinutes: caucusMinutesInput,
      durationSec: caucusMinutesInput * 60,
      remainingSec: caucusMinutesInput * 60,
      running: false,
      extended: false,
      mcList: [],
    });
    setPhaseLabel(`${label} (${caucusMinutesInput} min)`);
    logEvent(
      "Debate Plenario",
      `${label} (${caucusMinutesInput} min) propuesto por ${delegationById.get(caucusProposerId)?.name} y secundado por ${delegationById.get(caucusSeconderId)?.name}.`
    );
    setAlert(null);
  };

  const extendActiveUnCaucus = () => {
    if (!activeCaucus || !isUn) return;
    const v = validateUnCaucus({
      durationMinutes: caucusExtensionInput,
      isExtension: true,
      initialDurationMinutes: activeCaucus.initialMinutes,
      alreadyExtended: activeCaucus.extended,
    });
    if (!v.valid) {
      setAlert({ type: "error", text: v.reason ?? "Extensión inválida." });
      return;
    }
    stopCaucusLoop();
    caucusEndTsRef.current = null;
    setActiveCaucus((prev) =>
      prev
        ? {
            ...prev,
            totalMinutes: prev.totalMinutes + caucusExtensionInput,
            durationSec: caucusExtensionInput * 60,
            remainingSec: caucusExtensionInput * 60,
            running: false,
            extended: true,
          }
        : null
    );
    logEvent("Extensión de Caucus", `Extendido ${caucusExtensionInput} min (extensión única).`);
    setAlert({ type: "ok", text: `Caucus extendido ${caucusExtensionInput} min.` });
  };

  const registerMcParticipation = () => {
    if (!activeCaucus || !mcRegisterId) return;
    incrementMetric(mcRegisterId, "mc");
    const name = delegationById.get(mcRegisterId)?.name ?? "Delegación";
    setActiveCaucus((prev) =>
      prev ? { ...prev, mcList: [mcRegisterId, ...prev.mcList] } : null
    );
    logEvent("Mano Alzada", `${name} participó en ${activeCaucus.label}.`);
  };

  // =========================================================================
  // VOTACIÓN FORMAL EN 3 RONDAS (estilo MUN Manager)
  // =========================================================================
  const beginVoteRound = (round: 1 | 2 | 3) => {
    setVoteRound(round);
    setVoteDefinitive(round === 3);
    setPermitirAbs(round !== 3);
    setPermitirPass(round !== 3);
    setPermitirDae(isUn ? round === 1 : round === 1 || round === 2);
    setBallots([]);
    setAbsentInRound([]);
    setPassedOrder([]);
    setDaeChecked(false);
    setEconFor(0);
    setEconAgainst(0);
    setEconAbstain(0);
    setVoteOpen(true);
    setPhaseLabel(`Votación · Ronda ${round}${round === 3 ? " (Definitiva)" : ""}`);
    logEvent("Votación", `Iniciada Ronda ${round} de "${voteTitle}".`);
    setAlert(null);
  };

  const finalizeCurrentRoundSnapshot = useCallback(
    (finalBallots: BallotRecord[], evalResult: ReturnType<typeof evaluateVote>) => {
      const snap: VoteRoundSnapshot = {
        roundNo: voteRound,
        definitive: voteDefinitive || voteRound === 3,
        yes: finalBallots.filter((b) => b.choice === "for").map((b) => b.delegationId),
        no: finalBallots.filter((b) => b.choice === "against").map((b) => b.delegationId),
        abstain: finalBallots.filter((b) => b.choice === "abstain").map((b) => b.delegationId),
        daeList: finalBallots.filter((b) => b.explanationRight).map((b) => b.delegationId),
        result: evalResult.result,
        vetoedBy: evalResult.vetoedBy,
        autoApprovedUnanimous: evalResult.autoApprovedUnanimous,
        abstentionsExceededHalf: evalResult.abstentionsExceededHalf,
      };
      setVoteRoundsHistory((prev) => [snap, ...prev.filter((r) => r.roundNo !== voteRound)]);
      setVoteOpen(false);
      logEvent(
        "Resultado Ronda " + voteRound,
        `"${voteTitle}" → ${evalResult.result.toUpperCase()} (A favor: ${evalResult.votesFor}, En contra: ${evalResult.votesAgainst}, Abst: ${evalResult.votesAbstain}).`
      );
    },
    [voteRound, voteDefinitive, voteTitle, logEvent]
  );

  const castNominalBallot = (choice: BallotChoice | "absent") => {
    const voter = nominalQueue.current;
    if (!voter || !voteOpen) return;

    if (choice === "absent") {
      setAbsentInRound((prev) => [...prev, voter.id]);
      logEvent("Votación", `${voter.name} marcada Ausente en Ronda ${voteRound}.`);
      return;
    }

    const useDae =
      explanationAllowedInRound && (choice === "for" || choice === "against") && daeChecked;
    const check = validateBallot({
      engine: committee.engine,
      roundNo: voteRound,
      choice,
      explanationRight: useDae,
    });
    if (!check.valid) {
      setAlert({ type: "error", text: check.reason ?? "Voto inválido." });
      return;
    }

    if (choice === "pass") {
      if (passedOrder.includes(voter.id)) {
        setAlert({
          type: "error",
          text: `${voter.name} ya pasó una vez; debe emitir voto definitivo.`,
        });
        return;
      }
      setPassedOrder((prev) => [...prev, voter.id]);
      setBallots((prev) => [
        ...prev.filter((b) => b.delegationId !== voter.id),
        { delegationId: voter.id, choice: "pass" },
      ]);
      logEvent("Votación", `${voter.name} pasó de turno (al final de la ronda).`);
      return;
    }

    const nextBallots = [
      ...ballots.filter((b) => b.delegationId !== voter.id),
      { delegationId: voter.id, choice, explanationRight: useDae },
    ];
    setBallots(nextBallots);
    setDaeChecked(false);

    // Si era el último votante restante, cerrar ronda automáticamente como MUN Manager
    const nextQueue = computeNominalQueue({
      eligibleDelegations: eligibleVoters,
      ballots: nextBallots,
      passedOrder,
    });
    if (!nextQueue.current) {
      const finalEval = evaluateVote({
        engine: committee.engine,
        subjectType: voteSubject,
        majorityKind: voteMajority,
        roundNo: voteRound,
        eligibleDelegations: eligibleVoters,
        ballots: nextBallots,
        vetoEnabled: voteVetoEnabled && vetoConfigured,
        establishedTotal: committee.config.established_total || delegations.length,
        totalCommitteeDelegations: delegations.length,
      });
      finalizeCurrentRoundSnapshot(nextBallots, finalEval);
    }
  };

  const launchDaeSpeakers = () => {
    if (!latestRound || latestRound.daeList.length === 0) return;
    const entries: SpeakerEntryRecord[] = latestRound.daeList.map((delId, idx) => ({
      id: `dae-${Date.now()}-${idx}`,
      delegationId: delId,
      position: idx + 1,
      status: idx === 0 ? "speaking" : "queued",
    }));
    setSpeakerEntries(entries);
    setActiveCaucus(null);
    resetSpeakerTimer(60);
    setPhaseLabel(`Derechos a Explicación · Ronda ${latestRound.roundNo}`);
    setTab("debate");
    logEvent(
      "Derecho a Explicación",
      `Cargadas ${entries.length} delegaciones con Derecho a Explicación a la lista de oradores.`
    );
  };

  // Sanciones
  const recordSanction = (override?: { delegationId: string; kind: SanctionKind; note: string }) => {
    const targetId = override?.delegationId ?? sanctionDelegationId;
    const kind = override?.kind ?? sanctionKind;
    const note = (override?.note ?? sanctionNote).trim();
    if (!targetId) return;
    const del = delegationById.get(targetId);
    if (!del) return;

    const nextList = [...sanctions, { id: `sanc-${Date.now()}`, delegationId: targetId, kind, note }];
    setSanctions(nextList);
    const evalRes = evaluateDelegationSanctions({
      engine: committee.engine,
      sanctions: nextList.filter((s) => s.delegationId === targetId),
    });
    logEvent("Sanción", `${del.name}: ${evalRes.summary}${note ? ` (${note})` : ""}.`);
    if (!override) setSanctionNote("");
    setAlert({ type: "ok", text: `${del.name} · ${evalRes.summary}` });
  };

  // Tópicos A, B, C (hasta 3 por comité)
  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (topics.length >= MAX_COMMITTEE_TOPICS) {
      setAlert({ type: "error", text: `Máximo ${MAX_COMMITTEE_TOPICS} tópicos por comité.` });
      return;
    }
    if (newTopicTitle.trim().length < 3) return;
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
        setAlert({ type: "ok", text: res.message ?? "Tópico guardado." });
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
      }
    });
  };

  const activeTopicLetter =
    TOPIC_LETTERS[Math.max(0, topics.findIndex((t) => t.id === activeTopic?.id))] ?? "A";

  const memberCount = delegations.filter((d) => d.delegationType === "member").length;
  const vetoCount = delegations.filter((d) => d.delegationType === "veto").length;
  const observerCount = delegations.filter((d) => d.delegationType === "observer").length;

  return (
    <div className="space-y-6">
      {/* Barra superior de la Consola de Mesa (5 pestañas estilo MUN Manager + enlace separado a Documentos) */}
      <header className="rounded-[24px] bg-marino p-5 text-crema shadow-[0_20px_50px_rgba(17,34,66,0.22)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link href="/mun" className="text-crema/65 hover:text-crema">
                ← Comités
              </Link>
              <span className="text-crema/30">/</span>
              <span className="rounded-full border border-dorado/40 bg-dorado/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                {committee.acronym} · {isUn ? "Protocolo ONU" : "Protocolo Plenario"}
                {vetoConfigured ? " · Veto" : ""}
              </span>
              <span className="text-crema/70">Sesión {currentSessionNumber}</span>
              {activeTopic?.historical_cutoff ? (
                <span className="rounded-full border border-dorado/35 px-2.5 py-0.5 text-[10px] font-semibold text-dorado">
                  Corte: {activeTopic.historical_cutoff}
                </span>
              ) : null}
            </div>
            <h1 className="mt-1.5 text-xl font-light uppercase tracking-[0.05em] text-crema sm:text-2xl">
              {committee.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/mun/${committee.slug}/documentos`}
              className="rounded-[12px] border border-crema/25 px-3.5 py-2 text-xs font-medium text-crema hover:bg-crema/10"
            >
              Documentos del comité ↗
            </Link>
            <Link
              href={`/mun/${committee.slug}/proyeccion`}
              target="_blank"
              className="rounded-[12px] bg-dorado px-4 py-2 text-xs font-semibold text-marino hover:bg-[#d1ae68]"
            >
              Proyección en vivo ↗
            </Link>
          </div>
        </div>

        {/* 5 Pestañas maestras de MUN Manager */}
        <nav
          className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-crema/12 pt-4"
          aria-label="Navegación de Mesa"
        >
          {(
            [
              ["debate", "Debate"],
              ["votacion", "Votación"],
              ["bitacora", "Bitácora"],
              ["estadisticas", "Estadísticas"],
              ["config", "Configuración"],
            ] as [MesaTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                tab === key
                  ? "bg-dorado font-semibold text-marino"
                  : "text-crema/85 hover:bg-crema/10 hover:text-crema"
              }`}
            >
              {label}
            </button>
          ))}

          <div className="ml-auto hidden items-center gap-4 text-[11px] text-crema/75 lg:flex">
            <span>
              Quórum:{" "}
              <strong className={quorum.hasQuorum ? "text-dorado" : "text-ladrillo-suave"}>
                {quorum.presentTotal}/{quorum.quorumRequired}
              </strong>
            </span>
            <span>
              Con voto: <strong className="text-crema">{quorum.presentVoting}</strong>
            </span>
            <span>
              2/3: <strong className="text-dorado">{quorum.qualifiedTwoThirds}</strong>
            </span>
            <span>
              Abs: <strong className="text-crema">{quorum.absoluteHalfPlusOne}</strong>
            </span>
          </div>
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

      {/* =====================================================================
          PESTAÑA 1: DEBATE (Estructura fiel a MUN Manager + ONU/Plenario)
      ===================================================================== */}
      {tab === "debate" ? (
        <div className="space-y-6">
          {/* 1A. PRE-SESIÓN: ¿Listo para comenzar con el pase de lista? */}
          {!sessionStarted && !passingRollCall ? (
            <section className="rounded-[24px] border border-marino/12 bg-crema-elevada p-10 text-center space-y-5">
              {delegations.length === 0 ? (
                <>
                  <h2 className="text-2xl font-light text-marino">No hay delegaciones activas.</h2>
                  <p className="text-sm text-marino/70">
                    Agrega delegaciones al padrón del comité desde Administración antes de iniciar.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/65">
                    Sesión {currentSessionNumber} · Tópico {activeTopicLetter}
                  </p>
                  <h2 className="text-3xl font-extralight text-marino">
                    ¿Listo para comenzar con el pase de lista?
                  </h2>
                  <p className="mx-auto max-w-xl text-sm text-marino/75">
                    {activeTopicTitle}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Button type="button" size="lg" onClick={startRollCall}>
                      Pasar Lista (uno por uno)
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      onClick={markAllPresentAndStart}
                    >
                      Marcar todos presentes e iniciar sesión
                    </Button>
                  </div>
                </>
              )}
            </section>
          ) : null}

          {/* 1B. PASE DE LISTA ACTIVO (8/4 idéntico a MUN Manager) */}
          {!sessionStarted && passingRollCall ? (
            <section className="grid grid-cols-1 gap-6 rounded-[24px] border border-marino/12 bg-crema-elevada p-6 lg:grid-cols-12 sm:p-8">
              <div className="flex flex-col items-center justify-center text-center lg:col-span-8 space-y-5">
                {rollCallIndex < rollCallEligibleList.length ? (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-marino/60">
                      Pase de lista · {rollCallIndex + 1} de {rollCallEligibleList.length}
                    </p>
                    <h2 className="text-3xl font-light uppercase tracking-[0.04em] text-marino sm:text-4xl">
                      {rollCallEligibleList[rollCallIndex].name}
                    </h2>
                    <span className="rounded-full bg-marino px-3.5 py-1 text-xs font-medium uppercase tracking-[0.1em] text-dorado">
                      {rollCallEligibleList[rollCallIndex].delegationType === "veto"
                        ? "Miembro con Derecho a Veto"
                        : rollCallEligibleList[rollCallIndex].delegationType === "observer" ||
                            rollCallEligibleList[rollCallIndex].standing === "observer_temp"
                          ? "Observador"
                          : "Miembro"}
                    </span>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <Button
                        type="button"
                        variant="danger"
                        size="lg"
                        onClick={() => markRollCallStep("absent")}
                      >
                        Ausente
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => markRollCallStep("present")}
                      >
                        {isUn ? "Presente" : "Presente y solo presente"}
                      </Button>
                      {rollCallEligibleList[rollCallIndex].delegationType !== "observer" &&
                      rollCallEligibleList[rollCallIndex].standing !== "observer_temp" ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          onClick={() => markRollCallStep("present_voting")}
                        >
                          {isUn ? "Presente con derecho a voto" : "Presente y votando"}
                        </Button>
                      ) : null}
                    </div>
                  </>
                ) : quorum.hasQuorum ? (
                  <div className="space-y-4">
                    <p className="text-3xl font-light text-marino">Hay quórum.</p>
                    <p className="text-sm text-marino/75">
                      Puedes ajustar asistencias en cualquier momento desde la pestaña{" "}
                      <strong>Bitácora</strong>.
                    </p>
                    <Button type="button" size="lg" onClick={confirmStartSession}>
                      Iniciar Sesión {currentSessionNumber}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-3xl font-light text-ladrillo">No hay quórum.</p>
                    <p className="text-sm text-marino/75">
                      Se necesitan {quorum.missingForQuorum} representaciones más para alcanzar{" "}
                      {quorum.quorumRequired}.
                    </p>
                    <Button type="button" variant="secondary" size="lg" onClick={startRollCall}>
                      Volver a pasar lista
                    </Button>
                  </div>
                )}
              </div>

              {/* Tabla lateral en vivo de Quórum y Mayorías */}
              <div className="rounded-[18px] bg-marino p-5 text-crema lg:col-span-4">
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-crema/12">
                    <tr>
                      <td className="py-2.5 text-crema/75">Quórum requerido (50%+1)</td>
                      <td className="tabular-nums py-2.5 text-right font-semibold text-dorado">
                        {quorum.quorumRequired}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Presentes</td>
                      <td className="tabular-nums py-2.5 text-right font-semibold">
                        {quorum.presentTotal}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Presentes con voto</td>
                      <td className="tabular-nums py-2.5 text-right font-semibold">
                        {quorum.presentVoting}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Ausentes</td>
                      <td className="tabular-nums py-2.5 text-right">{quorum.absent}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Mayoría Absoluta (50%+1)</td>
                      <td className="tabular-nums py-2.5 text-right font-semibold">
                        {quorum.absoluteHalfPlusOne}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Mayoría Calificada (2/3)</td>
                      <td className="tabular-nums py-2.5 text-right font-semibold text-dorado">
                        {quorum.qualifiedTwoThirds}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-crema/75">Total en padrón</td>
                      <td className="tabular-nums py-2.5 text-right">{quorum.totalDelegations}</td>
                    </tr>
                  </tbody>
                </table>
                <p
                  className={`mt-4 text-center text-xs font-semibold ${
                    quorum.hasQuorum ? "text-dorado" : "text-ladrillo-suave"
                  }`}
                >
                  {quorum.hasQuorum
                    ? "Quórum alcanzado"
                    : `Faltan ${quorum.missingForQuorum} para quórum`}
                </p>
              </div>
            </section>
          ) : null}

          {/* 1C. SESIÓN EN CURSO */}
          {sessionStarted ? (
            <>
              {/* BLOQUE SUPERIOR PRINCIPAL: CAUCUS / DEBATE ACTIVO O ORADOR ACTUAL */}
              {activeCaucus ? (
                <section className="rounded-[24px] bg-marino p-6 text-crema shadow-[0_20px_48px_rgba(17,34,66,0.2)] sm:p-8 space-y-6">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
                    {!activeCaucus.unlimited ? (
                      <div className="text-center md:col-span-5">
                        <span
                          className={`tabular-nums text-[68px] font-light leading-none sm:text-[84px] ${
                            activeCaucus.remainingSec <= 60 && activeCaucus.running
                              ? "text-ladrillo-suave"
                              : "text-crema"
                          }`}
                        >
                          {formatClock(activeCaucus.remainingSec)}
                        </span>
                      </div>
                    ) : null}

                    <div
                      className={
                        activeCaucus.unlimited ? "md:col-span-12 space-y-2" : "md:col-span-7 space-y-4"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                            Modo de debate activo
                          </p>
                          <h2 className="text-2xl font-light uppercase tracking-[0.04em] sm:text-3xl">
                            {activeCaucus.label}
                          </h2>
                          <p className="text-xs text-crema/75">{activeCaucus.topic}</p>
                        </div>
                        <Button
                          type="button"
                          variant="glass"
                          size="sm"
                          onClick={() => {
                            stopCaucusLoop();
                            logEvent("Cierre", `Finalizado ${activeCaucus.label}.`);
                            setActiveCaucus(null);
                            setPhaseLabel(
                              isUn ? "Lista de Oradores · Protocolo ONU" : "Debate en Pleno"
                            );
                          }}
                        >
                          Cerrar modo ×
                        </Button>
                      </div>

                      {!activeCaucus.unlimited ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() =>
                              setActiveCaucus((prev) =>
                                prev
                                  ? { ...prev, remainingSec: Math.max(0, prev.remainingSec - 60) }
                                  : null
                              )
                            }
                          >
                            -1:00
                          </Button>
                          <Button type="button" size="sm" onClick={toggleCaucusTimer}>
                            {activeCaucus.running ? "Pausar" : "Iniciar"}
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => {
                              stopCaucusLoop();
                              caucusEndTsRef.current = null;
                              setActiveCaucus((prev) =>
                                prev
                                  ? { ...prev, remainingSec: prev.durationSec, running: false }
                                  : null
                              );
                            }}
                          >
                            Reiniciar
                          </Button>

                          {isUn && !activeCaucus.extended ? (
                            <div className="ml-auto flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={Math.max(1, activeCaucus.initialMinutes - 1)}
                                value={caucusExtensionInput}
                                onChange={(e) =>
                                  setCaucusExtensionInput(Number(e.target.value) || 1)
                                }
                                className="w-16 rounded-[8px] border border-crema/25 bg-marino-elevado px-2 py-1 text-xs text-crema"
                              />
                              <Button
                                type="button"
                                variant="glass"
                                size="sm"
                                onClick={extendActiveUnCaucus}
                              >
                                Extensión ({caucusExtensionInput} min)
                              </Button>
                            </div>
                          ) : isUn ? (
                            <span className="ml-auto text-[11px] text-crema/65">
                              Extensión única utilizada
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Registro rápido de participaciones a Mano Alzada (Moderado / Formal / Debate General / Round Robin) */}
                  {activeCaucus.kind !== "unmoderated" && activeCaucus.kind !== "simple_debate" ? (
                    <div className="grid grid-cols-1 gap-5 border-t border-crema/12 pt-5 md:grid-cols-12">
                      <div className="space-y-3 md:col-span-6">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dorado">
                          Registrar participación (Mano Alzada)
                        </p>
                        <div className="flex gap-2">
                          <select
                            value={mcRegisterId}
                            onChange={(e) => setMcRegisterId(e.target.value)}
                            className="flex-1 rounded-[12px] border border-crema/20 bg-marino-elevado px-3.5 py-2.5 text-sm text-crema"
                          >
                            {delegations.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                          <Button type="button" onClick={registerMcParticipation}>
                            + Registrar
                          </Button>
                        </div>
                        <p className="text-xs text-crema/70">
                          Total de participaciones en este bloque:{" "}
                          <strong className="tabular-nums text-dorado">
                            {activeCaucus.mcList.length}
                          </strong>
                        </p>
                      </div>

                      <div className="md:col-span-6">
                        <p className="mb-2 text-[11px] uppercase tracking-[0.12em] text-crema/60">
                          Últimas delegaciones en participar
                        </p>
                        {activeCaucus.mcList.length === 0 ? (
                          <p className="text-xs text-crema/55">Sin participaciones registradas.</p>
                        ) : (
                          <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                            {activeCaucus.mcList.slice(0, 8).map((id, idx) => (
                              <div
                                key={`${id}-${idx}`}
                                className={`rounded-[10px] px-3 py-1.5 text-xs ${
                                  idx === 0
                                    ? "bg-dorado/20 font-semibold text-dorado"
                                    : "bg-crema/5 text-crema/85"
                                }`}
                              >
                                {delegationById.get(id)?.name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : (
                /* ORADOR ACTUAL (estilo MUN Manager líneas 362–427) */
                <section className="rounded-[24px] bg-marino p-6 text-crema shadow-[0_20px_48px_rgba(17,34,66,0.2)] sm:p-8 space-y-6">
                  {!currentSpeakerEntry ? (
                    <div className="py-6 text-center space-y-2">
                      <h2 className="text-2xl font-light text-crema">No hay oradores en turno.</h2>
                      <p className="text-sm font-light text-crema/70">
                        Agrega delegaciones en la <strong>Lista de Oradores</strong> abajo o carga la
                        ronda de <strong>Posicionamientos (A–Z)</strong>.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
                        <div className="text-center md:col-span-5 md:text-left">
                          <span
                            className={`tabular-nums text-[68px] font-light leading-none sm:text-[84px] ${
                              timerRemainingSec <= 15 && timerRemainingSec > 0
                                ? "text-ladrillo-suave"
                                : "text-crema"
                            }`}
                          >
                            {formatClock(timerRemainingSec)}
                          </span>
                        </div>
                        <div className="text-center md:col-span-7 md:text-right">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado">
                            Orador actual
                          </p>
                          <h2 className="mt-1 text-3xl font-light uppercase tracking-[0.04em] sm:text-4xl">
                            {delegationById.get(currentSpeakerEntry.delegationId)?.name}
                          </h2>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-crema/12 pt-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() =>
                              setSpeakerEntries((prev) =>
                                prev.filter((e) => e.id !== currentSpeakerEntry.id)
                              )
                            }
                          >
                            Quitar ×
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => resetSpeakerTimer()}
                          >
                            Reiniciar
                          </Button>
                          <Button type="button" size="sm" onClick={toggleSpeakerTimer}>
                            {timerRunning ? "Pausar" : "Iniciar"}
                          </Button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => openPostSpeech("sp")}
                          >
                            Sesión Ext.
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => openPostSpeech("p")}
                          >
                            Preguntas
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => openPostSpeech("c")}
                          >
                            Comentarios
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => openPostSpeech("m")}
                          >
                            Mesa
                          </Button>
                          <Button type="button" size="sm" onClick={advanceToNextSpeaker}>
                            Siguiente →
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* PANEL POST-DISCURSO (cuando cede a Preguntas / Comentarios / Sesión Ext.) */}
              {postSpeech ? (
                <section className="rounded-[20px] border border-dorado/40 bg-marino-elevado p-5 text-crema space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-dorado">{postSpeech.label}</h3>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setPostSpeech(null);
                        advanceToNextSpeaker();
                      }}
                    >
                      Finalizar y pasar al siguiente →
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                    <div className="flex gap-2 md:col-span-6">
                      <select
                        value={postSpeechAddId}
                        onChange={(e) => setPostSpeechAddId(e.target.value)}
                        className="flex-1 rounded-[12px] border border-crema/20 bg-marino px-3 py-2 text-xs text-crema"
                      >
                        {delegations.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <Button type="button" size="sm" onClick={registerPostSpeechParticipant}>
                        + Agregar
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 md:col-span-6">
                      {postSpeech.participants.length === 0 ? (
                        <span className="text-xs text-crema/60">Sin participaciones aún</span>
                      ) : (
                        postSpeech.participants.map((id, i) => (
                          <span
                            key={`${id}-${i}`}
                            className="rounded-full bg-crema/10 px-3 py-1 text-xs text-crema"
                          >
                            {delegationById.get(id)?.name}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </section>
              ) : null}

              {/* FILA INFERIOR DE 2 COLUMNAS EXACTAS (50% / 50% estilo MUN Manager) */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* COLUMNA IZQUIERDA (6 cols): Lista de Oradores + Protocolo en Sala */}
                <div className="space-y-6 lg:col-span-6">
                  <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-lg font-medium text-marino">
                        Lista de Oradores
                        <span className="rounded-full bg-marino px-2.5 py-0.5 text-xs font-semibold text-dorado">
                          {queuedSpeakers.length + (currentSpeakerEntry ? 1 : 0)}
                        </span>
                        {speakerListSuspended ? (
                          <span className="text-xs font-semibold text-ladrillo">(Suspendida)</span>
                        ) : null}
                      </h3>
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={loadAlphabeticalPositioning}
                        >
                          Posicionamientos A–Z
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSpeakerListSuspended((v) => !v)}
                        >
                          {speakerListSuspended ? "Reanudar" : "Suspender"}
                        </Button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Select
                        value={selectedAddSpeakerId}
                        onChange={(e) => setSelectedAddSpeakerId(e.target.value)}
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
                        + Agregar
                      </Button>
                    </div>

                    <div className="max-h-[260px] divide-y divide-marino/10 overflow-y-auto rounded-[14px] border border-marino/10 bg-crema">
                      {queuedSpeakers.length === 0 ? (
                        <p className="p-5 text-center text-xs text-marino/60">
                          No hay delegaciones en cola.
                        </p>
                      ) : (
                        queuedSpeakers.map((entry, idx) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                          >
                            <span className="font-medium text-marino">
                              <strong className="mr-2 tabular-nums text-marino/55">
                                {idx + 1}.
                              </strong>
                              {delegationById.get(entry.delegationId)?.name}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveQueuedSpeaker(entry.id, -1)}
                                className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-marino/65 hover:bg-marino/10"
                                title="Subir"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                onClick={() => moveQueuedSpeaker(entry.id, 1)}
                                className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-marino/65 hover:bg-marino/10"
                                title="Bajar"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSpeakerEntries((prev) => prev.filter((e) => e.id !== entry.id))
                                }
                                className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-ladrillo hover:bg-ladrillo/10"
                                title="Quitar"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Presets de tiempo de orador idénticos a MUN Manager */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] uppercase tracking-[0.08em] text-marino/60">
                        Tiempo de discurso:
                      </span>
                      {[30, 60, 90, 120].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => resetSpeakerTimer(sec)}
                          className={`cursor-pointer rounded-full px-3 py-1 text-xs tabular-nums ${
                            timerDurationSec === sec
                              ? "bg-marino font-semibold text-dorado"
                              : "border border-marino/20 text-marino hover:border-marino"
                          }`}
                        >
                          {formatClock(sec)}
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* PROTOCOLO EN SALA (Puntos, Evidencia, Notas Diplomáticas, Escritura/Resolutivo) */}
                  <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
                        Protocolo en sala ({isUn ? "ONU" : "Plenario"})
                      </h3>
                      <div className="flex gap-1">
                        {(
                          [
                            ["puntos", "Puntos / Derechos"],
                            ["notas", `Notas (${diplomaticNotes.length})`],
                            ["resolutivo", isUn ? "Flujo ONU" : "Escritura / Hoja"],
                          ] as [ProtocolSubDrawer, string][]
                        ).map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setProtocolDrawer(k)}
                            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium ${
                              protocolDrawer === k
                                ? "bg-marino text-dorado"
                                : "border border-marino/15 text-marino/75 hover:border-marino"
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {protocolDrawer === "puntos" ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {(isUn ? UN_POINTS : PLENARY_POINTS).map((pt) => (
                            <Button
                              key={pt.key}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                logEvent("Punto", `${pt.label} atendido.`);
                                setAlert({ type: "ok", text: `${pt.label} registrado.` });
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
                                logEvent("Derecho a Réplica", "Derecho a Réplica aprobado vía nota.");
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
                                  logEvent("Derecho", `${r.label} concedido.`);
                                  setAlert({ type: "ok", text: `${r.label} registrado.` });
                                }}
                              >
                                {r.label}
                              </Button>
                            ))
                          )}
                        </div>

                        {isUn ? (
                          <div className="space-y-2 border-t border-marino/10 pt-3">
                            <p className="text-xs font-semibold text-marino">
                              Punto de Evidencia (1 sesión para presentar fuente)
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Select
                                value={evidenceTargetId}
                                onChange={(e) => setEvidenceTargetId(e.target.value)}
                                className="max-w-[180px] !py-1.5 !text-xs"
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
                                placeholder="Dato cuestionado"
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
                                      sessionRaised: currentSessionNumber,
                                      status: "pending",
                                    },
                                    ...prev,
                                  ]);
                                  logEvent(
                                    "Punto de Evidencia",
                                    `Fuente solicitada a ${del.name}: ${evidenceClaim.trim()}`
                                  );
                                  setEvidenceClaim("");
                                }}
                              >
                                Registrar
                              </Button>
                            </div>
                            {evidenceChallenges.map((ev) => (
                              <div
                                key={ev.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-marino/12 bg-crema px-3 py-2 text-xs"
                              >
                                <span>
                                  <strong>{ev.delegationName}:</strong> {ev.claim}
                                </span>
                                {ev.status === "pending" ? (
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEvidenceChallenges((p) =>
                                          p.map((x) =>
                                            x.id === ev.id ? { ...x, status: "verified" } : x
                                          )
                                        )
                                      }
                                      className="cursor-pointer rounded border border-marino/25 px-2 py-0.5 text-[11px] text-marino"
                                    >
                                      Válida ✓
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEvidenceChallenges((p) =>
                                          p.map((x) =>
                                            x.id === ev.id ? { ...x, status: "sanctioned" } : x
                                          )
                                        );
                                        recordSanction({
                                          delegationId: ev.delegationId,
                                          kind: "admonition",
                                          note: `Sin fuente (Punto de Evidencia): ${ev.claim}`,
                                        });
                                      }}
                                      className="cursor-pointer rounded bg-ladrillo px-2 py-0.5 text-[11px] text-crema"
                                    >
                                      Amonestar
                                    </button>
                                  </div>
                                ) : (
                                  <span className="font-semibold text-marino/65">
                                    {ev.status === "verified" ? "✓ Válida" : "Amonestada"}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {protocolDrawer === "notas" ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <Select
                            value={noteFromId}
                            onChange={(e) => setNoteFromId(e.target.value)}
                            className="!py-2 !text-xs"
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
                            className="!py-2 !text-xs"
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
                            placeholder="Asunto de la nota diplomática"
                            className="sm:col-span-2 !py-2 !text-xs"
                          />
                          <div className="sm:col-span-2 flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                if (!noteSummary.trim()) return;
                                const from = delegationById.get(noteFromId)?.name ?? "Delegación";
                                const to =
                                  noteToId === "MESA"
                                    ? "Mesa Directiva"
                                    : delegationById.get(noteToId)?.name ?? "Delegación";
                                setDiplomaticNotes((p) => [
                                  {
                                    id: `n-${Date.now()}`,
                                    at: new Date().toLocaleTimeString("es-MX", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    }),
                                    from,
                                    to,
                                    summary: noteSummary.trim(),
                                    status: "pending",
                                  },
                                  ...p,
                                ]);
                                logEvent("Nota Diplomática", `${from} → ${to}: ${noteSummary.trim()}`);
                                setNoteSummary("");
                              }}
                            >
                              Registrar nota
                            </Button>
                          </div>
                        </div>
                        <div className="max-h-44 space-y-1.5 overflow-y-auto">
                          {diplomaticNotes.map((n) => (
                            <div
                              key={n.id}
                              className="flex items-center justify-between gap-2 rounded-[10px] border border-marino/12 bg-crema px-3 py-2 text-xs"
                            >
                              <div>
                                <strong>
                                  {n.from} → {n.to}:
                                </strong>{" "}
                                {n.summary}
                              </div>
                              {n.status === "pending" ? (
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDiplomaticNotes((p) =>
                                        p.map((x) =>
                                          x.id === n.id ? { ...x, status: "approved" } : x
                                        )
                                      )
                                    }
                                    className="cursor-pointer rounded bg-marino px-2 py-0.5 text-[10px] text-dorado"
                                  >
                                    Autorizar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDiplomaticNotes((p) =>
                                        p.map((x) =>
                                          x.id === n.id ? { ...x, status: "denied" } : x
                                        )
                                      )
                                    }
                                    className="cursor-pointer rounded border border-ladrillo/40 px-2 py-0.5 text-[10px] text-ladrillo"
                                  >
                                    Denegar
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] font-semibold uppercase text-marino/65">
                                  {n.status === "approved" ? "Autorizada" : "Denegada"}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {protocolDrawer === "resolutivo" ? (
                      isUn ? (
                        <div className="space-y-3 text-xs">
                          {resolutions.map((doc) => {
                            const wp = evaluateWorkingPaperEndorsement(
                              doc.endorsersCount,
                              quorum.presentVoting
                            );
                            const dr = evaluateDraftResolutionEligibility({
                              sponsorsCount: doc.sponsorsCount,
                              signatoriesCount: doc.signatoriesCount,
                            });
                            const am = evaluateAmendment({
                              supportersCount: doc.amendmentSupporters,
                              presentVoting: quorum.presentVoting,
                            });
                            return (
                              <div
                                key={doc.id}
                                className="rounded-[12px] border border-marino/12 bg-crema p-3.5 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <strong>{doc.title}</strong>
                                  <Select
                                    value={doc.stage}
                                    onChange={(e) =>
                                      setResolutions((p) =>
                                        p.map((r) =>
                                          r.id === doc.id
                                            ? {
                                                ...r,
                                                stage: e.target
                                                  .value as ResolutionTrackerItem["stage"],
                                              }
                                            : r
                                        )
                                      )
                                    }
                                    className="max-w-[210px] !py-1 !text-xs"
                                  >
                                    {UN_RESOLUTION_STAGES.map((st) => (
                                      <option key={st.key} value={st.key}>
                                        {st.label}
                                      </option>
                                    ))}
                                  </Select>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <label className="space-y-1">
                                    <span>Aval 1/3 (req {wp.required})</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={doc.endorsersCount}
                                      onChange={(e) =>
                                        setResolutions((p) =>
                                          p.map((r) =>
                                            r.id === doc.id
                                              ? { ...r, endorsersCount: Number(e.target.value) || 0 }
                                              : r
                                          )
                                        )
                                      }
                                      className="w-full rounded border border-marino/20 px-2 py-1"
                                    />
                                  </label>
                                  <label className="space-y-1">
                                    <span>Patroc. (req 3)</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={doc.sponsorsCount}
                                      onChange={(e) =>
                                        setResolutions((p) =>
                                          p.map((r) =>
                                            r.id === doc.id
                                              ? { ...r, sponsorsCount: Number(e.target.value) || 0 }
                                              : r
                                          )
                                        )
                                      }
                                      className="w-full rounded border border-marino/20 px-2 py-1"
                                    />
                                  </label>
                                  <label className="space-y-1">
                                    <span>Enm. 15% (req {am.requiredToDebate})</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={doc.amendmentSupporters}
                                      onChange={(e) =>
                                        setResolutions((p) =>
                                          p.map((r) =>
                                            r.id === doc.id
                                              ? {
                                                  ...r,
                                                  amendmentSupporters: Number(e.target.value) || 0,
                                                }
                                              : r
                                          )
                                        )
                                      }
                                      className="w-full rounded border border-marino/20 px-2 py-1"
                                    />
                                  </label>
                                </div>
                                <p className="text-[11px] text-marino/70">
                                  {wp.qualified ? "✓ 1/3 avalado" : "Falta aval 1/3"} ·{" "}
                                  {dr.qualified ? "✓ Listo p/Anteproyecto" : dr.reason} ·{" "}
                                  {am.canDebate
                                    ? `✓ Enmienda debatible (2/3: ${am.qualifiedThreshold})`
                                    : "Sin 15% enmienda"}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-3 text-xs">
                          <Select
                            value={plenaryDocStage}
                            onChange={(e) => {
                              const val = e.target
                                .value as (typeof PLENARY_RESOLUTION_STAGES)[number]["key"];
                              setPlenaryDocStage(val);
                              const lbl =
                                PLENARY_RESOLUTION_STAGES.find((s) => s.key === val)?.label ?? val;
                              setPhaseLabel(lbl);
                              logEvent("Flujo Plenario", lbl);
                            }}
                            className="!py-2 !text-xs"
                          >
                            {PLENARY_RESOLUTION_STAGES.map((st) => (
                              <option key={st.key} value={st.key}>
                                {st.label}
                              </option>
                            ))}
                          </Select>
                          <div>
                            <p className="mb-1.5 font-semibold text-marino">
                              Comité de Escritura ({writingCommitteeIds.length} con Oficial de
                              Conferencias):
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {delegations.map((d) => {
                                const active = writingCommitteeIds.includes(d.id);
                                return (
                                  <button
                                    key={d.id}
                                    type="button"
                                    onClick={() =>
                                      setWritingCommitteeIds((p) =>
                                        p.includes(d.id)
                                          ? p.filter((x) => x !== d.id)
                                          : [...p, d.id]
                                      )
                                    }
                                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] ${
                                      active
                                        ? "bg-marino font-semibold text-dorado"
                                        : "border border-marino/20 bg-crema text-marino"
                                    }`}
                                  >
                                    {d.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div className="space-y-2 border-t border-marino/10 pt-2.5">
                            <p className="font-semibold text-marino">
                              Enmiendas a discreción de la Mesa (Art. 1.9 — no se votan):
                            </p>
                            <div className="flex gap-1.5">
                              <Select
                                value={plenaryAmendFrom}
                                onChange={(e) => setPlenaryAmendFrom(e.target.value)}
                                className="max-w-[160px] !py-1.5 !text-xs"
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
                                placeholder="Cambio específico"
                                className="flex-1 !py-1.5 !text-xs"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                  if (!plenaryAmendText.trim()) return;
                                  const from =
                                    delegationById.get(plenaryAmendFrom)?.name ?? "Representación";
                                  setPlenaryAmendments((p) => [
                                    {
                                      id: `pa-${Date.now()}`,
                                      from,
                                      text: plenaryAmendText.trim(),
                                      decision: "pending",
                                    },
                                    ...p,
                                  ]);
                                  setPlenaryAmendText("");
                                }}
                              >
                                +
                              </Button>
                            </div>
                            {plenaryAmendments.map((am) => (
                              <div
                                key={am.id}
                                className="flex items-center justify-between gap-2 rounded bg-crema px-2.5 py-1.5"
                              >
                                <span>
                                  <strong>{am.from}:</strong> {am.text}
                                </span>
                                {am.decision === "pending" ? (
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPlenaryAmendments((p) =>
                                          p.map((x) =>
                                            x.id === am.id ? { ...x, decision: "accepted" } : x
                                          )
                                        )
                                      }
                                      className="cursor-pointer rounded bg-marino px-2 py-0.5 text-[10px] text-dorado"
                                    >
                                      Aceptar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPlenaryAmendments((p) =>
                                          p.map((x) =>
                                            x.id === am.id ? { ...x, decision: "rejected" } : x
                                          )
                                        )
                                      }
                                      className="cursor-pointer rounded border border-ladrillo/40 px-2 py-0.5 text-[10px] text-ladrillo"
                                    >
                                      Rechazar
                                    </button>
                                  </div>
                                ) : (
                                  <span className="font-semibold text-marino/65">
                                    {am.decision === "accepted" ? "✓ Incorporada" : "Rechazada"}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    ) : null}
                  </section>
                </div>

                {/* COLUMNA DERECHA (6 cols): Siguiente Orador + Votación rápida + Modo de Debate + N° Sesión + Amonestaciones */}
                <div className="space-y-6 lg:col-span-6">
                  {queuedSpeakers[0] ? (
                    <div className="flex items-center justify-between rounded-[18px] bg-marino px-6 py-4 text-crema">
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-dorado">
                        Siguiente orador
                      </span>
                      <strong className="text-base font-medium">
                        {delegationById.get(queuedSpeakers[0].delegationId)?.name}
                      </strong>
                    </div>
                  ) : null}

                  {/* Tarjeta unificada estilo MUN Manager (Votación rápida + Modo de Debate + N° Sesión + Amonestaciones) */}
                  <div className="divide-y divide-marino/12 rounded-[22px] border border-marino/12 bg-crema-elevada">
                    {/* Votación rápida de mociones */}
                    <section className="p-6 space-y-4">
                      <div>
                        <h3 className="text-lg font-medium text-marino">Votación rápida</h3>
                        <p className="text-xs text-marino/65">
                          Se consideran los presentes ({quorum.presentTotal}). Simple: A favor &gt;
                          En contra.
                        </p>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <label className="space-y-1">
                          <input
                            type="number"
                            min={0}
                            max={quorum.presentTotal}
                            value={quickYes}
                            onChange={(e) => setQuickYes(Math.max(0, Number(e.target.value) || 0))}
                            className="tabular-nums w-full rounded-[10px] border border-marino/20 bg-crema px-3 py-2 text-lg font-medium text-marino"
                          />
                          <span className="block text-xs font-semibold text-marino">✓ A Favor</span>
                        </label>
                        <label className="space-y-1">
                          <input
                            type="number"
                            min={0}
                            max={quorum.presentTotal}
                            value={quickNo}
                            onChange={(e) => setQuickNo(Math.max(0, Number(e.target.value) || 0))}
                            className="tabular-nums w-full rounded-[10px] border border-marino/20 bg-crema px-3 py-2 text-lg font-medium text-marino"
                          />
                          <span className="block text-xs font-semibold text-marino">✕ En Contra</span>
                        </label>
                        <label className="space-y-1">
                          <input
                            type="number"
                            min={0}
                            max={quorum.presentTotal}
                            value={quickAbs}
                            onChange={(e) => setQuickAbs(Math.max(0, Number(e.target.value) || 0))}
                            className="tabular-nums w-full rounded-[10px] border border-marino/20 bg-crema px-3 py-2 text-lg font-medium text-marino"
                          />
                          <span className="block text-xs font-medium text-marino/75">
                            ○ Abstenciones
                          </span>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-3 text-xs text-marino">
                          {(
                            [
                              ["simple", "Simple"],
                              ["absolute", "Absoluta"],
                              ["qualified", "Calificada"],
                            ] as [MajorityKind, string][]
                          ).map(([k, lbl]) => (
                            <label key={k} className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="radio"
                                name="quickMaj"
                                checked={quickMajority === k}
                                onChange={() => setQuickMajority(k)}
                              />
                              {lbl}
                            </label>
                          ))}
                        </div>
                        {quickYes + quickNo + quickAbs > quorum.presentTotal ? (
                          <span className="text-xs font-semibold text-ladrillo">
                            Los votos exceden los presentes
                          </span>
                        ) : quickYes + quickNo + quickAbs > 0 ? (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              quickVoteEval.passed
                                ? "bg-marino text-dorado"
                                : "bg-ladrillo/15 text-ladrillo"
                            }`}
                          >
                            {quickVoteEval.passed ? "✓ Moción aprobada" : "✕ Moción rechazada"}
                          </span>
                        ) : null}
                      </div>
                      {quickVoteEval.abstentionsExceededHalf ? (
                        <p className="text-[11px] font-medium text-ladrillo">
                          Aviso ONU (p. 6): las abstenciones superan el 50% de los posibles votos.
                        </p>
                      ) : null}
                    </section>

                    {/* Modo de Debate (1 clic) */}
                    <section className="p-6 space-y-3">
                      <div>
                        <h3 className="text-lg font-medium text-marino">Modo de Debate</h3>
                        <p className="text-xs text-marino/65">
                          {isUn
                            ? "Caucus de 5 a 25 min o Debate General."
                            : "Debate Formal / Simple (10–25 min, secundado) o Round Robin (≤1:30)."}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <Input
                          value={caucusTopicInput}
                          onChange={(e) => setCaucusTopicInput(e.target.value)}
                          placeholder="Subtópico opcional"
                          className="sm:col-span-8 !py-2 !text-xs"
                        />
                        <Input
                          type="number"
                          min={isUn ? 5 : 10}
                          max={25}
                          value={caucusMinutesInput}
                          onChange={(e) => setCaucusMinutesInput(Number(e.target.value) || 10)}
                          title="Duración en minutos"
                          className="sm:col-span-4 !py-2 !text-xs"
                        />
                        {!isUn ? (
                          <>
                            <Select
                              value={caucusProposerId}
                              onChange={(e) => setCaucusProposerId(e.target.value)}
                              className="sm:col-span-6 !py-1.5 !text-xs"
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
                              className="sm:col-span-6 !py-1.5 !text-xs"
                            >
                              {delegations.map((d) => (
                                <option key={d.id} value={d.id}>
                                  Secunda: {d.name}
                                </option>
                              ))}
                            </Select>
                            <div className="flex items-center gap-2 sm:col-span-12">
                              <span className="text-[11px] text-marino/70">Round Robin (seg):</span>
                              <input
                                type="number"
                                min={15}
                                max={90}
                                value={roundRobinSecInput}
                                onChange={(e) =>
                                  setRoundRobinSecInput(Number(e.target.value) || 60)
                                }
                                className="w-16 rounded-[8px] border border-marino/20 bg-crema px-2 py-1 text-xs"
                              />
                              <Select
                                value={roundRobinOrder}
                                onChange={(e) =>
                                  setRoundRobinOrder(
                                    e.target.value as "alphabetical" | "clockwise"
                                  )
                                }
                                className="max-w-[160px] !py-1 !text-xs"
                              >
                                <option value="alphabetical">Alfabético</option>
                                <option value="clockwise">Sentido horario</option>
                              </Select>
                            </div>
                          </>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {isUn ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("moderated")}
                            >
                              Caucus Moderado
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("unmoderated")}
                            >
                              Caucus Inmoderado
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("general_debate")}
                            >
                              Debate General
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("formal_debate")}
                            >
                              Debate Formal
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("simple_debate")}
                            >
                              Debate Simple
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDebateMode("round_robin")}
                            >
                              Round Robin
                            </Button>
                          </>
                        )}
                      </div>
                    </section>

                    {/* N° Sesión (exacto como MUN Manager líneas 648–682) */}
                    <section className="p-6 space-y-3">
                      <div>
                        <h3 className="text-lg font-medium text-marino">
                          {currentSessionNumber}° Sesión{" "}
                          {currentSession.startedAt ? (
                            <span className="text-xs font-normal text-marino/60">
                              · Inició {currentSession.startedAt}
                            </span>
                          ) : null}
                        </h3>
                        <p className="mt-1 text-xs text-marino/75">
                          <strong>{committee.name}</strong> · Tópico {activeTopicLetter}:{" "}
                          <em>{activeTopicTitle}</em>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={sessionStatus !== "closed"}
                          onClick={startNextSession}
                        >
                          Nueva Sesión
                        </Button>
                        {!isUn ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={sessionStatus === "closed"}
                            onClick={() => {
                              const next = sessionStatus === "suspended" ? "open" : "suspended";
                              setSessionStatus(next);
                              setPhaseLabel(
                                next === "suspended"
                                  ? "Sesión pospuesta · Espacio no protocolario"
                                  : "Sesión reanudada"
                              );
                            }}
                          >
                            {sessionStatus === "suspended" ? "Reanudar Sesión" : "Posponer Sesión"}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={sessionStatus === "closed"}
                          onClick={closeCurrentSession}
                        >
                          Cerrar Sesión
                        </Button>
                      </div>
                    </section>

                    {/* Amonestaciones y Llamadas (acumuladas por comité) */}
                    <section className="p-6 space-y-3">
                      <div>
                        <h3 className="text-lg font-medium text-marino">
                          Amonestaciones y Llamadas
                        </h3>
                        <p className="text-xs text-marino/65">
                          {isUn
                            ? "Por comité · 1ª sin premio · 2ª fuera de sesión · 3ª expulsión."
                            : "Por comité · 3 llamadas = 1 amonestación automática · 1ª sin premio · 2ª observador 1 sesión · 3ª expulsión."}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <Select
                          value={sanctionDelegationId}
                          onChange={(e) => setSanctionDelegationId(e.target.value)}
                          className="sm:col-span-5 !py-2 !text-xs"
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
                          className="sm:col-span-4 !py-2 !text-xs"
                        >
                          <option value="warning_call">Llamada de atención</option>
                          <option value="admonition">Amonestación</option>
                          <option value="direct_admonition">Amonestación directa</option>
                        </Select>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          className="sm:col-span-3"
                          onClick={() => recordSanction()}
                        >
                          Aplicar
                        </Button>
                        <Input
                          value={sanctionNote}
                          onChange={(e) => setSanctionNote(e.target.value)}
                          placeholder="Motivo breve (opcional)"
                          className="sm:col-span-12 !py-1.5 !text-xs"
                        />
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {/* =====================================================================
          PESTAÑA 2: VOTACIÓN (5/7 split exacto de MUN Manager con rondas apiladas)
      ===================================================================== */}
      {tab === "votacion" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Columna Izquierda (5 cols): Turno actual + Configuración de la ronda */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 text-center space-y-5">
              {!voteOpen && voteRoundsHistory.length === 0 ? (
                <div className="space-y-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-marino/60">
                    Votación formal de documento
                  </p>
                  <Input
                    value={voteTitle}
                    onChange={(e) => setVoteTitle(e.target.value)}
                    placeholder="Título de la resolución o asunto"
                  />
                  <Button type="button" size="lg" onClick={() => beginVoteRound(1)}>
                    Comenzar con la votación (Ronda 1)
                  </Button>
                </div>
              ) : voteOpen && voteMode === "nominal" && nominalQueue.current ? (
                <div className="space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-marino/60">
                    Ronda {voteRound} · Orden alfabético ({nominalQueue.completedCount + 1}/
                    {nominalQueue.totalCount})
                  </p>
                  <h2 className="text-2xl font-light uppercase tracking-[0.04em] text-marino sm:text-3xl">
                    {nominalQueue.current.name}
                  </h2>
                  {nominalQueue.current.delegationType === "veto" &&
                  voteVetoEnabled &&
                  vetoConfigured ? (
                    <span className="inline-block rounded-full bg-marino px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-dorado">
                      Miembro con Derecho a Veto
                    </span>
                  ) : null}

                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <Button type="button" onClick={() => castNominalBallot("for")}>
                      ✓ A Favor
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => castNominalBallot("against")}
                    >
                      ✕ En Contra
                    </Button>
                    {permitirAbs && voteRound !== 3 ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => castNominalBallot("abstain")}
                      >
                        ○ Abstención
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex justify-center gap-2">
                    {permitirPass && voteRound !== 3 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={passedOrder.includes(nominalQueue.current.id)}
                        onClick={() => castNominalBallot("pass")}
                      >
                        ↷ Pasar
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => castNominalBallot("absent")}
                    >
                      Ausente
                    </Button>
                  </div>

                  {explanationAllowedInRound ? (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-marino">
                      <input
                        type="checkbox"
                        checked={daeChecked}
                        onChange={(e) => setDaeChecked(e.target.checked)}
                      />
                      Derecho a Explicación
                    </label>
                  ) : null}
                </div>
              ) : voteOpen && voteMode === "economic" ? (
                <div className="space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-marino/65">
                    Votación Económica (mano alzada · Elegibles: {eligibleVoters.length})
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-xs">
                      A Favor
                      <Input
                        type="number"
                        min={0}
                        max={eligibleVoters.length}
                        value={econFor}
                        onChange={(e) => setEconFor(Number(e.target.value) || 0)}
                      />
                    </label>
                    <label className="text-xs">
                      En Contra
                      <Input
                        type="number"
                        min={0}
                        max={eligibleVoters.length}
                        value={econAgainst}
                        onChange={(e) => setEconAgainst(Number(e.target.value) || 0)}
                      />
                    </label>
                    <label className="text-xs">
                      Abstenciones
                      <Input
                        type="number"
                        min={0}
                        max={eligibleVoters.length}
                        value={econAbstain}
                        onChange={(e) => setEconAbstain(Number(e.target.value) || 0)}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      const synth: BallotRecord[] = [];
                      let idx = 0;
                      for (let i = 0; i < econFor && idx < eligibleVoters.length; i += 1, idx += 1)
                        synth.push({ delegationId: eligibleVoters[idx].id, choice: "for" });
                      for (
                        let i = 0;
                        i < econAgainst && idx < eligibleVoters.length;
                        i += 1, idx += 1
                      )
                        synth.push({ delegationId: eligibleVoters[idx].id, choice: "against" });
                      for (
                        let i = 0;
                        i < econAbstain && idx < eligibleVoters.length;
                        i += 1, idx += 1
                      )
                        synth.push({ delegationId: eligibleVoters[idx].id, choice: "abstain" });
                      finalizeCurrentRoundSnapshot(synth, liveVoteEval);
                    }}
                  >
                    Cerrar y dictaminar resultado
                  </Button>
                </div>
              ) : latestRound ? (
                <div className="space-y-4 py-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-marino/65">
                    Resultados {latestRound.definitive ? "finales" : "parciales"} · Ronda{" "}
                    {latestRound.roundNo}
                  </p>
                  <h3
                    className={`text-xl font-semibold ${
                      latestRound.result === "approved" ? "text-marino" : "text-ladrillo"
                    }`}
                  >
                    {latestRound.result === "vetoed"
                      ? `Vetado por ${latestRound.vetoedBy.join(", ")}`
                      : latestRound.autoApprovedUnanimous
                        ? "Aprobado automáticamente por unanimidad (1ª ronda)"
                        : latestRound.result === "approved"
                          ? latestRound.definitive
                            ? "La resolución ha sido aprobada."
                            : "Existe la mayoría requerida."
                          : latestRound.definitive
                            ? "El anteproyecto no ha sido aprobado."
                            : "No existe la mayoría requerida."}
                  </h3>

                  <div className="flex flex-wrap justify-center gap-2">
                    {latestRound.daeList.length > 0 ? (
                      <Button type="button" variant="secondary" onClick={launchDaeSpeakers}>
                        Derechos a Explicación ({latestRound.daeList.length})
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => beginVoteRound(latestRound.roundNo)}
                    >
                      Reiniciar Ronda
                    </Button>
                    {latestRound.roundNo < 3 && !latestRound.autoApprovedUnanimous ? (
                      <Button
                        type="button"
                        onClick={() => beginVoteRound((latestRound.roundNo + 1) as 2 | 3)}
                      >
                        Siguiente Ronda →
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>

            {/* Configuración de la ronda (exacto como MUN Manager líneas 1046–1101) */}
            <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4 text-xs">
              <h3 className="text-base font-medium text-marino">Configuración de la ronda</h3>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Select
                  value={voteSubject}
                  onChange={(e) => setVoteSubject(e.target.value as VoteSubjectType)}
                  className="!py-2 !text-xs"
                >
                  <option value="resolution">Resolución / Anteproyecto</option>
                  <option value="amendment">Enmienda</option>
                  <option value="motion">Moción</option>
                </Select>
                <Select
                  value={voteMode}
                  onChange={(e) => setVoteMode(e.target.value as VoteMode)}
                  className="!py-2 !text-xs"
                >
                  <option value="nominal">Votación Nominal</option>
                  {!isUn ? <option value="economic">Votación Económica</option> : null}
                </Select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-marino">
                <input
                  type="checkbox"
                  checked={voteDefinitive}
                  onChange={(e) => setVoteDefinitive(e.target.checked)}
                />
                Ronda definitiva
              </label>

              <div className="space-y-1.5 border-t border-marino/10 pt-3">
                <p className="font-semibold text-marino">
                  Mayoría a utilizar{" "}
                  <span className="font-normal text-marino/70">
                    (
                    {liveVoteEval.thresholdRequired !== null
                      ? `necesarios: ${liveVoteEval.thresholdRequired}`
                      : "A favor > En contra"}
                    )
                  </span>
                </p>
                {(
                  [
                    ["simple", "Mayoría Simple (A favor > En contra)"],
                    ["absolute", "Mayoría Absoluta (50% + 1)"],
                    ["qualified", "Mayoría Calificada (2/3)"],
                  ] as [MajorityKind, string][]
                ).map(([k, lbl]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 text-marino">
                    <input
                      type="radio"
                      name="formalMaj"
                      checked={voteMajority === k}
                      onChange={() => setVoteMajority(k)}
                    />
                    {lbl}
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-marino/10 pt-3">
                <p className="font-semibold text-marino">Opciones de Voto</p>
                <label className="flex cursor-pointer items-center gap-2 text-marino">
                  <input
                    type="checkbox"
                    checked={permitirDae}
                    onChange={(e) => setPermitirDae(e.target.checked)}
                  />
                  Permitir derecho a explicación ({isUn ? "Ronda 1" : "Ronda 1 y 2"})
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-marino">
                  <input
                    type="checkbox"
                    checked={permitirAbs}
                    disabled={voteRound === 3}
                    onChange={(e) => setPermitirAbs(e.target.checked)}
                  />
                  Permitir abstenciones
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-marino">
                  <input
                    type="checkbox"
                    checked={permitirPass}
                    disabled={voteRound === 3}
                    onChange={(e) => setPermitirPass(e.target.checked)}
                  />
                  Permitir pasar de turno para votar al final de la ronda
                </label>
                {vetoConfigured ? (
                  <label className="flex cursor-pointer items-center gap-2 text-marino">
                    <input
                      type="checkbox"
                      checked={voteVetoEnabled}
                      onChange={(e) => setVoteVetoEnabled(e.target.checked)}
                    />
                    Derecho a veto (Consejo de Seguridad)
                  </label>
                ) : null}
              </div>
            </section>
          </div>

          {/* Columna Derecha (7 cols): ESTA RONDA + Rondas apiladas */}
          <div className="space-y-5 lg:col-span-7">
            <section className="grid grid-cols-1 gap-4 rounded-[22px] bg-marino p-6 text-center text-crema sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-3 sm:text-left">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-dorado">
                  Esta ronda
                </p>
                <p className="mt-1 text-xs text-crema/75">
                  Ronda {voteRound}
                  {voteDefinitive ? " · Definitiva" : ""}
                </p>
                <p className="mt-0.5 text-[11px] text-crema/60">
                  Restantes: {voteOpen ? nominalQueue.remaining.length : 0}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:col-span-9">
                <div className="rounded-[14px] bg-dorado p-3 text-marino">
                  <p className="tabular-nums text-3xl font-semibold">{liveVoteEval.votesFor}</p>
                  <p className="text-[11px] font-bold uppercase">✓ A Favor</p>
                </div>
                <div className="rounded-[14px] border-2 border-crema/50 bg-marino-elevado p-3 text-crema">
                  <p className="tabular-nums text-3xl font-semibold">{liveVoteEval.votesAgainst}</p>
                  <p className="text-[11px] font-bold uppercase">✕ En Contra</p>
                </div>
                <div className="rounded-[14px] border border-dashed border-crema/35 p-3 text-crema/85">
                  <p className="tabular-nums text-3xl font-light">{liveVoteEval.votesAbstain}</p>
                  <p className="text-[11px] uppercase">○ Abst.</p>
                </div>
              </div>
            </section>

            {voteRoundsHistory.map((r) => (
              <article
                key={r.roundNo}
                className="rounded-[20px] border border-marino/12 bg-crema-elevada p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-medium text-marino">
                    Ronda {r.roundNo} {r.definitive ? "(Definitiva)" : ""}
                  </h3>
                  <span className="rounded-full bg-marino px-3 py-0.5 text-[11px] font-semibold uppercase text-dorado">
                    {r.result === "vetoed"
                      ? "Vetada"
                      : r.result === "approved"
                        ? "Aprobada"
                        : "Rechazada"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="mb-1.5 font-semibold text-marino">A Favor ({r.yes.length})</p>
                    <div className="flex flex-wrap gap-1">
                      {r.yes.map((id) => (
                        <span
                          key={id}
                          className="rounded-full bg-dorado/30 px-2.5 py-0.5 text-[11px] text-marino"
                        >
                          {delegationById.get(id)?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 font-semibold text-marino">En Contra ({r.no.length})</p>
                    <div className="flex flex-wrap gap-1">
                      {r.no.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-marino/35 px-2.5 py-0.5 text-[11px] text-marino"
                        >
                          {delegationById.get(id)?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 font-semibold text-marino/75">
                      Abstención ({r.abstain.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {r.abstain.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-dashed border-marino/30 px-2.5 py-0.5 text-[11px] text-marino/75"
                        >
                          {delegationById.get(id)?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ))}

            {voteRoundsHistory.length > 0 || voteOpen ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="!border-ladrillo/40 !text-ladrillo"
                  onClick={() => {
                    setVoteRoundsHistory([]);
                    setVoteOpen(false);
                    setBallots([]);
                    setPassedOrder([]);
                  }}
                >
                  Reiniciar Votación
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* =====================================================================
          PESTAÑA 3: BITÁCORA
      ===================================================================== */}
      {tab === "bitacora" ? (
        <MesaBitacoraPanel
          engine={committee.engine}
          delegations={delegations}
          sessions={sessions}
          currentSessionNumber={currentSessionNumber}
          sanctions={sanctions}
          events={events}
          onUpdateAttendance={setDelegationRoll}
        />
      ) : null}

      {/* =====================================================================
          PESTAÑA 4: ESTADÍSTICAS
      ===================================================================== */}
      {tab === "estadisticas" ? (
        <MesaEstadisticasPanel
          delegations={delegations}
          sessions={sessions}
          currentSessionNumber={currentSessionNumber}
        />
      ) : null}

      {/* =====================================================================
          PESTAÑA 5: CONFIGURACIÓN (Información + Tópicos A, B, C + Padrón)
      ===================================================================== */}
      {tab === "config" ? (
        <div className="space-y-6">
          {/* Información de la Comisión y Tópicos A / B / C (hasta 3 tópicos) */}
          <section className="grid grid-cols-1 gap-6 rounded-[22px] border border-marino/12 bg-crema-elevada p-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div>
                <h2 className="text-xl font-light text-marino">Información de la Comisión</h2>
                <p className="mt-1 text-xs text-marino/70">
                  Selecciona el tópico activo en discusión y administra hasta {MAX_COMMITTEE_TOPICS}{" "}
                  tópicos (Tópico A, B y C) con fecha de corte histórica opcional.
                </p>
              </div>

              {topics.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {topics.map((t, idx) => (
                    <label
                      key={t.id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium ${
                        activeTopic?.id === t.id
                          ? "border-marino bg-marino text-dorado"
                          : "border-marino/20 bg-crema text-marino"
                      }`}
                    >
                      <input
                        type="radio"
                        name="activeTopicRadio"
                        checked={activeTopic?.id === t.id}
                        onChange={() => {
                          setActiveTopicId(t.id);
                          logEvent("Agenda", `Tópico ${TOPIC_LETTERS[idx]} activado: ${t.title}`);
                        }}
                      />
                      Tópico {TOPIC_LETTERS[idx]}
                    </label>
                  ))}
                </div>
              ) : null}

              <div className="rounded-[14px] border border-marino/12 bg-crema p-4 space-y-2 text-xs">
                <p className="font-semibold text-marino">Dispositivos electrónicos en sala</p>
                <button
                  type="button"
                  onClick={() => {
                    const next = !electronicDevicesAuthorized;
                    setElectronicDevicesAuthorized(next);
                    logEvent(
                      "Dispositivos",
                      next
                        ? "Autorizados temporalmente para redacción resolutiva."
                        : "Prohibidos durante el debate."
                    );
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 font-medium ${
                    electronicDevicesAuthorized
                      ? "bg-dorado text-marino"
                      : "bg-marino text-crema"
                  }`}
                >
                  {electronicDevicesAuthorized
                    ? "Autorizados para redacción ✓"
                    : "Prohibidos en debate (activar permiso)"}
                </button>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="space-y-2">
                {topics.map((t, idx) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-3 rounded-[14px] border border-marino/12 bg-crema p-3.5 text-sm"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/60">
                        Tópico {TOPIC_LETTERS[idx]}
                        {t.historical_cutoff ? ` · Corte histórico: ${t.historical_cutoff}` : ""}
                      </p>
                      <p className="font-medium text-marino">{t.title}</p>
                      {t.description ? (
                        <p className="mt-0.5 text-xs text-marino/70">{t.description}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      disabled={isTopicPending}
                      onClick={() => handleDeleteTopic(t.id)}
                      className="cursor-pointer text-xs text-ladrillo hover:underline"
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>

              {topics.length < MAX_COMMITTEE_TOPICS ? (
                <form
                  onSubmit={handleAddTopic}
                  className="space-y-2.5 border-t border-marino/12 pt-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-marino/70">
                    Agregar Tópico {TOPIC_LETTERS[topics.length]} ({topics.length}/
                    {MAX_COMMITTEE_TOPICS})
                  </p>
                  <Input
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="Nombre del tópico"
                    required
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input
                      value={newTopicDesc}
                      onChange={(e) => setNewTopicDesc(e.target.value)}
                      placeholder="Descripción breve (opcional)"
                    />
                    <Input
                      type="date"
                      value={newTopicCutoff}
                      onChange={(e) => setNewTopicCutoff(e.target.value)}
                      title="Fecha de corte histórica opcional"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={isTopicPending}>
                    + Guardar Tópico {TOPIC_LETTERS[topics.length]}
                  </Button>
                </form>
              ) : null}
            </div>
          </section>

          {/* Contadores y Padrón estilo MUN Manager (5/7) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="grid grid-cols-3 gap-3 rounded-[20px] border border-marino/12 bg-crema-elevada p-5 text-center">
                <div>
                  <p className="tabular-nums text-3xl font-light text-marino">
                    {memberCount + vetoCount}
                  </p>
                  <p className="text-xs font-semibold text-marino/70">Miembros</p>
                </div>
                <div>
                  <p className="tabular-nums text-3xl font-light text-marino/70">{observerCount}</p>
                  <p className="text-xs font-semibold text-marino/70">Observadores</p>
                </div>
                <div>
                  <p className="tabular-nums text-3xl font-semibold text-marino">
                    {delegations.length}
                  </p>
                  <p className="text-xs font-semibold text-marino/70">Total</p>
                </div>
              </div>

              <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-5 space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-[0.1em] text-marino">
                  Mesa Directiva asignada
                </h3>
                {committee.staff.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded-[10px] bg-crema px-3.5 py-2 text-xs"
                  >
                    <span className="font-medium text-marino">{st.full_name}</span>
                    <span className="text-marino/65">{STAFF_ROLE_LABELS[st.staff_role]}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-5 space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-[0.1em] text-marino">
                  Padrón de delegaciones ({delegations.length})
                </h3>
                <Link
                  href={`/mun/${committee.slug}/documentos`}
                  className="text-xs font-medium text-marino underline"
                >
                  Compartir documentos PDF →
                </Link>
              </div>
              <div className="max-h-72 divide-y divide-marino/10 overflow-y-auto rounded-[12px] border border-marino/10 bg-crema">
                {delegations.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between px-4 py-2.5 text-xs"
                  >
                    <span className="font-medium text-marino">{d.name}</span>
                    <span className="text-marino/70">
                      {d.delegationType === "veto"
                        ? "Miembro · VETO"
                        : d.delegationType === "observer"
                          ? "Observador"
                          : "Miembro"}
                      {d.awardIneligible ? " · Sin premio" : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
