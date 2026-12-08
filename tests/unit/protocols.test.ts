import { describe, expect, it } from "vitest";
import {
  canAddSpeaker,
  computeNominalQueue,
  computeQuorumAndMajorities,
  evaluateDelegationSanctions,
  evaluateVote,
  getEligibleVoters,
  halfPlusOne,
  twoThirds,
  validateBallot,
} from "@/lib/protocols/shared/calculations";
import {
  evaluateAmendment,
  evaluateDraftResolutionEligibility,
  evaluateWorkingPaperEndorsement,
  validateUnCaucus,
} from "@/lib/protocols/un/engine";
import {
  validateExtraordinaryQuestions,
  validatePlenaryDebate,
  validateRoundRobin,
} from "@/lib/protocols/plenary/engine";
import type { DelegationRecord, AttendanceRecord } from "@/lib/protocols/shared/types";

const sampleDelegations: DelegationRecord[] = [
  { id: "us", name: "Estados Unidos", delegationType: "veto", standing: "active", awardIneligible: false },
  { id: "fr", name: "Francia", delegationType: "veto", standing: "active", awardIneligible: false },
  { id: "mx", name: "México", delegationType: "member", standing: "active", awardIneligible: false },
  { id: "br", name: "Brasil", delegationType: "member", standing: "active", awardIneligible: false },
  { id: "jp", name: "Japón", delegationType: "member", standing: "active", awardIneligible: false },
  { id: "va", name: "Santa Sede", delegationType: "observer", standing: "active", awardIneligible: false },
];

const allPresentVoting: AttendanceRecord[] = [
  { delegationId: "us", status: "present_voting" },
  { delegationId: "fr", status: "present_voting" },
  { delegationId: "mx", status: "present_voting" },
  { delegationId: "br", status: "present_voting" },
  { delegationId: "jp", status: "present_voting" },
  { delegationId: "va", status: "present" },
];

describe("Cálculos base de quórum y mayorías", () => {
  it("calcula 50%+1 y 2/3 correctamente", () => {
    expect(halfPlusOne(15)).toBe(8);
    expect(halfPlusOne(14)).toBe(8);
    expect(halfPlusOne(10)).toBe(6);
    expect(twoThirds(15)).toBe(10);
    expect(twoThirds(12)).toBe(8);
    expect(twoThirds(5)).toBe(4);
  });

  it("calcula quórum y excluye observadores de presentes con derecho a voto en ONU", () => {
    const m = computeQuorumAndMajorities({
      engine: "un",
      delegations: sampleDelegations,
      attendance: allPresentVoting,
    });
    expect(m.totalDelegations).toBe(6);
    expect(m.presentTotal).toBe(6);
    expect(m.presentVoting).toBe(5);
    expect(m.quorumRequired).toBe(4);
    expect(m.hasQuorum).toBe(true);
    expect(m.qualifiedTwoThirds).toBe(4); // ceil(2/3 * 5)
    expect(m.absoluteHalfPlusOne).toBe(3);
  });
});

