import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { UserProfile } from "@/lib/auth/types";
import type {
  CommitteeDTO,
  CommitteeLivePayload,
  CommitteeStaffDTO,
  MunDocCategory,
  MunDocumentDTO,
} from "./demo";
import { DEMO_COMMITTEES, getDemoCommitteeBySlug } from "./demo";
import type { DelegationRecord, ProtocolEngine } from "@/lib/protocols/shared/types";

export interface CommitteeAccessContext {
  committee: CommitteeDTO;
  isOperator: boolean; // Mesa del comité específico o Mesa Directiva del Club
  isClubAdmin: boolean;
  staffRole: CommitteeStaffDTO["staff_role"] | null;
  myDelegation: DelegationRecord | null;
  livePayload: CommitteeLivePayload | null;
}

export interface CommitteeListItem {
  id: string;
  slug: string;
  name: string;
  acronym: string;
  description: string;
  engine: ProtocolEngine;
  status: string;
  vetoEnabled: boolean;
  canOperateMesa: boolean;
  roleLabel: string;
  delegationName: string | null;
  topicCount: number;
}

export async function listAccessibleCommittees(
  profile: UserProfile | null
): Promise<CommitteeListItem[]> {
  if (!isSupabaseConfigured() || !profile) {
    return DEMO_COMMITTEES.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      acronym: c.acronym,
      description: c.description,
      engine: c.engine,
      status: c.status,
      vetoEnabled: Boolean(c.config.veto_enabled),
      canOperateMesa: true,
      roleLabel: "Vista previa · Mesa y Delegado",
      delegationName: c.delegations[5]?.name ?? c.delegations[0]?.name ?? null,
      topicCount: c.topics.length,
    }));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const [committeesRes, membershipsRes, topicsRes] = await Promise.all([
    supabase
      .from("committees")
      .select("id, slug, name, acronym, description, engine, status, config")
      .order("created_at", { ascending: false }),
    supabase
      .from("committee_members")
      .select("id, committee_id, kind, staff_role, delegations(name)")
      .eq("user_id", profile.id),
    supabase.from("committee_topics").select("id, committee_id"),
  ]);

  const membershipByCommittee = new Map<
    string,
    { kind: string; staff_role: string | null; delegationName: string | null }
  >();
  for (const m of membershipsRes.data ?? []) {
    const del = Array.isArray(m.delegations) ? m.delegations[0] : m.delegations;
    membershipByCommittee.set(m.committee_id, {
      kind: m.kind,
      staff_role: m.staff_role,
      delegationName: (del as { name?: string } | null)?.name ?? null,
    });
  }

  const topicCountByCommittee = new Map<string, number>();
  for (const t of topicsRes.data ?? []) {
    topicCountByCommittee.set(
      t.committee_id,
      (topicCountByCommittee.get(t.committee_id) ?? 0) + 1
    );
  }

  const isClubAdmin = profile.account_level === "club_admin";

  return (committeesRes.data ?? []).map((c) => {
    const membership = membershipByCommittee.get(c.id);
    const isStaff = membership?.kind === "staff";
    const cfg = (c.config ?? {}) as { veto_enabled?: boolean };
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      acronym: c.acronym,
      description: c.description,
      engine: c.engine as ProtocolEngine,
      status: c.status,
      vetoEnabled: Boolean(cfg.veto_enabled),
      canOperateMesa: isClubAdmin || isStaff,
      roleLabel: isStaff
        ? "Mesa de Comité"
        : isClubAdmin
          ? "Mesa Directiva del Club"
          : "Delegado",
      delegationName: membership?.delegationName ?? null,
      topicCount: topicCountByCommittee.get(c.id) ?? 0,
    };
  });
}

