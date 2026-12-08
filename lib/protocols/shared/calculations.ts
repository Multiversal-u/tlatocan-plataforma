import type {
  AttendanceRecord,
  BallotChoice,
  BallotRecord,
  DelegationRecord,
  DelegationStanding,
  MajorityKind,
  ProtocolEngine,
  QuorumMetrics,
  SanctionRecord,
  SpeakerEntryRecord,
  VoteEvaluation,
  VoteSubjectType,
} from "./types";

/**
 * 50% + 1 (ej. de 15 -> 8, de 14 -> 8, de 10 -> 6)
 */
export function halfPlusOne(base: number): number {
  if (base <= 0) return 0;
  return Math.floor(base / 2) + 1;
}

/**
 * 2/3 redondeado hacia arriba (ej. de 15 -> 10, de 12 -> 8, de 10 -> 7)
 */
export function twoThirds(base: number): number {
  if (base <= 0) return 0;
  return Math.ceil((2 * base) / 3);
}

/**
 * Orden alfabético consistente en español de México
 */
export function sortDelegationsAlphabetically<T extends Pick<DelegationRecord, "name" | "sortKey">>(
  delegations: T[]
): T[] {
  return [...delegations].sort((a, b) =>
    (a.sortKey || a.name).localeCompare(b.sortKey || b.name, "es-MX", {
      sensitivity: "base",
    })
  );
}

/**
 * Calcula quórum y umbrales de mayorías para ambos motores.
 * - ONU: base de calificada/absoluta = presentes con derecho a voto (miembros y veto, no observadores).
 * - Plenario: calificada = 2/3 del comité; absoluta = 50%+1 del total establecido del comité.
 */
export function computeQuorumAndMajorities(params: {
  engine: ProtocolEngine;
  delegations: DelegationRecord[];
  attendance: AttendanceRecord[];
  establishedTotal?: number;
}): QuorumMetrics {
  const { engine, delegations, attendance, establishedTotal } = params;
  const activeDelegations = delegations.filter((d) => d.standing !== "expelled");
  const totalDelegations = activeDelegations.length;
  const attendanceMap = new Map(attendance.map((a) => [a.delegationId, a.status]));

  let presentVoting = 0;
  let presentOnly = 0;
  let absent = 0;

  for (const d of activeDelegations) {
    const status = attendanceMap.get(d.id) ?? "absent";
    const isObserver = d.delegationType === "observer" || d.standing === "observer_temp";
    if (status === "absent" || d.standing === "out_of_session") {
      absent += 1;
    } else if (status === "present_voting" && !isObserver) {
      presentVoting += 1;
    } else {
      presentOnly += 1;
    }
  }

  const presentTotal = presentVoting + presentOnly;
  const quorumBase =
    engine === "plenary" && establishedTotal && establishedTotal > 0
      ? establishedTotal
      : totalDelegations;
  const quorumRequired = halfPlusOne(quorumBase);
  const hasQuorum = quorumBase > 0 && presentTotal >= quorumRequired;
  const missingForQuorum = Math.max(0, quorumRequired - presentTotal);

  const qualifiedBase =
    engine === "plenary" ? quorumBase : presentVoting;
  const absoluteBase =
    engine === "plenary" ? quorumBase : presentVoting;

  return {
    totalDelegations,
    presentTotal,
    presentVoting,
    presentOnly,
    absent,
    quorumRequired,
    hasQuorum,
    missingForQuorum,
    qualifiedTwoThirds: twoThirds(qualifiedBase),
    absoluteHalfPlusOne: halfPlusOne(absoluteBase),
  };
}

/**
 * Determina qué delegaciones pueden votar un asunto dado.
 * - Observadores votan mociones de procedimiento, NO documentos oficiales ni Ronda 3.
 * - Expulsados o fuera de sesión nunca votan.
 */
export function getEligibleVoters(params: {
  delegations: DelegationRecord[];
  attendance: AttendanceRecord[];
  subjectType: VoteSubjectType;
  roundNo?: 1 | 2 | 3;
}): DelegationRecord[] {
  const { delegations, attendance, subjectType, roundNo = 1 } = params;
  const statusMap = new Map(attendance.map((a) => [a.delegationId, a.status]));
  const isOfficialDocument = subjectType === "resolution" || subjectType === "amendment";

  const eligible = delegations.filter((d) => {
    if (d.standing === "expelled" || d.standing === "out_of_session") return false;
    const att = statusMap.get(d.id) ?? "absent";
    if (att === "absent") return false;

    const isObserver = d.delegationType === "observer" || d.standing === "observer_temp";
    if (isObserver && (isOfficialDocument || roundNo === 3)) {
      return false;
    }
    if (isOfficialDocument && att !== "present_voting") {
      return false;
    }
    return true;
  });

  return sortDelegationsAlphabetically(eligible);
}