describe("Reglas de votación ONU y Plenario", () => {
  it("Mayoría Simple (Plenario y ONU): aprueba si A favor > En contra sin considerar total ni abstenciones", () => {
    const eligible = sampleDelegations.slice(0, 5);
    const res = evaluateVote({
      engine: "plenary",
      subjectType: "motion",
      majorityKind: "simple",
      roundNo: 1,
      eligibleDelegations: eligible,
      ballots: [
        { delegationId: "us", choice: "for" },
        { delegationId: "fr", choice: "for" },
        { delegationId: "mx", choice: "against" },
        { delegationId: "br", choice: "abstain" },
        { delegationId: "jp", choice: "abstain" },
      ],
      establishedTotal: 10,
    });
    expect(res.result).toBe("approved");
    expect(res.passed).toBe(true);
    expect(res.thresholdRequired).toBeNull();
  });

  it("Mayoría Calificada y Absoluta: las abstenciones sí cuentan en la base", () => {
    const eligible = sampleDelegations.slice(0, 5);
    // Con 5 elegibles: 2/3 = 4. Si hay 3 a favor, 0 en contra y 2 abstenciones -> RECHAZADA
    const res = evaluateVote({
      engine: "un",
      subjectType: "resolution",
      majorityKind: "qualified",
      roundNo: 2,
      eligibleDelegations: eligible,
      ballots: [
        { delegationId: "us", choice: "for" },
        { delegationId: "fr", choice: "for" },
        { delegationId: "mx", choice: "for" },
        { delegationId: "br", choice: "abstain" },
        { delegationId: "jp", choice: "abstain" },
      ],
    });
    expect(res.thresholdRequired).toBe(4);
    expect(res.result).toBe("rejected");
  });

  it("Derecho a veto: bloquea resoluciones en Consejo de Seguridad pero NO mociones de procedimiento", () => {
    const eligible = sampleDelegations.slice(0, 5);
    const resResolution = evaluateVote({
      engine: "un",
      subjectType: "resolution",
      majorityKind: "qualified",
      roundNo: 3,
      eligibleDelegations: eligible,
      vetoEnabled: true,
      ballots: [
        { delegationId: "us", choice: "against" },
        { delegationId: "fr", choice: "for" },
        { delegationId: "mx", choice: "for" },
        { delegationId: "br", choice: "for" },
        { delegationId: "jp", choice: "for" },
      ],
    });
    expect(resResolution.result).toBe("vetoed");
    expect(resResolution.vetoedBy).toEqual(["Estados Unidos"]);

    const resMotion = evaluateVote({
      engine: "un",
      subjectType: "motion",
      majorityKind: "simple",
      roundNo: 1,
      eligibleDelegations: eligible,
      vetoEnabled: true,
      ballots: [
        { delegationId: "us", choice: "against" },
        { delegationId: "fr", choice: "for" },
        { delegationId: "mx", choice: "for" },
      ],
    });
    expect(resMotion.result).toBe("approved");
    expect(resMotion.vetoed).toBe(false);
  });

  it("Plenario: unanimidad a favor en 1ª ronda aprueba automáticamente el proyecto", () => {
    const eligible = sampleDelegations.slice(0, 5);
    const res = evaluateVote({
      engine: "plenary",
      subjectType: "resolution",
      majorityKind: "qualified",
      roundNo: 1,
      eligibleDelegations: eligible,
      ballots: eligible.map((d) => ({ delegationId: d.id, choice: "for" })),
      totalCommitteeDelegations: 5,
    });
    expect(res.autoApprovedUnanimous).toBe(true);
    expect(res.result).toBe("approved");
  });

  it("Rondas 1, 2 y 3: valida derecho a explicación (R1 ONU; R1-R2 Plenario) y exclusión de abstenciones en ronda 3", () => {
    expect(validateBallot({ engine: "un", roundNo: 1, choice: "for", explanationRight: true }).valid).toBe(true);
    expect(validateBallot({ engine: "un", roundNo: 1, choice: "abstain", explanationRight: true }).valid).toBe(false);
    expect(validateBallot({ engine: "un", roundNo: 2, choice: "for", explanationRight: true }).valid).toBe(false);
    expect(validateBallot({ engine: "plenary", roundNo: 2, choice: "for", explanationRight: true }).valid).toBe(true);
    expect(validateBallot({ engine: "plenary", roundNo: 3, choice: "for", explanationRight: true }).valid).toBe(false);
    expect(validateBallot({ roundNo: 3, choice: "abstain" }).valid).toBe(false);
    expect(validateBallot({ roundNo: 3, choice: "against" }).valid).toBe(true);
  });

  it("ONU p. 6: activa aviso cuando las abstenciones superan el 50% de posibles votos", () => {
    const eligible = sampleDelegations.slice(0, 5);
    const res = evaluateVote({
      engine: "un",
      subjectType: "motion",
      majorityKind: "simple",
      roundNo: 1,
      eligibleDelegations: eligible,
      ballots: [
        { delegationId: "us", choice: "for" },
        { delegationId: "fr", choice: "against" },
        { delegationId: "mx", choice: "abstain" },
        { delegationId: "br", choice: "abstain" },
        { delegationId: "jp", choice: "abstain" },
      ],
    });
    expect(res.abstentionsExceededHalf).toBe(true);
  });

  it("Observadores votan mociones pero quedan excluidos de documentos oficiales y Ronda 3", () => {
    const motionVoters = getEligibleVoters({
      delegations: sampleDelegations,
      attendance: allPresentVoting,
      subjectType: "motion",
      roundNo: 1,
    });
    expect(motionVoters.some((d) => d.id === "va")).toBe(true);

    const resVoters = getEligibleVoters({
      delegations: sampleDelegations,
      attendance: allPresentVoting,
      subjectType: "resolution",
      roundNo: 3,
    });
    expect(resVoters.some((d) => d.id === "va")).toBe(false);
  });

  it("Cola nominal alfabética con Pasar mueve la delegación al final de la ronda", () => {
    const q = computeNominalQueue({
      eligibleDelegations: sampleDelegations.slice(0, 3), // Brasil? no: us, fr, mx -> Estados Unidos, Francia, México
      ballots: [{ delegationId: "us", choice: "pass" }],
      passedOrder: ["us"],
    });
    expect(q.current?.id).toBe("fr");
    expect(q.remaining.map((d) => d.id)).toEqual(["fr", "mx", "us"]);
  });
});

