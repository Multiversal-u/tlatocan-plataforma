"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  resetPasswordDirectAction,
  setMemberGovernanceAction,
} from "@/app/admin/actions";
import { SUGGESTED_BOARD_TITLES, type AccountLevel } from "@/lib/auth/types";
import { Button, Input, PasswordInput, Select } from "@/components/ui/Primitives";

export interface MemberRowDTO {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  account_level: AccountLevel;
  is_president: boolean;
  board_title: string | null;
  is_active: boolean;
  must_change_password: boolean;
  account_number: string | null;
  degree: string | null;
  semester: number | null;
  shift: string | null;
  attendance_pct: number | null;
  attendance_sessions: number;
  docs_count: number;
}

export interface ClubKpiDTO {
  activeInternalCount: number;
  degreeCounts: Record<string, number>;
  degreesCovered: number;
  avgAttendancePct: number;
  avgDocsPerMember: number;
  totalDocsProduced: number;
  committeesCount: number;
}

interface MembersGovernanceClientProps {
  configured: boolean;
  currentUserId: string;
  isCurrentUserPresident: boolean;
  initialMembers: MemberRowDTO[];
  kpis: ClubKpiDTO;
}

const FCA_DEGREES_LIST = [
  "Administración",
  "Contaduría",
  "Informática",
  "Negocios Internacionales",
];

