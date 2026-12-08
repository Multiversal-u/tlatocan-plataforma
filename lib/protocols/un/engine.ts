import { twoThirds } from "../shared/calculations";

export const UN_DEFAULTS = {
  speakerLimitSeconds: 120,
  caucusMinMinutes: 5,
  caucusMaxMinutes: 25,
  minSponsorsForDraft: 3,
  amendmentDebatePct: 0.15,
} as const;

export const UN_POINTS = [
  { key: "personal_privilege", label: "Punto de Privilegio Personal" },
  { key: "parliamentary_inquiry", label: "Punto de Duda Parlamentaria" },
  { key: "order", label: "Punto de Orden" },
  { key: "evidence", label: "Punto de Evidencia" },
] as const;

export const UN_YIELD_OPTIONS = [
  { key: "questions", label: "Ceder a preguntas (con subsecuente)" },
  { key: "comments", label: "Ceder a comentarios" },
  { key: "chair", label: "Ceder a la Mesa" },
] as const;

export const UN_PROCEDURAL_MOTIONS = [
  { key: "open_session", label: "Abrir sesión" },
  { key: "set_agenda", label: "Establecer agenda (orden de tópicos)" },
  { key: "official_positions", label: "Ronda de posicionamientos oficiales (A–Z)" },
  { key: "open_speakers", label: "Establecer Lista de Oradores" },
  { key: "extraordinary_questions", label: "Sesión extraordinaria de 2 preguntas (+ subsecuente)" },
  { key: "read_draft", label: "Leer Posible Anteproyecto de Resolución" },
  { key: "close_session", label: "Cerrar sesión" },
] as const;

export const UN_RESOLUTION_STAGES = [
  { key: "possible_working_paper", label: "Posible Hoja de Trabajo (aval 1/3)" },
  { key: "working_paper", label: "Hoja de Trabajo" },
  { key: "possible_draft", label: "Posible Anteproyecto (3 patrocinadores)" },
  { key: "draft", label: "Anteproyecto de Resolución (aprobado en foro)" },
  { key: "resolution", label: "Resolución Oficial (aprobada por Secretariado)" },
] as const;

/**
 * Valida duración de Caucus Moderado o Inmoderado (5 a 25 min)
 * y la regla de una sola extensión estrictamente menor al tiempo inicial.
 */
export function validateUnCaucus(params: {
  durationMinutes: number;
  isExtension?: boolean;
  initialDurationMinutes?: number;
  alreadyExtended?: boolean;
}): { valid: boolean; reason?: string } {
  const { durationMinutes, isExtension, initialDurationMinutes, alreadyExtended } = params;

  if (isExtension) {
    if (alreadyExtended) {
      return {
        valid: false,
        reason: "Solo se permite una extensión por cada caucus.",
      };
    }
    if (!initialDurationMinutes || durationMinutes >= initialDurationMinutes) {
      return {
        valid: false,
        reason: "La extensión debe ser estrictamente menor al tiempo inicial del caucus.",
      };
    }
    if (durationMinutes < 1) {
      return { valid: false, reason: "La extensión debe ser de al menos 1 minuto." };
    }
    return { valid: true };
  }

  if (
    durationMinutes < UN_DEFAULTS.caucusMinMinutes ||
    durationMinutes > UN_DEFAULTS.caucusMaxMinutes
  ) {
    return {
      valid: false,
      reason: `El caucus debe durar entre ${UN_DEFAULTS.caucusMinMinutes} y ${UN_DEFAULTS.caucusMaxMinutes} minutos.`,
    };
  }

  return { valid: true };
}

/**
 * Aval de 1/3 para Posible Hoja de Trabajo
 */
export function evaluateWorkingPaperEndorsement(
  endorsersCount: number,
  presentVoting: number
): { required: number; qualified: boolean } {
  const required = presentVoting <= 0 ? 0 : Math.ceil(presentVoting / 3);
  return {
    required,
    qualified: presentVoting > 0 && endorsersCount >= required,
  };
}

/**
 * Requisitos para Posible Anteproyecto: 3 patrocinadores + al menos 1 firmante (o aval)
 */
export function evaluateDraftResolutionEligibility(params: {
  sponsorsCount: number;
  signatoriesCount: number;
}): { qualified: boolean; reason?: string } {
  if (params.sponsorsCount < UN_DEFAULTS.minSponsorsForDraft) {
    return {
      qualified: false,
      reason: `Se requieren al menos ${UN_DEFAULTS.minSponsorsForDraft} patrocinadores.`,
    };
  }
  if (params.signatoriesCount < 1) {
    return {
      qualified: false,
      reason: "Se requieren firmantes para registrar el Posible Anteproyecto.",
    };
  }
  return { qualified: true };
}

/**
 * Enmiendas: 15% para abrir debate; aprobación inmediata por unanimidad o mediante mayoría calificada (2/3)
 */
export function evaluateAmendment(params: {
  supportersCount: number;
  presentVoting: number;
  votesFor?: number;
  votesAgainst?: number;
  votesAbstain?: number;
}): {
  requiredToDebate: number;
  canDebate: boolean;
  approvedUnanimous: boolean;
  approvedQualified: boolean;
  qualifiedThreshold: number;
} {
  const { supportersCount, presentVoting, votesFor = 0, votesAgainst = 0, votesAbstain = 0 } =
    params;
  const requiredToDebate =
    presentVoting <= 0 ? 0 : Math.ceil(presentVoting * UN_DEFAULTS.amendmentDebatePct);
  const canDebate = presentVoting > 0 && supportersCount >= requiredToDebate;
  const approvedUnanimous =
    presentVoting > 0 && votesFor === presentVoting && votesAgainst === 0 && votesAbstain === 0;
  const qualifiedThreshold = twoThirds(presentVoting);
  const approvedQualified = presentVoting > 0 && votesFor >= qualifiedThreshold;

  return {
    requiredToDebate,
    canDebate,
    approvedUnanimous,
    approvedQualified,
    qualifiedThreshold,
  };
}