describe("Sanciones, Caucus, Lista de Oradores y Flujo Documental", () => {
  it("Plenario: 3 llamadas de atención generan 1 amonestación automática (sin premio); 2ª observador; 3ª expulsión", () => {
    const s1 = evaluateDelegationSanctions({
      engine: "plenary",
      sanctions: [
        { id: "1", delegationId: "mx", kind: "warning_call" },
        { id: "2", delegationId: "mx", kind: "warning_call" },
        { id: "3", delegationId: "mx", kind: "warning_call" },
      ],
    });
    expect(s1.admonitions).toBe(1);
    expect(s1.awardIneligible).toBe(true);
    expect(s1.standing).toBe("active");

    const s2 = evaluateDelegationSanctions({
      engine: "plenary",
      sanctions: [
        { id: "1", delegationId: "mx", kind: "direct_admonition" },
        { id: "2", delegationId: "mx", kind: "direct_admonition" },
      ],
    });
    expect(s2.standing).toBe("observer_temp");

    const s3 = evaluateDelegationSanctions({
      engine: "un",
      sanctions: [
        { id: "1", delegationId: "mx", kind: "admonition" },
        { id: "2", delegationId: "mx", kind: "admonition" },
        { id: "3", delegationId: "mx", kind: "admonition" },
      ],
    });
    expect(s3.standing).toBe("expelled");
  });

  it("ONU: valida caucus (5-25 min) y una sola extensión estrictamente menor", () => {
    expect(validateUnCaucus({ durationMinutes: 15 }).valid).toBe(true);
    expect(validateUnCaucus({ durationMinutes: 30 }).valid).toBe(false);
    expect(
      validateUnCaucus({ durationMinutes: 10, isExtension: true, initialDurationMinutes: 15 }).valid
    ).toBe(true);
    expect(
      validateUnCaucus({ durationMinutes: 15, isExtension: true, initialDurationMinutes: 15 }).valid
    ).toBe(false);
    expect(
      validateUnCaucus({
        durationMinutes: 5,
        isExtension: true,
        initialDurationMinutes: 15,
        alreadyExtended: true,
      }).valid
    ).toBe(false);
  });

  it("Plenario: valida debate formal/simple secundado, Round Robin <= 90s y sesión extraordinaria <= 2 preguntas", () => {
    expect(validatePlenaryDebate({ durationMinutes: 15, proposedById: "mx", secondedById: "br" }).valid).toBe(true);
    expect(validatePlenaryDebate({ durationMinutes: 15, proposedById: "mx", secondedById: "mx" }).valid).toBe(false);
    expect(validatePlenaryDebate({ durationMinutes: 5, proposedById: "mx", secondedById: "br" }).valid).toBe(false);
    expect(validateRoundRobin({ secondsPerSpeaker: 90, order: "alphabetical" }).valid).toBe(true);
    expect(validateRoundRobin({ secondsPerSpeaker: 91, order: "clockwise" }).valid).toBe(false);
    expect(validateExtraordinaryQuestions(2).valid).toBe(true);
    expect(validateExtraordinaryQuestions(3).valid).toBe(false);
  });

  it("Evita duplicar delegaciones activas en Lista de Oradores y calcula umbrales documentales ONU", () => {
    expect(
      canAddSpeaker([{ id: "1", delegationId: "fr", position: 1, status: "queued" }], "fr").allowed
    ).toBe(false);
    expect(evaluateWorkingPaperEndorsement(4, 12).qualified).toBe(true);
    expect(evaluateDraftResolutionEligibility({ sponsorsCount: 3, signatoriesCount: 2 }).qualified).toBe(true);
    expect(evaluateAmendment({ supportersCount: 2, presentVoting: 12 }).canDebate).toBe(true);
  });
});