/**
 * Valida la captura de un voto según ronda y protocolo.
 * - ONU (p. 10): derecho a explicación solo en Ronda 1 (A favor / En contra).
 * - Plenario (APEMUN Art. 1.10): derecho a explicación en Ronda 1 y Ronda 2 (A favor / En contra).
 * - Ronda 3: únicamente A favor o En contra (sin abstenciones ni pasar).
 */
export function validateBallot(params: {
  engine?: ProtocolEngine;
  roundNo: 1 | 2 | 3;
  choice: BallotChoice;
  explanationRight?: boolean;
}): { valid: boolean; reason?: string } {
  const { engine = "un", roundNo, choice, explanationRight = false } = params;

  if (roundNo === 3 && (choice === "abstain" || choice === "pass")) {
    return {
      valid: false,
      reason: "En la tercera ronda únicamente se permiten votos A favor o En contra.",
    };
  }

  const explanationAllowed =
    engine === "plenary" ? roundNo === 1 || roundNo === 2 : roundNo === 1;

  if (explanationRight && !explanationAllowed) {
    return {
      valid: false,
      reason:
        engine === "plenary"
          ? "En Plenario el derecho a explicación solo se habilita en la primera y segunda ronda."
          : "En Protocolo ONU el derecho a explicación solo se habilita en la primera ronda.",
    };
  }

  if (explanationRight && choice !== "for" && choice !== "against") {
    return {
      valid: false,
      reason: "El derecho a explicación solo aplica al votar A favor o En contra.",
    };
  }

  return { valid: true };
}

/**
 * Evalúa una votación aplicando las reglas acordadas por Tlatocan:
 * - Mayoría Simple (ONU y Plenario): A favor > En contra (sin contar abstenciones ni total de asistentes).
 * - Mayoría Calificada (2/3) y Absoluta (50%+1): las abstenciones SÍ cuentan en la base.
 * - Veto: solo si vetoEnabled === true (Consejo de Seguridad) y se vota documento/resolución (no mociones).
 * - Unanimidad en 1ª ronda (Plenario): aprobación automática si todos los elegibles votan A favor.
 */
export function evaluateVote(params: {
  engine: ProtocolEngine;
  subjectType: VoteSubjectType;
  majorityKind: MajorityKind;
  roundNo: 1 | 2 | 3;
  eligibleDelegations: DelegationRecord[];
  ballots: BallotRecord[];
  vetoEnabled?: boolean;
  establishedTotal?: number;
  totalCommitteeDelegations?: number;
}): VoteEvaluation {
  const {
    engine,
    subjectType,
    majorityKind,
    roundNo,
    eligibleDelegations,
    ballots,
    vetoEnabled = false,
    establishedTotal,
    totalCommitteeDelegations,
  } = params;

  const eligibleMap = new Map(eligibleDelegations.map((d) => [d.id, d]));

  let votesFor = 0;
  let votesAgainst = 0;
  let votesAbstain = 0;
  const vetoedBy: string[] = [];

  for (const b of ballots) {
    const delegation = eligibleMap.get(b.delegationId);
    if (!delegation) continue;

    if (b.choice === "for") {
      votesFor += 1;
    } else if (b.choice === "against") {
      votesAgainst += 1;
      const canVeto =
        engine === "un" &&
        vetoEnabled &&
        delegation.delegationType === "veto" &&
        (subjectType === "resolution" || subjectType === "amendment");
      if (canVeto) {
        vetoedBy.push(delegation.name);
      }
    } else if (b.choice === "abstain") {
      if (roundNo !== 3) {
        votesAbstain += 1;
      }
    }
  }

  const eligibleCount = eligibleDelegations.length;
  const vetoed = vetoedBy.length > 0;

  // Regla Plenario: aprobación automática si hay unanimidad a favor en 1ª ronda
  const autoApprovedUnanimous =
    engine === "plenary" &&
    roundNo === 1 &&
    subjectType === "resolution" &&
    eligibleCount > 0 &&
    votesFor === eligibleCount &&
    votesAgainst === 0 &&
    votesAbstain === 0;

  let thresholdRequired: number | null = null;
  let passed = false;

  if (autoApprovedUnanimous) {
    passed = true;
  } else if (majorityKind === "simple") {
    // Simple: A favor rebasa En contra sin considerar total de asistentes ni abstenciones
    thresholdRequired = null;
    passed = votesFor > votesAgainst;
  } else if (majorityKind === "qualified") {
    // Calificada (2/3): las abstenciones sí cuentan dentro de la base
    const base =
      engine === "plenary"
        ? totalCommitteeDelegations ?? establishedTotal ?? eligibleCount
        : eligibleCount;
    thresholdRequired = twoThirds(base);
    passed = base > 0 && votesFor >= thresholdRequired;
  } else {
    // Absoluta (50%+1): las abstenciones sí cuentan dentro de la base
    const base =
      engine === "plenary"
        ? establishedTotal ?? totalCommitteeDelegations ?? eligibleCount
        : eligibleCount;
    thresholdRequired = halfPlusOne(base);
    passed = base > 0 && votesFor >= thresholdRequired;
  }

  const result: "approved" | "rejected" | "vetoed" = vetoed
    ? "vetoed"
    : passed
    ? "approved"
    : "rejected";

  // Regla ONU p. 6: alerta informativa cuando las abstenciones superan el 50% de los posibles votos
  const abstentionsExceededHalf =
    engine === "un" && eligibleCount > 0 && votesAbstain > eligibleCount / 2;

  return {
    votesFor,
    votesAgainst,
    votesAbstain,
    eligibleCount,
    majorityKind,
    thresholdRequired,
    passed: result === "approved",
    vetoed,
    vetoedBy,
    autoApprovedUnanimous,
    abstentionsExceededHalf,
    result,
  };
}

