export const PLENARY_DEFAULTS = {
  debateMinMinutes: 10,
  debateMaxMinutes: 25,
  roundRobinMaxSeconds: 90, // 1:30 máximo
  extraordinaryMaxQuestions: 2,
  warningCallsPerAdmonition: 3,
} as const;

export const PLENARY_POINTS = [
  { key: "order", label: "Punto de Orden" },
  { key: "personal_privilege", label: "Punto de Privilegio Personal" },
  { key: "parliamentary_inquiry", label: "Punto de Duda Parlamentaria" },
] as const;

export const PLENARY_RIGHTS = [
  { key: "reply_right", label: "Derecho de Réplica" },
  { key: "amendment_right", label: "Derecho de Enmienda" },
] as const;

export const PLENARY_MOTIONS = [
  { key: "formal_debate", label: "Debate Formal (10–25 min)", requiresSecond: true },
  { key: "simple_debate", label: "Debate Simple (10–25 min)", requiresSecond: true },
  { key: "extraordinary_session", label: "Sesión Extraordinaria (hasta 2 preguntas)", requiresSecond: true },
  { key: "writing_committee", label: "Comité de Escritura (con Oficial de Conferencias)", requiresSecond: false },
  { key: "present_working_paper", label: "Presentar Hoja de Trabajo", requiresSecond: true },
  { key: "introduce_draft", label: "Introducir Posible Proyecto de Resolución", requiresSecond: true },
  { key: "postpone_session", label: "Posponer Sesión (espacio no protocolario)", requiresSecond: true },
  { key: "close_session", label: "Cerrar Sesión / Cierre de Debate", requiresSecond: true },
] as const;

export const PLENARY_RESOLUTION_STAGES = [
  { key: "working_paper", label: "1. Hoja de Trabajo (Comité de Escritura)" },
  { key: "amendment_review", label: "2. Revisión de enmiendas (discreción de Mesa)" },
  { key: "possible_draft", label: "3. Posible Proyecto de Resolución" },
  { key: "formal_vote", label: "4. Votación formal (3 rondas · sin observadores)" },
  { key: "resolution", label: "5. Resolución Oficial del Comité" },
] as const;

/**
 * Valida Debate Formal o Debate Simple (10 a 25 minutos, requiere ser secundado por otra delegación).
 */
export function validatePlenaryDebate(params: {
  durationMinutes: number;
  proposedById: string;
  secondedById?: string | null;
}): { valid: boolean; reason?: string } {
  const { durationMinutes, proposedById, secondedById } = params;

  if (
    durationMinutes < PLENARY_DEFAULTS.debateMinMinutes ||
    durationMinutes > PLENARY_DEFAULTS.debateMaxMinutes
  ) {
    return {
      valid: false,
      reason: `El debate debe durar entre ${PLENARY_DEFAULTS.debateMinMinutes} y ${PLENARY_DEFAULTS.debateMaxMinutes} minutos.`,
    };
  }

  if (!secondedById) {
    return {
      valid: false,
      reason: "Esta moción requiere ser secundada por otra delegación.",
    };
  }

  if (secondedById === proposedById) {
    return {
      valid: false,
      reason: "La delegación proponente no puede secundar su propia moción.",
    };
  }

  return { valid: true };
}

/**
 * Valida temporizador de Round Robin posterior a crisis (máximo 1:30 = 90 s).
 */
export function validateRoundRobin(params: {
  secondsPerSpeaker: number;
  order: "alphabetical" | "clockwise";
}): { valid: boolean; reason?: string } {
  if (
    params.secondsPerSpeaker < 15 ||
    params.secondsPerSpeaker > PLENARY_DEFAULTS.roundRobinMaxSeconds
  ) {
    return {
      valid: false,
      reason: "El Round Robin debe configurarse entre 15 segundos y 1 minuto 30 segundos (90 s).",
    };
  }
  return { valid: true };
}

/**
 * Valida Sesión Extraordinaria (máximo 2 preguntas dirigidas).
 */
export function validateExtraordinaryQuestions(questionCount: number): {
  valid: boolean;
  reason?: string;
} {
  if (questionCount < 1 || questionCount > PLENARY_DEFAULTS.extraordinaryMaxQuestions) {
    return {
      valid: false,
      reason: `La sesión extraordinaria admite hasta ${PLENARY_DEFAULTS.extraordinaryMaxQuestions} preguntas dirigidas.`,
    };
  }
  return { valid: true };
}