export async function loadCommitteeContextBySlug(
  slug: string,
  profile: UserProfile | null
): Promise<CommitteeAccessContext | null> {
  if (!isSupabaseConfigured() || !profile) {
    const demo = getDemoCommitteeBySlug(slug);
    if (!demo) return null;
    return {
      committee: demo,
      isOperator: true,
      isClubAdmin: true,
      staffRole: "president",
      myDelegation: demo.delegations[5] ?? demo.delegations[0] ?? null,
      livePayload: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: committeeRow } = await supabase
    .from("committees")
    .select("id, slug, name, acronym, description, engine, status, config")
    .eq("slug", slug)
    .single();

  if (!committeeRow) return null;

  const [topicsRes, membersRes, staffRpcRes, delegationsRes, docsRes, stateRes] =
    await Promise.all([
      supabase
        .from("committee_topics")
        .select("id, position, title, description, historical_cutoff, is_current")
        .eq("committee_id", committeeRow.id)
        .order("position"),
      supabase
        .from("committee_members")
        .select("id, user_id, kind, staff_role, profiles(full_name)")
        .eq("committee_id", committeeRow.id),
      supabase.rpc("get_committee_staff", { p_committee_id: committeeRow.id }),
      supabase
        .from("delegations")
        .select("id, name, sort_key, delegation_type, standing, award_ineligible, member_id")
        .eq("committee_id", committeeRow.id)
        .order("sort_key"),
      supabase
        .from("mun_documents")
        .select(
          "id, committee_id, scope, category, title, storage_path, size_bytes, visibility, owner_delegation_id, created_at"
        )
        .or(`committee_id.is.null,committee_id.eq.${committeeRow.id}`)
        .order("created_at", { ascending: false }),
      supabase
        .from("committee_state")
        .select("payload")
        .eq("committee_id", committeeRow.id)
        .maybeSingle(),
    ]);

  const myMembership = (membersRes.data ?? []).find((m) => m.user_id === profile.id);
  const isClubAdmin = profile.account_level === "club_admin";
  const isOperator = isClubAdmin || myMembership?.kind === "staff";

  // Preferir RPC seguro get_committee_staff (resuelve nombres incluso para delegados/externos)
  const rpcStaff = Array.isArray(staffRpcRes.data)
    ? (staffRpcRes.data as CommitteeStaffDTO[])
    : [];

  const staff: CommitteeStaffDTO[] =
    rpcStaff.length > 0
      ? rpcStaff
      : (membersRes.data ?? [])
          .filter((m) => m.kind === "staff" && m.staff_role)
          .map((m) => {
            const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
            return {
              id: m.id,
              full_name: (prof as { full_name?: string } | null)?.full_name ?? "Integrante de Mesa",
              staff_role: m.staff_role as CommitteeStaffDTO["staff_role"],
            };
          });

  const delegations: DelegationRecord[] = (delegationsRes.data ?? []).map((d) => ({
    id: d.id,
    name: d.name,
    sortKey: d.sort_key,
    delegationType: d.delegation_type as DelegationRecord["delegationType"],
    standing: d.standing as DelegationRecord["standing"],
    awardIneligible: Boolean(d.award_ineligible),
  }));

  const myDelRow = myMembership
    ? (delegationsRes.data ?? []).find((d) => d.member_id === myMembership.id)
    : null;
  const myDelegation = myDelRow
    ? delegations.find((d) => d.id === myDelRow.id) ?? null
    : null;

  const documents: MunDocumentDTO[] = (docsRes.data ?? []).map((d) => ({
    id: d.id,
    committee_id: d.committee_id,
    scope: d.scope as MunDocumentDTO["scope"],
    category: d.category as MunDocCategory,
    title: d.title,
    file_name: String(d.storage_path ?? "").split("/").pop() ?? `${d.title}.pdf`,
    size_bytes: Number(d.size_bytes ?? 0),
    visibility: d.visibility as MunDocumentDTO["visibility"],
    owner_delegation_id: d.owner_delegation_id,
    created_at: d.created_at,
  }));

  const committee: CommitteeDTO = {
    id: committeeRow.id,
    slug: committeeRow.slug,
    name: committeeRow.name,
    acronym: committeeRow.acronym,
    description: committeeRow.description,
    engine: committeeRow.engine as ProtocolEngine,
    status: committeeRow.status as CommitteeDTO["status"],
    config: (committeeRow.config ?? {}) as CommitteeDTO["config"],
    topics: (topicsRes.data ?? []).map((t) => ({
      id: t.id,
      position: t.position,
      title: t.title,
      description: t.description ?? "",
      historical_cutoff: t.historical_cutoff ?? null,
      is_current: Boolean(t.is_current),
    })),
    staff,
    delegations,
    documents,
  };

  return {
    committee,
    isOperator,
    isClubAdmin,
    staffRole: (myMembership?.staff_role as CommitteeStaffDTO["staff_role"] | null) ?? null,
    myDelegation,
    livePayload: (stateRes.data?.payload as CommitteeLivePayload | null) ?? null,
  };
}
