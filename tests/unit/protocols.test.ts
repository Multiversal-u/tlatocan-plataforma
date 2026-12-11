import { describe, expect, it } from "vitest";
import {
  canAddSpeaker,
  computeNominalQueue,
  computeQuorumAndMajorities,
  evaluateDelegationSanctions,
  evaluateVote,
  getEligibleVoters,
  halfPlusOne,
  threeQuarters,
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
  formatDesafueroFormula,
  validateAllusionChain,
  validateDesafueroSubmission,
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
  it("calcula 50%+1, 2/3 (ONU) y 3/4 (Parlamentario) correctamente", () => {
    expect(halfPlusOne(15)).toBe(8);
    expect(halfPlusOne(14)).toBe(8);
    expect(halfPlusOne(10)).toBe(6);
    expect(twoThirds(15)).toBe(10);
    expect(twoThirds(12)).toBe(8);
    expect(twoThirds(5)).toBe(4);
    expect(threeQuarters(12)).toBe(9);
    expect(threeQuarters(10)).toBe(8);
    expect(threeQuarters(15)).toBe(12);
    expect(threeQuarters(8)).toBe(6);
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
    expect(m.qualifiedLabel).toBe("2/3");
    expect(m.simpleRequired).toBeNull();
    expect(m.absoluteHalfPlusOne).toBe(3);
  });

  it("calcula Mayoría Simple (50%+1) y Calificada (3/4) en Protocolo Parlamentario", () => {
    const senators: DelegationRecord[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `sen-${idx + 1}`,
      name: `Senador ${idx + 1}`,
      delegationType: "member",
      standing: "active",
      awardIneligible: false,
    }));
    const att: AttendanceRecord[] = senators.map((s) => ({
      delegationId: s.id,
      status: "present_voting",
    }));

    const m = computeQuorumAndMajorities({
      engine: "plenary",
      delegations: senators,
      attendance: att,
      establishedTotal: 12,
    });
    expect(m.quorumRequired).toBe(7); // 50%+1 de 12
    expect(m.simpleRequired).toBe(7); // 50%+1 de 12
    expect(m.qualifiedRequired).toBe(9); // 3/4 de 12
    expect(m.qualifiedLabel).toBe("3/4");
  });
});

