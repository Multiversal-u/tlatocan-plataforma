/**
 * Motor del Protocolo Parlamentario (Cámara de Senadores / Parlamento — GP Azul)
 *
 * Reglas fundamentales:
 * - Trato formal: todos los participantes se dirigen entre sí como "Senadores" (agrupados por partidos).
 * - 7 partes del Parlamento:
 *   1. Inicio de la sesión (apertura formal, juramento e himno nacional)
 *   2. Presentación de la iniciativa (representante del partido proponente ante el pleno)
 *   3. Primera ronda de intervenciones (postura inicial a favor o en contra)
 *   4. Ronda de réplicas y contrarréplicas
 *   5. Preguntas parlamentarias (información, aclaración o procedimiento a la mesa)
 *   6. Cierre del debate (concluye la discusión del tema, aunque la sesión continúa)
 *   7. Votación (generalmente económica a mano alzada: pasa / no pasa) → Dictamen → Clausura
 * - Mociones: pueden presentarse en cualquier momento, INCLUSO interrumpiendo a otro participante.
 * - Alusiones personales: máximo 2 niveles (Alusión → Alusión sobre Alusión).
 *   NO existe "alusión sobre alusión sobre alusión"; usar Moción de Rectificación.
 * - Mayorías parlamentarias:
 *   - Mayoría Simple: 50% + 1
 *   - Mayoría Calificada: 3/4 partes (obligatoria para Desafuero / Juicio de Procedencia)
 * - Desafuero: NO procede directamente como moción; requiere Carpeta de Investigación entregada
 *   a la Mesa Directiva ANTES de iniciar la sesión, revisada/admitida por la Mesa, presentada con
 *   fórmula formal ante el pleno y aprobada por Mayoría Calificada (3/4).
 */

export const PARLIAMENTARY_DEFAULTS = {
  initiativePresentationSeconds: 180,
  firstRoundSeconds: 120,
  replySeconds: 90,
  questionSeconds: 60,
  maxAllusionDepth: 2, // 1: Alusión personal, 2: Alusión sobre alusión (prohibido nivel 3)
  warningCallsPerAdmonition: 3,
} as const;

export type ParliamentaryPhaseKey =
  | "opening"
  | "initiative_presentation"
  | "first_round"
  | "replies_counterreplies"
  | "parliamentary_questions"
  | "debate_closure"
  | "voting_dictamen"
  | "adjournment";

export const PARLIAMENTARY_PHASES: ReadonlyArray<{
  key: ParliamentaryPhaseKey;
  step: number;
  label: string;
  shortLabel: string;
  description: string;
  defaultSeconds: number;
}> = [
  {
    key: "opening",
    step: 1,
    label: "1. Inicio de la sesión",
    shortLabel: "Inicio · Juramento e Himno",
    description: "Apertura formal de la Mesa, toma de juramento y entonación del Himno Nacional.",
    defaultSeconds: 120,
  },
  {
    key: "initiative_presentation",
    step: 2,
    label: "2. Presentación de la iniciativa",
    shortLabel: "Presentación de Iniciativa",
    description: "Un representante del partido proponente expone la iniciativa ante todo el pleno.",
    defaultSeconds: 180,
  },
  {
    key: "first_round",
    step: 3,
    label: "3. Primera ronda de intervenciones",
    shortLabel: "1ª Ronda (A favor / En contra)",
    description: "Los senadores expresan su postura inicial a favor o en contra de la propuesta.",
    defaultSeconds: 120,
  },
  {
    key: "replies_counterreplies",
    step: 4,
    label: "4. Ronda de réplicas y contrarréplicas",
    shortLabel: "Réplicas y Contrarréplicas",
    description: "Los participantes responden y refutan los argumentos presentados.",
    defaultSeconds: 90,
  },
  {
    key: "parliamentary_questions",
    step: 5,
    label: "5. Preguntas parlamentarias",
    shortLabel: "Preguntas Parlamentarias",
    description:
      "Los legisladores realizan preguntas o aclaraciones mediante mociones de información, aclaración o procedimiento a la mesa.",
    defaultSeconds: 60,
  },
  {
    key: "debate_closure",
    step: 6,
    label: "6. Cierre del debate",
    shortLabel: "Cierre del Debate",
    description: "Se da por terminada la discusión del tema, aunque la sesión continúa hacia votación.",
    defaultSeconds: 60,
  },
  {
    key: "voting_dictamen",
    step: 7,
    label: "7. Votación y Dictamen",
    shortLabel: "Votación y Dictamen",
    description:
      "Votación generalmente económica a mano alzada (A favor / En contra). La Presidencia anuncia el dictamen.",
    defaultSeconds: 60,
  },
  {
    key: "adjournment",
    step: 8,
    label: "8. Clausura",
    shortLabel: "Clausura de Sesión",
    description: "Se da por terminada formalmente la sesión del Parlamento.",
    defaultSeconds: 60,
  },
] as const;

