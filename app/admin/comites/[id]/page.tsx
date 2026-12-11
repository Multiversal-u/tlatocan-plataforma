import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEMO_COMMITTEES, MAX_COMMITTEE_TOPICS, STAFF_ROLE_LABELS } from "@/lib/mun/demo";
import {
  addCommitteeTopicAction,
  addVacantDelegationAction,
  assignCommitteeParticipantAction,
  deleteCommitteeTopicAction,
  deleteDelegationAction,
  removeCommitteeMemberAction,
} from "@/app/(app)/mun/actions";
import { Button, Input, Select, SupabaseNotice } from "@/components/ui/Primitives";

export default async function AdminCommitteeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const configured = isSupabaseConfigured();

  let committee: {
    id: string;
    slug: string;
    name: string;
    acronym: string;
    engine: "un" | "plenary";
    vetoEnabled: boolean;
  } | null = null;
  let topics: Array<{ id: string; position: number; title: string }> = [];
  let delegations: Array<{ id: string; name: string; delegation_type: string }> = [];
  let staff: Array<{ id: string; full_name: string; staff_role: string }> = [];
  let users: Array<{ id: string; full_name: string; account_level: string }> = [];

  if (!configured) {
    const demo = DEMO_COMMITTEES.find((c) => c.id === id) ?? DEMO_COMMITTEES[0];
    committee = {
      id: demo.id,
      slug: demo.slug,
      name: demo.name,
      acronym: demo.acronym,
      engine: demo.engine,
      vetoEnabled: Boolean(demo.config.veto_enabled),
    };
    topics = demo.topics.map((t) => ({ id: t.id, position: t.position, title: t.title }));
    delegations = demo.delegations.map((d) => ({
      id: d.id,
      name: d.name,
      delegation_type: d.delegationType,
    }));
    staff = demo.staff.map((s) => ({
      id: s.id,
      full_name: s.full_name,
      staff_role: s.staff_role,
    }));
    users = [
      { id: "u1", full_name: "Valeria Mendoza Ríos", account_level: "member" },
      { id: "u2", full_name: "Diego Alejandro Torres", account_level: "member" },
      { id: "u3", full_name: "Carlos Méndez (Invitado FCPyS)", account_level: "external" },
    ];
  } else {
    const supabase = await createSupabaseServerClient();
    if (!supabase) notFound();

    const { data: row } = await supabase
      .from("committees")
      .select("id, slug, name, acronym, engine, config")
      .eq("id", id)
      .single();
    if (!row) notFound();

    const cfg = (row.config ?? {}) as { veto_enabled?: boolean };
    committee = {
      id: row.id,
      slug: row.slug,
      name: row.name,
      acronym: row.acronym,
      engine: row.engine as "un" | "plenary",
      vetoEnabled: Boolean(cfg.veto_enabled),
    };

    const [tRes, dRes, mRes, uRes] = await Promise.all([
      supabase
        .from("committee_topics")
        .select("id, position, title")
        .eq("committee_id", id)
        .order("position"),
      supabase
        .from("delegations")
        .select("id, name, delegation_type")
        .eq("committee_id", id)
        .order("sort_key"),
      supabase
        .from("committee_members")
        .select("id, staff_role, kind, profiles(full_name)")
        .eq("committee_id", id)
        .eq("kind", "staff"),
      supabase
        .from("profiles")
        .select("id, full_name, account_level")
        .in("account_level", ["member", "club_admin", "external"])
        .eq("is_active", true)
        .order("full_name"),
    ]);

    topics = tRes.data ?? [];
    delegations = dRes.data ?? [];
    staff = (mRes.data ?? []).map((m) => {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      return {
        id: m.id,
        full_name: (p as { full_name?: string } | null)?.full_name ?? "Integrante",
        staff_role: m.staff_role ?? "moderator",
      };
    });
    users = uRes.data ?? [];
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/comites" className="text-xs text-marino/65 hover:text-marino">
            ← Volver a Comités
          </Link>
          <h2 className="mt-1 text-2xl font-light uppercase tracking-[0.04em] text-marino sm:text-3xl">
            {committee.name} ({committee.acronym})
          </h2>
          <p className="text-xs text-marino/70">
            Motor: {committee.engine === "un" ? "Protocolo ONU" : "Protocolo Parlamentario"}
            {committee.vetoEnabled ? " · Derecho a veto habilitado" : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/mun/${committee.slug}`}
            className="rounded-[10px] border border-marino/25 px-3.5 py-2 text-xs font-medium text-marino"
          >
            Vista Delegado
          </Link>
          <Link
            href={`/mun/${committee.slug}/mesa`}
            className="rounded-[10px] bg-dorado px-3.5 py-2 text-xs font-semibold text-marino"
          >
            Consola Mesa
          </Link>
        </div>
      </div>

      {!configured ? (
        <SupabaseNotice context="Vista previa del gestor de padrón y tópicos del comité. Conecta Supabase para guardar asignaciones reales de usuarios internos y Externos MUN." />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Asignar usuario (interno o externo) como Delegado o Mesa de Comité */}
        <section className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4 lg:col-span-6">
          <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
            Asignar participante al comité
          </h3>
          <form
            action={async (fd) => {
              "use server";
              if (!isSupabaseConfigured()) return;
              await assignCommitteeParticipantAction(fd);
            }}
            className="space-y-3"
          >
            <input type="hidden" name="committeeId" value={committee.id} />
            <Select name="userId" required>
              <option value="">Selecciona un miembro o Externo MUN</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.account_level === "external" ? "Externo MUN" : "Interno"})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Select name="kind" defaultValue="delegate">
                <option value="delegate">
                  {committee.engine === "plenary"
                    ? "Senador / Legislador (1 por curul)"
                    : "Delegado (1 por delegación)"}
                </option>
                <option value="staff">Mesa de Comité</option>
              </Select>
              <Select name="staffRole" defaultValue="president">
                <option value="president">Presidente</option>
                <option value="vice_president">Vicepresidente</option>
                <option value="moderator">Moderador</option>
                <option value="conference_officer">Oficial de Conferencias</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                name="delegationName"
                placeholder={
                  committee.engine === "plenary"
                    ? "Senador/a y Partido (si es legislador)"
                    : "Delegación / País (si es delegado)"
                }
              />
              <Select name="delegationType" defaultValue="member">
                <option value="member">Miembro regular</option>
                <option value="observer">Observador</option>
                {committee.vetoEnabled ? (
                  <option value="veto">Miembro con Veto</option>
                ) : null}
              </Select>
            </div>
            <Button type="submit" disabled={!configured}>
              Guardar asignación
            </Button>
          </form>

          <div className="border-t border-marino/10 pt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-marino/65">
              Mesa actual ({staff.length})
            </p>
            {staff.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 rounded-[10px] bg-crema px-3.5 py-2 text-xs"
              >
                <div>
                  <span className="font-medium text-marino">{st.full_name}</span>{" "}
                  <span className="text-marino/65">
                    · {STAFF_ROLE_LABELS[st.staff_role as keyof typeof STAFF_ROLE_LABELS] ?? st.staff_role}
                  </span>
                </div>
                <form
                  action={async (fd) => {
                    "use server";
                    if (!isSupabaseConfigured()) return;
                    await removeCommitteeMemberAction(fd);
                  }}
                >
                  <input type="hidden" name="memberId" value={st.id} />
                  <input type="hidden" name="committeeId" value={committee.id} />
                  <button
                    type="submit"
                    disabled={!configured}
                    className="cursor-pointer text-ladrillo hover:underline disabled:opacity-40"
                  >
                    Quitar
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>

        {/* Tópicos y Padrón de delegaciones */}
        <section className="space-y-6 lg:col-span-6">
          <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Tópicos del comité ({topics.length} / {MAX_COMMITTEE_TOPICS})
            </h3>
            {topics.length < MAX_COMMITTEE_TOPICS ? (
              <form
                action={async (fd) => {
                  "use server";
                  if (!isSupabaseConfigured()) return;
                  await addCommitteeTopicAction(fd);
                }}
                className="flex flex-wrap gap-2"
              >
                <input type="hidden" name="committeeId" value={committee.id} />
                <input type="hidden" name="committeeSlug" value={committee.slug} />
                <Input
                  name="title"
                  placeholder={`Nuevo tópico (${topics.length + 1} de ${MAX_COMMITTEE_TOPICS})`}
                  required
                  className="flex-1"
                />
                <Input
                  name="historicalCutoff"
                  type="date"
                  title="Fecha de corte histórica opcional"
                  className="w-40"
                />
                <Button type="submit" size="sm" disabled={!configured}>
                  Agregar
                </Button>
              </form>
            ) : (
              <p className="text-xs text-marino/65">
                Máximo de {MAX_COMMITTEE_TOPICS} tópicos alcanzado.
              </p>
            )}
            <ul className="space-y-2 text-sm">
              {topics.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-marino/10 bg-crema px-3.5 py-2 text-marino"
                >
                  <span>
                    <strong>Tópico {t.position}:</strong> {t.title}
                  </span>
                  <form
                    action={async () => {
                      "use server";
                      if (!isSupabaseConfigured()) return;
                      await deleteCommitteeTopicAction({
                        topicId: t.id,
                        committeeId: committee.id,
                        committeeSlug: committee.slug,
                      });
                    }}
                  >
                    <button
                      type="submit"
                      disabled={!configured}
                      className="cursor-pointer text-xs text-ladrillo hover:underline disabled:opacity-40"
                    >
                      Eliminar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[20px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-marino">
              Padrón de delegaciones ({delegations.length})
            </h3>
            <form
              action={async (fd) => {
                "use server";
                if (!isSupabaseConfigured()) return;
                await addVacantDelegationAction(fd);
              }}
              className="grid grid-cols-1 gap-2 sm:grid-cols-12"
            >
              <input type="hidden" name="committeeId" value={committee.id} />
              <Input
                name="name"
                placeholder="Nombre de delegación vacante"
                required
                className="sm:col-span-6"
              />
              <Select name="delegationType" defaultValue="member" className="sm:col-span-4">
                <option value="member">Miembro</option>
                <option value="observer">Observador</option>
                {committee.vetoEnabled ? <option value="veto">Con Veto</option> : null}
              </Select>
              <Button type="submit" size="sm" disabled={!configured} className="sm:col-span-2">
                + Alta
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {delegations.map((d) => (
                <span
                  key={d.id}
                  className="inline-flex items-center gap-2 rounded-full border border-marino/15 bg-crema px-3 py-1 text-xs text-marino"
                >
                  <span>
                    {d.name}
                    {d.delegation_type === "veto" ? " · VETO" : ""}
                    {d.delegation_type === "observer" ? " · Obs." : ""}
                  </span>
                  <form
                    action={async (fd) => {
                      "use server";
                      if (!isSupabaseConfigured()) return;
                      await deleteDelegationAction(fd);
                    }}
                  >
                    <input type="hidden" name="delegationId" value={d.id} />
                    <input type="hidden" name="committeeId" value={committee.id} />
                    <button
                      type="submit"
                      disabled={!configured}
                      title="Eliminar delegación"
                      className="cursor-pointer text-marino/45 hover:text-ladrillo disabled:opacity-40"
                    >
                      ×
                    </button>
                  </form>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
