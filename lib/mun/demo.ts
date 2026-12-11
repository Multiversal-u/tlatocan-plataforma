import type {
  AttendanceRecord,
  DelegationRecord,
  ProtocolEngine,
  SanctionRecord,
} from "@/lib/protocols/shared/types";

export const MAX_COMMITTEE_TOPICS = 3;

export interface CommitteeTopicDTO {
  id: string;
  position: number;
  title: string;
  description: string;
  historical_cutoff?: string | null;
  is_current?: boolean;
}

export interface CommitteeStaffDTO {
  id: string;
  full_name: string;
  staff_role: "president" | "vice_president" | "moderator" | "conference_officer";
}

export type MunDocCategory =
  | "handbook"
  | "committee_guide"
  | "protocol"
  | "position_paper"
  | "working_paper"
  | "draft_resolution"
  | "resolution"
  | "other";

export interface MunDocumentDTO {
  id: string;
  committee_id: string | null;
  scope?: "general" | "committee";
  category: MunDocCategory;
  title: string;
  file_name: string;
  size_bytes: number;
  visibility?: "participants" | "staff_only" | "owner_and_staff";
  owner_delegation_id?: string | null;
  created_at: string;
  demo_url?: string;
}

export interface CommitteeDTO {
  id: string;
  slug: string;
  name: string;
  acronym: string;
  description: string;
  engine: ProtocolEngine;
  status: "draft" | "active" | "archived";
  config: {
    veto_enabled?: boolean;
    established_total?: number;
  };
  topics: CommitteeTopicDTO[];
  staff: CommitteeStaffDTO[];
  delegations: DelegationRecord[];
  documents: MunDocumentDTO[];
}

export interface CommitteeLivePayload {
  committeeSlug: string;
  committeeName: string;
  acronym: string;
  engine: ProtocolEngine;
  sessionNumber: number;
  sessionStatus?: "open" | "suspended" | "closed";
  electronicDevicesAuthorized?: boolean;
  activeTopicTitle: string;
  historicalCutoff?: string | null;
  phaseLabel: string;
  currentSpeakerName: string | null;
  currentSpeakerBadge?: string | null;
  timerDurationSec: number;
  timerRemainingSec: number;
  timerRunning: boolean;
  timerUrgent: boolean;
  upcomingSpeakers: string[];
  quorum: {
    presentTotal: number;
    presentVoting: number;
    quorumRequired: number;
    hasQuorum: boolean;
    qualifiedTwoThirds: number;
    qualifiedLabel?: "2/3" | "3/4";
    simpleRequired?: number | null;
    absoluteHalfPlusOne: number;
  };
  activeCaucus: {
    label: string;
    topic: string;
    totalMinutes: number;
    remainingSec: number;
    extended: boolean;
  } | null;
  activeMotionInterrupt?: {
    label: string;
    proposer: string;
    note?: string;
  } | null;
  activeIllustration?: {
    title: string;
    presenter: string;
    imageUrl?: string;
  } | null;
  activeVote: {
    title: string;
    mode: "economic" | "nominal";
    isEconomicHandRaise?: boolean;
    roundNo: 1 | 2 | 3;
    majorityLabel: string;
    votesFor: number;
    votesAgainst: number;
    votesAbstain: number;
    currentVoterName: string | null;
    result: "open" | "approved" | "rejected" | "vetoed";
    vetoedBy: string[];
    autoApprovedUnanimous?: boolean;
    abstentionsExceededHalf?: boolean;
  } | null;
  updatedAt: string;
}

export const STAFF_ROLE_LABELS: Record<CommitteeStaffDTO["staff_role"], string> = {
  president: "Presidente",
  vice_president: "Vicepresidente",
  moderator: "Moderador",
  conference_officer: "Oficial de Conferencias",
};

export const DOC_CATEGORY_LABELS: Record<MunDocCategory, string> = {
  handbook: "Handbook general",
  committee_guide: "Guía de comité",
  protocol: "Protocolo oficial",
  position_paper: "Hoja de postura",
  working_paper: "Hoja de trabajo",
  draft_resolution: "Anteproyecto",
  resolution: "Resolución oficial",
  other: "Documento PDF",
};