export type ParliamentaryMotionKey =
  | "orden"
  | "procedimiento"
  | "clausura"
  | "suspension"
  | "remocion"
  | "rectificacion"
  | "alusiones_personales"
  | "alusion_sobre_alusion"
  | "duda"
  | "privilegio_personal"
  | "ilustracion"
  | "cuestionamiento"
  | "punto_de_acuerdo";

export interface ParliamentaryMotionDef {
  key: ParliamentaryMotionKey;
  label: string;
  category: "conduccion" | "intervencion" | "especial";
  description: string;
  canInterruptSpeaker: true;
  requiresVote: boolean;
  defaultMajority?: "simple" | "qualified";
}

export const PARLIAMENTARY_MOTIONS: ReadonlyArray<ParliamentaryMotionDef> = [
  {
    key: "orden",
    label: "Moción de Orden",
    category: "conduccion",
    description: "Sugerir una parte del debate, por ejemplo, para el cierre de la sesión.",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "simple",
  },
  {
    key: "procedimiento",
    label: "Moción de Procedimiento",
    category: "conduccion",
    description:
      "Mismo funcionamiento que la moción de orden, utilizada con mayor frecuencia por ser más formal.",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "simple",
  },
  {
    key: "suspension",
    label: "Moción de Suspensión",
    category: "conduccion",
    description: "Poner una pausa definida al Parlamento, mas no definitiva (receso temporal).",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "simple",
  },
  {
    key: "clausura",
    label: "Moción de Clausura",
    category: "conduccion",
    description: "Dar por terminada definitivamente la sesión.",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "simple",
  },
  {
    key: "duda",
    label: "Moción de Duda",
    category: "intervencion",
    description:
      "Solicitar respuesta a una duda durante el desarrollo o flujo del Parlamento (función o procedimiento de una moción).",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "rectificacion",
    label: "Moción de Rectificación",
    category: "intervencion",
    description:
      "Hacer una observación o corrección a un participante sobre un dato u observación vertida en el foro.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "alusiones_personales",
    label: "Moción de Alusiones Personales",
    category: "intervencion",
    description:
      "Cuando un participante considera que otro hizo un comentario ofensivo o referencia negativa hacia él o su partido.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "alusion_sobre_alusion",
    label: "Moción de Alusión sobre Alusión",
    category: "intervencion",
    description:
      "Respuesta del segundo participante si se siente ofendido por la réplica dada. Tope máximo: no existe tercer nivel.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "privilegio_personal",
    label: "Moción de Privilegio Personal",
    category: "intervencion",
    description:
      "Defender el derecho de un legislador en el foro si la Mesa otorga prioridad desigual; de ser válida, se le concede la palabra.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "cuestionamiento",
    label: "Moción de Cuestionamiento",
    category: "intervencion",
    description: "Cuestionar directamente a algún participante frente al foro.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "ilustracion",
    label: "Moción de Ilustración",
    category: "especial",
    description:
      "Mostrar en el foro un conjunto de imágenes proyectadas enviadas por algún participante.",
    canInterruptSpeaker: true,
    requiresVote: false,
  },
  {
    key: "punto_de_acuerdo",
    label: "Moción de Punto de Acuerdo",
    category: "especial",
    description:
      "Propuesta para que el Parlamento solicite o recomiende acciones a otras autoridades o poderes (Judicial, Legislativo o Desafuero) sin crear una nueva ley.",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "simple",
  },
  {
    key: "remocion",
    label: "Moción de Remoción",
    category: "especial",
    description:
      "Remover a un miembro de la Mesa Directiva si se considera que está abusando de su privilegio.",
    canInterruptSpeaker: true,
    requiresVote: true,
    defaultMajority: "qualified",
  },
] as const;