/**
 * Cola alfabética con soporte para "Pasar" (la delegación pasa al final de la ronda una vez).
 */
export function computeNominalQueue(params: {
  eligibleDelegations: DelegationRecord[];
  ballots: BallotRecord[];
  passedOrder: string[];
}): {
  remaining: DelegationRecord[];
  current: DelegationRecord | null;
  completedCount: number;
  totalCount: number;
} {
  const { eligibleDelegations, ballots, passedOrder } = params;
  const sorted = sortDelegationsAlphabetically(eligibleDelegations);
  const finalized = new Set(
    ballots.filter((b) => b.choice !== "pass").map((b) => b.delegationId)
  );
  const passedSet = new Set(passedOrder);

  const firstPass = sorted.filter(
    (d) => !finalized.has(d.id) && !passedSet.has(d.id)
  );
  const deferred = passedOrder
    .filter((id) => !finalized.has(id))
    .map((id) => sorted.find((d) => d.id === id))
    .filter((d): d is DelegationRecord => Boolean(d));

  const remaining = [...firstPass, ...deferred];

  return {
    remaining,
    current: remaining[0] ?? null,
    completedCount: finalized.size,
    totalCount: sorted.length,
  };
}

/**
 * Calcula estado de sanciones por comité para una delegación.
 */
export function evaluateDelegationSanctions(params: {
  engine: ProtocolEngine;
  sanctions: SanctionRecord[];
}): {
  warningCalls: number;
  admonitions: number;
  standing: DelegationStanding;
  awardIneligible: boolean;
  summary: string;
} {
  const { engine, sanctions } = params;
  const warningCalls = sanctions.filter((s) => s.kind === "warning_call").length;
  const explicitAdmonitions = sanctions.filter(
    (s) => s.kind === "admonition" || s.kind === "direct_admonition"
  ).length;
  const autoAlreadyRecorded = sanctions.filter((s) => s.autoGenerated).length;

  // Si aún no se insertó la fila automática en memoria (cálculo en cliente), derivarla en Plenario
  const expectedAuto = engine === "plenary" ? Math.floor(warningCalls / 3) : 0;
  const extraAuto = Math.max(0, expectedAuto - autoAlreadyRecorded);
  const admonitions = explicitAdmonitions + extraAuto;

  if (admonitions >= 3) {
    return {
      warningCalls,
      admonitions,
      standing: "expelled",
      awardIneligible: true,
      summary: "3ª amonestación: expulsión del comité",
    };
  }
  if (admonitions === 2) {
    return {
      warningCalls,
      admonitions,
      standing: engine === "plenary" ? "observer_temp" : "out_of_session",
      awardIneligible: true,
      summary:
        engine === "plenary"
          ? "2ª amonestación: pasa a observador durante una sesión"
          : "2ª amonestación: fuera de sesión",
    };
  }
  if (admonitions === 1) {
    return {
      warningCalls,
      admonitions,
      standing: "active",
      awardIneligible: true,
      summary: "1ª amonestación: sin derecho a reconocimiento",
    };
  }

  return {
    warningCalls,
    admonitions: 0,
    standing: "active",
    awardIneligible: false,
    summary:
      warningCalls > 0
        ? `${warningCalls} llamada${warningCalls === 1 ? "" : "s"} de atención`
        : "Sin sanciones",
  };
}

/**
 * Valida que no se dupliquen delegaciones activas en la Lista de Oradores.
 */
export function canAddSpeaker(
  entries: SpeakerEntryRecord[],
  delegationId: string
): { allowed: boolean; reason?: string } {
  const exists = entries.some(
    (e) =>
      e.delegationId === delegationId &&
      (e.status === "queued" || e.status === "speaking")
  );
  if (exists) {
    return {
      allowed: false,
      reason: "Esta delegación ya se encuentra activa en la lista de oradores.",
    };
  }
  return { allowed: true };
}