export function MembersGovernanceClient({
  configured,
  currentUserId,
  isCurrentUserPresident,
  initialMembers,
  kpis,
}: MembersGovernanceClientProps) {
  const [members, setMembers] = useState<MemberRowDTO[]>(initialMembers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "board" | "member" | "inactive">("all");
  const [degreeFilter, setDegreeFilter] = useState<string>("all");
  const [notice, setNotice] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Modal de edición de rol / cargo (solo Presidencia)
  const [editingMember, setEditingMember] = useState<MemberRowDTO | null>(null);
  const [editLevel, setEditLevel] = useState<"member" | "club_admin">("member");
  const [editBoardTitle, setEditBoardTitle] = useState<string>("");
  const [editIsPresident, setEditIsPresident] = useState<boolean>(false);
  const [editIsActive, setEditIsActive] = useState<boolean>(true);

  // Modal de restablecer contraseña temporal
  const [resetTarget, setResetTarget] = useState<MemberRowDTO | null>(null);
  const [tempPassword, setTempPassword] = useState("");

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter === "board" && (m.account_level !== "club_admin" || !m.is_active)) return false;
      if (roleFilter === "member" && (m.account_level !== "member" || !m.is_active)) return false;
      if (roleFilter === "inactive" && m.is_active) return false;
      if (degreeFilter !== "all" && m.degree !== degreeFilter) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.account_number ?? "").includes(q) ||
        (m.board_title ?? "").toLowerCase().includes(q)
      );
    });
  }, [members, search, roleFilter, degreeFilter]);

  const openGovernanceEditor = (m: MemberRowDTO) => {
    setEditingMember(m);
    setEditLevel(m.account_level === "club_admin" ? "club_admin" : "member");
    setEditBoardTitle(m.board_title ?? (m.is_president ? "Presidencia" : "Mesa Directiva"));
    setEditIsPresident(m.is_president);
    setEditIsActive(m.is_active);
    setNotice(null);
  };

  const handleSaveGovernance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    const nextTitle =
      editLevel === "club_admin"
        ? editBoardTitle.trim() || (editIsPresident ? "Presidencia" : "Mesa Directiva")
        : null;
    const nextIsPres = editLevel === "club_admin" ? editIsPresident : false;

    if (
      editIsPresident &&
      !editingMember.is_president &&
      !window.confirm(
        `¿Confirmas otorgar el acceso maestro de Presidencia a ${editingMember.full_name}? Podrá modificar cargos y miembros de la Mesa Directiva.`
      )
    ) {
      return;
    }

    if (!configured) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === editingMember.id
            ? {
                ...m,
                account_level: editLevel,
                board_title: nextTitle,
                is_president: nextIsPres,
                is_active: editIsActive,
              }
            : m
        )
      );
      setEditingMember(null);
      setNotice({ type: "ok", text: "Rol actualizado en vista local." });
      return;
    }

    startTransition(async () => {
      const res = await setMemberGovernanceAction({
        userId: editingMember.id,
        accountLevel: editLevel,
        isPresident: nextIsPres,
        boardTitle: nextTitle ?? "",
        isActive: editIsActive,
      });

      if (res.error) {
        setNotice({ type: "error", text: res.error });
        return;
      }

      setMembers((prev) =>
        prev.map((m) =>
          m.id === editingMember.id
            ? {
                ...m,
                account_level: editLevel,
                board_title: nextTitle,
                is_president: nextIsPres,
                is_active: editIsActive,
              }
            : m
        )
      );
      setEditingMember(null);
      setNotice({ type: "ok", text: res.success ?? "Rol actualizado correctamente." });
    });
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || tempPassword.trim().length < 8) {
      setNotice({ type: "error", text: "La contraseña temporal debe tener al menos 8 caracteres." });
      return;
    }

    if (!configured) {
      setResetTarget(null);
      setTempPassword("");
      setNotice({
        type: "ok",
        text: `Contraseña temporal simulada para ${resetTarget.full_name}.`,
      });
      return;
    }

    startTransition(async () => {
      const res = await resetPasswordDirectAction({
        userId: resetTarget.id,
        tempPassword: tempPassword.trim(),
      });
      if (res.error) {
        setNotice({ type: "error", text: res.error });
        return;
      }
      setMembers((prev) =>
        prev.map((m) => (m.id === resetTarget.id ? { ...m, must_change_password: true } : m))
      );
      setResetTarget(null);
      setTempPassword("");
      setNotice({ type: "ok", text: res.success ?? "Contraseña temporal actualizada." });
    });
  };

  const boardMembers = members.filter((m) => m.account_level === "club_admin" && m.is_active);

  return (
    <div className="space-y-8">
      {notice ? (
        <div
          role="status"
          className={`rounded-[14px] border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-ladrillo/40 bg-ladrillo/10 text-ladrillo"
              : "border-marino/20 bg-crema-elevada text-marino"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {/* 1. Indicadores de éxito del semestre (KPIs de la Propuesta) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Seguimiento semestral · Métricas verificables
            </p>
            <h2 className="mt-1 text-2xl font-extralight text-marino">
              Indicadores del club (KPIs)
            </h2>
          </div>
          <p className="text-xs text-marino/65">
            Padrón confidencial exclusivo de la Mesa Directiva (Art. 16).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-[18px] bg-marino p-5 text-crema">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-dorado">
              Captación activa
            </p>
            <p className="mt-2 tabular-nums text-4xl font-thin text-crema">
              {kpis.activeInternalCount}
            </p>
            <p className="mt-1 text-xs text-crema/70">Meta piloto: 15 a 25 alumnos</p>
          </div>

          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
              Cobertura académica
            </p>
            <p className="mt-2 tabular-nums text-4xl font-thin text-marino">
              {kpis.degreesCovered}
              <span className="text-xl text-marino/45"> / 4</span>
            </p>
            <p className="mt-1 text-xs text-marino/65">Licenciaturas FCA representadas</p>
          </div>

          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
              Retención estudiantil
            </p>
            <p className="mt-2 tabular-nums text-4xl font-thin text-marino">
              {kpis.avgAttendancePct}%
            </p>
            <p className="mt-1 text-xs text-marino/65">Meta: ≥ 70% de asistencia</p>
          </div>

          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
              Producción documental
            </p>
            <p className="mt-2 tabular-nums text-4xl font-thin text-marino">
              {kpis.avgDocsPerMember.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-marino/65">
              Textos/alumno ({kpis.totalDocsProduced} total · meta 2)
            </p>
          </div>

          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-marino/60">
              Simulaciones prácticas
            </p>
            <p className="mt-2 tabular-nums text-4xl font-thin text-marino">
              {kpis.committeesCount}
            </p>
            <p className="mt-1 text-xs text-marino/65">Comités creados (meta ≥ 2)</p>
          </div>
        </div>

        {/* Cobertura por licenciatura FCA */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FCA_DEGREES_LIST.map((deg) => {
            const count = kpis.degreeCounts[deg] ?? 0;
            return (
              <div
                key={deg}
                className="flex items-center justify-between rounded-[14px] border border-marino/10 bg-crema-elevada px-4 py-3 text-xs"
              >
                <span className="font-medium text-marino">{deg}</span>
                <span
                  className={`tabular-nums rounded-full px-2.5 py-0.5 font-semibold ${
                    count > 0 ? "bg-marino text-dorado" : "bg-marino/10 text-marino/55"
                  }`}
                >
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Mesa Directiva en funciones */}
      <section className="rounded-[22px] border border-marino/12 bg-crema-elevada p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
              Órgano colegiado · Facultades operativas compartidas
            </p>
            <h2 className="mt-0.5 text-xl font-light text-marino">
              Mesa Directiva en funciones ({boardMembers.length})
            </h2>
          </div>
          {isCurrentUserPresident ? (
            <span className="rounded-full bg-marino px-3 py-1 text-[11px] font-medium text-dorado">
              Solo Presidencia puede agregar, editar cargos o relevar integrantes
            </span>
          ) : (
            <span className="rounded-full border border-marino/20 px-3 py-1 text-[11px] text-marino/70">
              Vista de consulta · Cambios reservados a Presidencia
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {boardMembers.map((bm) => (
            <div
              key={bm.id}
              className="flex flex-col justify-between rounded-[16px] border border-marino/12 bg-crema p-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-marino px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-dorado">
                    {bm.board_title || (bm.is_president ? "Presidencia" : "Mesa Directiva")}
                  </span>
                  {bm.is_president ? (
                    <span className="rounded-full border border-dorado/60 bg-dorado/15 px-2 py-0.5 text-[10px] font-semibold text-marino">
                      Maestro
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-sm font-medium text-marino">{bm.full_name}</p>
                <p className="text-xs text-marino/65">{bm.email}</p>
                {bm.degree ? (
                  <p className="mt-1 text-[11px] text-marino/60">
                    {bm.degree} · {bm.semester ?? "—"}º
                  </p>
                ) : null}
              </div>

              {isCurrentUserPresident ? (
                <div className="mt-3 pt-2.5 border-t border-marino/10">
                  <button
                    type="button"
                    onClick={() => openGovernanceEditor(bm)}
                    className="cursor-pointer text-xs font-medium text-marino underline hover:text-marino/70"
                  >
                    Editar cargo o relevar
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Padrón completo de miembros internos */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extralight text-marino">
            Padrón de miembros internos ({filteredMembers.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nombre, cuenta, correo o cargo..."
              className="w-64 !py-2 !text-xs"
            />
            <Select
              value={degreeFilter}
              onChange={(e) => setDegreeFilter(e.target.value)}
              className="w-48 !py-2 !text-xs"
            >
              <option value="all">Todas las licenciaturas</option>
              {FCA_DEGREES_LIST.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Todos"],
              ["board", "Mesa Directiva"],
              ["member", "Miembros regulares"],
              ["inactive", "Inactivos / Baja"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                roleFilter === key
                  ? "bg-marino font-medium text-dorado"
                  : "border border-marino/15 bg-crema-elevada text-marino/75 hover:border-marino/40"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredMembers.length === 0 ? (
          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-8 text-sm text-marino/70">
            No hay miembros que coincidan con este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-marino/12 bg-crema-elevada">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-marino/12 bg-crema text-[11px] font-semibold uppercase tracking-[0.06em] text-marino/70">
                <tr>
                  <th className="px-4 py-3">Integrante</th>
                  <th className="px-4 py-3">FCA UNAM</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3 text-center">Asistencia</th>
                  <th className="px-4 py-3 text-center">Textos</th>
                  <th className="px-4 py-3">Rol / Cargo</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marino/10">
                {filteredMembers.map((m) => {
                  const canResetThisUser = !m.is_president || isCurrentUserPresident;
                  return (
                    <tr key={m.id} className={!m.is_active ? "opacity-60" : ""}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-marino">
                          {m.full_name}
                          {m.id === currentUserId ? (
                            <span className="ml-1.5 text-[11px] font-normal text-marino/55">
                              (tú)
                            </span>
                          ) : null}
                        </p>
                        {!m.is_active ? (
                          <span className="mt-0.5 inline-block rounded border border-ladrillo/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ladrillo">
                            Cuenta dada de baja
                          </span>
                        ) : m.must_change_password ? (
                          <span className="mt-0.5 inline-block rounded border border-dorado/60 bg-dorado/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-marino">
                            Clave temporal pendiente
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-marino/80">
                        {m.degree ? (
                          <>
                            <p className="font-medium text-marino">{m.degree}</p>
                            <p className="tabular-nums text-marino/65">
                              Cta. {m.account_number ?? "—"} · {m.semester ?? "—"}º ({m.shift ?? "—"})
                            </p>
                          </>
                        ) : (
                          <span className="text-marino/55">Sin ficha académica</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-marino/75">
                        <p>{m.email}</p>
                        {m.phone ? <p className="tabular-nums text-marino/60">{m.phone}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums text-xs">
                        {m.attendance_sessions > 0 && m.attendance_pct !== null ? (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              m.attendance_pct >= 70
                                ? "bg-marino text-dorado"
                                : "border border-marino/20 text-marino"
                            }`}
                          >
                            {m.attendance_pct}%
                          </span>
                        ) : (
                          <span className="text-marino/45">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums text-xs font-medium text-marino">
                        {m.docs_count}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {m.account_level === "club_admin" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-marino px-2.5 py-0.5 text-[11px] font-medium text-dorado">
                            {m.board_title || (m.is_president ? "Presidencia" : "Mesa Directiva")}
                          </span>
                        ) : (
                          <span className="inline-block rounded-full border border-marino/20 px-2.5 py-0.5 text-[11px] text-marino/80">
                            Miembro regular
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {isCurrentUserPresident ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => openGovernanceEditor(m)}
                            >
                              Rol / Cargo
                            </Button>
                          ) : null}
                          {canResetThisUser ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setResetTarget(m);
                                setTempPassword("");
                              }}
                            >
                              Clave temp.
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Gestionar rol / cargo de Mesa Directiva (exclusivo Presidencia) */}
      {editingMember && isCurrentUserPresident ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marino/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveGovernance}
            className="w-full max-w-lg space-y-5 rounded-[22px] border border-marino/15 bg-crema p-6 shadow-2xl"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                Acceso maestro · Presidencia
              </p>
              <h3 className="mt-1 text-xl font-medium text-marino">{editingMember.full_name}</h3>
              <p className="text-xs text-marino/65">{editingMember.email}</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-marino/75">
                  Nivel en el club
                </label>
                <Select
                  value={editLevel}
                  onChange={(e) => {
                    const next = e.target.value as "member" | "club_admin";
                    setEditLevel(next);
                    if (next === "member") {
                      setEditIsPresident(false);
                    } else if (!editBoardTitle.trim()) {
                      setEditBoardTitle("Mesa Directiva");
                    }
                  }}
                >
                  <option value="member">Miembro regular (asistente FCA)</option>
                  <option value="club_admin">Mesa Directiva del Club (facultades operativas completas)</option>
                </Select>
              </div>

              {editLevel === "club_admin" ? (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-marino/75">
                      Cargo / Cartera (texto libre adaptable a la estructura)
                    </label>
                    <Input
                      value={editBoardTitle}
                      onChange={(e) => setEditBoardTitle(e.target.value)}
                      placeholder="Ej. Secretaría Académica y de Investigación"
                      required
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {SUGGESTED_BOARD_TITLES.map((title) => (
                        <button
                          key={title}
                          type="button"
                          onClick={() => setEditBoardTitle(title)}
                          className="cursor-pointer rounded-full border border-marino/20 bg-crema-elevada px-2.5 py-1 text-[11px] text-marino hover:border-marino"
                        >
                          {title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-[14px] border border-marino/15 bg-crema-elevada p-3.5 text-xs text-marino">
                    <input
                      type="checkbox"
                      checked={editIsPresident}
                      onChange={(e) => setEditIsPresident(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-marino"
                    />
                    <span>
                      <strong>Acceso maestro de Presidencia</strong> (permite promover/relevar
                      integrantes de la Mesa Directiva y desactivar cuentas). Déjalo desmarcado para
                      el resto de las secretarías o coordinaciones.
                    </span>
                  </label>
                </>
              ) : null}

              <label className="flex items-start gap-2.5 rounded-[14px] border border-ladrillo/25 bg-ladrillo/5 p-3.5 text-xs text-marino">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-marino"
                />
                <span>
                  <strong>Cuenta activa en la plataforma.</strong> Desmarcar para aplicar baja del
                  padrón (Art. 22) y bloquear el inicio de sesión sin perder el historial.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-marino/10 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingMember(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? "Guardando..." : "Guardar cambios"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal: Restablecer contraseña temporal */}
      {resetTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marino/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md space-y-4 rounded-[22px] border border-marino/15 bg-crema p-6 shadow-2xl"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/65">
                Soporte de acceso · Mesa Directiva
              </p>
              <h3 className="mt-1 text-lg font-medium text-marino">
                Contraseña temporal para {resetTarget.full_name}
              </h3>
              <p className="mt-1 text-xs text-marino/70">
                Al iniciar sesión con esta clave, el sistema le pedirá crear su propia contraseña.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-marino/75">
                Nueva contraseña temporal (mínimo 8 caracteres)
              </label>
              <PasswordInput
                minLength={8}
                required
                autoComplete="new-password"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Ej. Tlatocan2027!"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-marino/10 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setResetTarget(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? "Aplicando..." : "Restablecer clave"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