export interface DesafueroDossier {
  id: string;
  targetDelegationId: string;
  targetName: string;
  proposerName: string;
  accusationSummary: string;
  evidenceSummary: string;
  submittedBeforeSession: boolean;
  mesaStatus: "pending_review" | "admitted" | "dismissed";
  plenaryResult: "not_voted" | "approved" | "rejected";
  createdAt: string;
}

/**
 * Regla de Alusiones Personales (Diapositiva 11):
 * - Nivel 0 -> 1: Moción de Alusiones Personales (permitida)
 * - Nivel 1 -> 2: Moción de Alusión sobre Alusión (permitida)
 * - Nivel 2 -> 3: PROHIBIDA ("No existe moción de alusión sobre alusión sobre alusión").
 *   Se debe redirigir a Moción de Rectificación.
 */
export function validateAllusionChain(currentDepth: number): {
  allowed: boolean;
  nextDepth: number;
  label: string;
  reason?: string;
} {
  if (currentDepth <= 0) {
    return {
      allowed: true,
      nextDepth: 1,
      label: "Moción de Alusiones Personales (1er nivel)",
    };
  }
  if (currentDepth === 1) {
    return {
      allowed: true,
      nextDepth: 2,
      label: "Moción de Alusión sobre Alusión (2º y último nivel)",
    };
  }
  return {
    allowed: false,
    nextDepth: currentDepth,
    label: "Bloqueado",
    reason:
      "No existe la «Moción de alusión sobre alusión sobre alusión». Utiliza una Moción de Rectificación.",
  };
}

/**
 * Valida si una Carpeta de Investigación de Desafuero puede someterse al Pleno (Diapositivas 14–15).
 * - Debe haberse entregado a la Mesa Directiva antes de iniciar la sesión.
 * - Debe incluir pruebas o evidencias que respalden la acusación.
 * - Debe haber sido revisada y admitida por la Mesa Directiva.
 * - Requiere obligatoriamente Mayoría Calificada (3/4 partes) al votarse.
 */
export function validateDesafueroSubmission(dossier: {
  submittedBeforeSession: boolean;
  hasEvidence: boolean;
  mesaStatus: "pending_review" | "admitted" | "dismissed";
}): {
  valid: boolean;
  requiredMajority: "qualified";
  reason?: string;
} {
  if (!dossier.submittedBeforeSession) {
    return {
      valid: false,
      requiredMajority: "qualified",
      reason:
        "El desafuero no puede presentarse directamente como moción; la Carpeta de Investigación debe entregarse a la Mesa antes de iniciar la sesión.",
    };
  }
  if (!dossier.hasEvidence) {
    return {
      valid: false,
      requiredMajority: "qualified",
      reason:
        "La Carpeta de Investigación requiere pruebas o evidencias (imágenes o información) que respalden la acusación.",
    };
  }
  if (dossier.mesaStatus !== "admitted") {
    return {
      valid: false,
      requiredMajority: "qualified",
      reason:
        dossier.mesaStatus === "dismissed"
          ? "La Carpeta de Investigación fue desechada por la Mesa Directiva."
          : "La Mesa Directiva debe revisar y admitir la Carpeta de Investigación antes de someter el Juicio de Procedencia al pleno.",
    };
  }
  return { valid: true, requiredMajority: "qualified" };
}

/**
 * Fórmula protocolaria literal de solicitud de Juicio de Procedencia (Diapositiva 15).
 */
export function formatDesafueroFormula(senatorName: string): string {
  const clean = senatorName.trim() || "____";
  return `«Presidente, someto a consideración de esta soberanía la solicitud formal de inicio de juicio de procedencia en contra del Senador/a ${clean}, por las causas que detallaré en el documento entregado a la Mesa Directiva.»`;
}