describe("Reglas de votación ONU y Parlamentario", () => {
  it("Protocolo ONU — Mayoría Simple aprueba si A favor > En contra sin abstenciones", () => {
    const eligible = sampleDelegations.slice(0, 5);
    const res = evaluateVote({
      engine: "un",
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
    });
    expect(res.result).toBe("approved");
    expect(res.thresholdRequired).toBeNull();
  });

  it("Protocolo Parlamentario — Mayoría Simple es 50%+1 y Calificada es 3/4", () => {
    const senators: DelegationRecord[] = Array.from({ length: 8 }, (_, i) => ({
      id: `s${i + 1}`,
      name: `Senador ${i + 1}`,
      delegationType: "member",
      standing: "active",
      awardIneligible: false,
    }));

    // Simple de 8 = 5 (50%+1): con 4 a favor NO pasa
    const simpleFail = evaluateVote({
      engine: "plenary",
      subjectType: "initiative",
      majorityKind: "simple",
      roundNo: 1,
      eligibleDelegations: senators,
      ballots: [
        { delegationId: "s1", choice: "for" },
        { delegationId: "s2", choice: "for" },
        { delegationId: "s3", choice: "for" },
        { delegationId: "s4", choice: "for" },
        { delegationId: "s5", choice: "against" },
        { delegationId: "s6", choice: "against" },
        { delegationId: "s7", choice: "abstain" },
        { delegationId: "s8", choice: "abstain" },
      ],
    });
    expect(simpleFail.thresholdRequired).toBe(5);
    expect(simpleFail.result).toBe("rejected");

    // Desafuero: SIEMPRE fuerza Mayoría Calificada (3/4 de 8 = 6) incluso si se pasa 'simple'
    const desafueroFail = evaluateVote({
      engine: "plenary",
      subjectType: "desafuero",
      majorityKind: "simple",
      roundNo: 1,
      eligibleDelegations: senators,
      ballots: [
        { delegationId: "s1", choice: "for" },
        { delegationId: "s2", choice: "for" },
        { delegationId: "s3", choice: "for" },
        { delegationId: "s4", choice: "for" },
        { delegationId: "s5", choice: "for" },
        { delegationId: "s6", choice: "against" },
        { delegationId: "s7", choice: "against" },
        { delegationId: "s8", choice: "against" },
      ],
    });
    expect(desafueroFail.majorityKind).toBe("qualified");
    expect(desafueroFail.thresholdRequired).toBe(6);
    expect(desafueroFail.result).toBe("rejected");

    // Con 6 de 8 (3/4 exacto) el desafuero SÍ se aprueba
    const desafueroPass = evaluateVote({
      engine: "plenary",
      subjectType: "desafuero",
      majorityKind: "qualified",
      roundNo: 1,
      eligibleDelegations: senators,
      ballots: [
        { delegationId: "s1", choice: "for" },
        { delegationId: "s2", choice: "for" },
        { delegationId: "s3", choice: "for" },
        { delegationId: "s4", choice: "for" },
        { delegationId: "s5", choice: "for" },
        { delegationId: "s6", choice: "for" },
        { delegationId: "s7", choice: "against" },
        { delegationId: "s8", choice: "against" },
      ],
    });
    expect(desafueroPass.result).toBe("approved");
  });

  it("ONU — Mayoría Calificada (2/3) y Absoluta (50%+1): las abstenciones sí cuentan en la base", () => {
    const eligible = sampleDelegations.slice(0, 5);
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

  it("Derecho a veto: bloquea resoluciones en Consejo de Seguridad pero NO mociones", () => {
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

  it("Rondas 1, 2 y 3: valida derecho a explicación en R1 y exclusión de abstenciones en R3", () => {
    expect(validateBallot({ engine: "un", roundNo: 1, choice: "for", explanationRight: true }).valid).toBe(true);
    expect(validateBallot({ engine: "un", roundNo: 1, choice: "abstain", explanationRight: true }).valid).toBe(false);
    expect(validateBallot({ engine: "un", roundNo: 2, choice: "for", explanationRight: true }).valid).toBe(false);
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

  it("Observadores votan mociones pero quedan excluidos de resoluciones, iniciativas y desafueros", () => {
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
      subjectType: "desafuero",
      roundNo: 1,
    });
    expect(resVoters.some((d) => d.id === "va")).toBe(false);
  });

  it("Cola nominal alfabética con Pasar mueve la representación al final de la ronda", () => {
    const q = computeNominalQueue({
      eligibleDelegations: sampleDelegations.slice(0, 3),
      ballots: [{ delegationId: "us", choice: "pass" }],
      passedOrder: ["us"],
    });
    expect(q.current?.id).toBe("fr");
    expect(q.remaining.map((d) => d.id)).toEqual(["fr", "mx", "us"]);
  });
});

describe("Reglas específicas de Protocolo Parlamentario y ONU", () => {
  it("Parlamentario — Alusiones personales: permite 1er y 2º nivel pero bloquea 3er nivel", () => {
    expect(validateAllusionChain(0).allowed).toBe(true);
    expect(validateAllusionChain(0).nextDepth).toBe(1);
    expect(validateAllusionChain(1).allowed).toBe(true);
    expect(validateAllusionChain(1).nextDepth).toBe(2);
    const third = validateAllusionChain(2);
    expect(third.allowed).toBe(false);
    expect(third.reason).toContain("Rectificación");
  });

  it("Parlamentario — Desafuero: exige carpeta previa antes de sesión, pruebas y admisión de Mesa + 3/4", () => {
    expect(
      validateDesafueroSubmission({
        submittedBeforeSession: false,
        hasEvidence: true,
        mesaStatus: "admitted",
      }).valid
    ).toBe(false);

    expect(
      validateDesafueroSubmission({
        submittedBeforeSession: true,
        hasEvidence: false,
        mesaStatus: "admitted",
      }).valid
    ).toBe(false);

    expect(
      validateDesafueroSubmission({
        submittedBeforeSession: true,
        hasEvidence: true,
        mesaStatus: "pending_review",
      }).valid
    ).toBe(false);

    const ok = validateDesafueroSubmission({
      submittedBeforeSession: true,
      hasEvidence: true,
      mesaStatus: "admitted",
    });
    expect(ok.valid).toBe(true);
    expect(ok.requiredMajority).toBe("qualified");
    expect(formatDesafueroFormula("Martínez")).toContain("Senador/a Martínez");
  });

  it("Sanciones: acumulación y escalamiento en ONU y Parlamentario", () => {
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

  it("Evita duplicar representaciones activas en Lista de Oradores y calcula umbrales documentales ONU", () => {
    expect(
      canAddSpeaker([{ id: "1", delegationId: "fr", position: 1, status: "queued" }], "fr").allowed
    ).toBe(false);
    expect(evaluateWorkingPaperEndorsement(4, 12).qualified).toBe(true);
    expect(evaluateDraftResolutionEligibility({ sponsorsCount: 3, signatoriesCount: 2 }).qualified).toBe(true);
    expect(evaluateAmendment({ supportersCount: 2, presentVoting: 12 }).canDebate).toBe(true);
  });
});