export const PARLIAMENTARY_DOC_CATEGORY_LABELS: Record<MunDocCategory, string> = {
  handbook: "Handbook general",
  committee_guide: "Iniciativa / Carpeta base",
  protocol: "Protocolo Parlamentario",
  position_paper: "Posicionamiento / Iniciativa",
  working_paper: "Punto de Acuerdo",
  draft_resolution: "Carpeta de Investigación / Propuesta",
  resolution: "Dictamen oficial",
  other: "Documento PDF",
};

export function getDocCategoryLabel(
  category: MunDocCategory,
  engine: ProtocolEngine = "un"
): string {
  return engine === "plenary"
    ? PARLIAMENTARY_DOC_CATEGORY_LABELS[category] ?? "Documento PDF"
    : DOC_CATEGORY_LABELS[category] ?? "Documento PDF";
}

export function getEngineLabel(engine: ProtocolEngine): string {
  return engine === "un" ? "Protocolo ONU" : "Protocolo Parlamentario";
}

export const DEMO_COMMITTEES: CommitteeDTO[] = [
  {
    id: "demo-csonu",
    slug: "consejo-de-seguridad",
    name: "Consejo de Seguridad de las Naciones Unidas",
    acronym: "CSONU",
    description:
      "Órgano principal encargado del mantenimiento de la paz y seguridad internacionales. Opera bajo Protocolo ONU con derecho a veto habilitado para los cinco miembros permanentes.",
    engine: "un",
    status: "active",
    config: { veto_enabled: true, established_total: 10 },
    topics: [
      {
        id: "t-csonu-1",
        position: 1,
        title: "Seguridad marítima y resiliencia de cadenas de suministro en el Mar Rojo",
        description:
          "Evaluación de corredores comerciales, protección a buques mercantes y coordinación multilateral bajo el Capítulo VII.",
        historical_cutoff: null,
        is_current: true,
      },
      {
        id: "t-csonu-2",
        position: 2,
        title: "Gobernanza internacional de sistemas autónomos en zonas de conflicto",
        description:
          "Estándares mínimos de control humano y mecanismos de verificación técnica.",
        historical_cutoff: null,
        is_current: false,
      },
    ],
    staff: [
      { id: "st-1", full_name: "Fernanda Álvarez Morales", staff_role: "president" },
      { id: "st-2", full_name: "Sebastián Ortega Luna", staff_role: "moderator" },
      { id: "st-3", full_name: "Camila Navarro Ruiz", staff_role: "conference_officer" },
    ],
    delegations: [
      { id: "d-us", name: "Estados Unidos", delegationType: "veto", standing: "active", awardIneligible: false },
      { id: "d-ru", name: "Federación de Rusia", delegationType: "veto", standing: "active", awardIneligible: false },
      { id: "d-fr", name: "Francia", delegationType: "veto", standing: "active", awardIneligible: false },
      { id: "d-uk", name: "Reino Unido", delegationType: "veto", standing: "active", awardIneligible: false },
      { id: "d-cn", name: "República Popular China", delegationType: "veto", standing: "active", awardIneligible: false },
      { id: "d-mx", name: "Estados Unidos Mexicanos", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "d-br", name: "Brasil", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "d-jp", name: "Japón", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "d-eg", name: "Egipto", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "d-oim", name: "Organización Marítima Internacional (OMI)", delegationType: "observer", standing: "active", awardIneligible: false },
    ],
    documents: [
      {
        id: "doc-1",
        committee_id: null,
        scope: "general",
        category: "handbook",
        title: "Handbook General · Tlatocan MUN FCA UNAM",
        file_name: "Handbook-General-Tlatocan.pdf",
        size_bytes: 2_450_000,
        created_at: "2026-09-01T12:00:00Z",
      },
      {
        id: "doc-2",
        committee_id: "demo-csonu",
        scope: "committee",
        category: "protocol",
        title: "Protocolo Oficial ONU · Reglas de Procedimiento",
        file_name: "Protocolo-ONU-Tlatocan.pdf",
        size_bytes: 1_180_000,
        created_at: "2026-09-02T12:00:00Z",
      },
      {
        id: "doc-3",
        committee_id: "demo-csonu",
        scope: "committee",
        category: "committee_guide",
        title: "Guía de Estudio CSONU · Tópico A: Seguridad Marítima",
        file_name: "Guia-CSONU-Topico-A.pdf",
        size_bytes: 3_120_000,
        created_at: "2026-09-05T12:00:00Z",
      },
    ],
  },
  {
    id: "demo-senado",
    slug: "camara-de-senadores",
    name: "Cámara de Senadores · Parlamento Nacional",
    acronym: "SENADO",
    description:
      "Simulación legislativa bajo Protocolo Parlamentario: presentación de iniciativas por partido, rondas a favor/en contra, réplicas y contrarréplicas, mociones que pueden interrumpir en cualquier momento, desafuero por mayoría calificada (3/4) y votación económica con dictamen.",
    engine: "plenary",
    status: "active",
    config: { veto_enabled: false, established_total: 10 },
    topics: [
      {
        id: "t-sen-1",
        position: 1,
        title: "Iniciativa de reforma integral para la digitalización fiscal de MiPyMEs y simplificación administrativa",
        description:
          "Discusión legislativa en el Senado sobre incentivos contables, cumplimiento electrónico y protección de datos empresariales.",
        historical_cutoff: null,
        is_current: true,
      },
    ],
    staff: [
      { id: "st-4", full_name: "Mauricio Herrera Delgado", staff_role: "president" },
      { id: "st-5", full_name: "Andrea Salazar Pineda", staff_role: "vice_president" },
      { id: "st-6", full_name: "Luis Enrique Castro", staff_role: "conference_officer" },
      { id: "st-7", full_name: "Paola Domínguez Vera", staff_role: "moderator" },
    ],
    delegations: [
      { id: "sen-1", name: "Sen. Aguascalientes (Bancada A)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-2", name: "Sen. Baja California (Bancada B)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-3", name: "Sen. Ciudad de México (Bancada A)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-4", name: "Sen. Estado de México (Bancada C)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-5", name: "Sen. Jalisco (Bancada B)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-6", name: "Sen. Nuevo León (Bancada C)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-7", name: "Sen. Oaxaca (Bancada A)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-8", name: "Sen. Puebla (Bancada B)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-9", name: "Sen. Veracruz (Bancada C)", delegationType: "member", standing: "active", awardIneligible: false },
      { id: "sen-10", name: "Sen. Yucatán (Bancada A)", delegationType: "member", standing: "active", awardIneligible: false },
    ],
    documents: [
      {
        id: "doc-4",
        committee_id: null,
        scope: "general",
        category: "handbook",
        title: "Handbook General · Tlatocan FCA UNAM",
        file_name: "Handbook-General-Tlatocan.pdf",
        size_bytes: 2_450_000,
        created_at: "2026-09-01T12:00:00Z",
      },
      {
        id: "doc-5",
        committee_id: "demo-senado",
        scope: "committee",
        category: "protocol",
        title: "Protocolo de un Parlamento · Reglas de Procedimiento",
        file_name: "Protocolo-Parlamentario-Tlatocan.pdf",
        size_bytes: 1_420_000,
        created_at: "2026-09-03T12:00:00Z",
      },
      {
        id: "doc-6",
        committee_id: "demo-senado",
        scope: "committee",
        category: "committee_guide",
        title: "Iniciativa Base · Digitalización Fiscal para MiPyMEs",
        file_name: "Iniciativa-Base-Senado.pdf",
        size_bytes: 2_010_000,
        created_at: "2026-09-06T12:00:00Z",
      },
    ],
  },
];

export function getDemoCommitteeBySlug(slug: string): CommitteeDTO | null {
  return DEMO_COMMITTEES.find((c) => c.slug === slug) ?? null;
}

export function buildDefaultAttendance(delegations: DelegationRecord[]): AttendanceRecord[] {
  return delegations.map((d) => ({
    delegationId: d.id,
    status: d.delegationType === "observer" ? "present" : "present_voting",
  }));
}

export function buildDefaultSanctions(): SanctionRecord[] {
  return [];
}

export function getBroadcastChannelName(slug: string): string {
  return `tlatocan-committee-${slug}`;
}
