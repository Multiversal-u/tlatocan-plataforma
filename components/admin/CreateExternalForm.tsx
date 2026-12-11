"use client";

import React, { useActionState, useState } from "react";
import { Button, Input, PasswordInput, Select } from "@/components/ui/Primitives";
import {
  createExternalUserAction,
  type AdminActionResult,
} from "@/app/admin/actions";

interface CommitteeOption {
  id: string;
  name: string;
  acronym: string;
}

const initialState: AdminActionResult = {};

export function CreateExternalForm({
  committees,
}: {
  committees: CommitteeOption[];
}) {
  const [state, formAction, pending] = useActionState(
    createExternalUserAction,
    initialState
  );
  const [kind, setKind] = useState<"delegate" | "staff">("delegate");

  return (
    <form
      action={formAction}
      className="glass-cream space-y-5 rounded-[22px] p-6 sm:p-7"
    >
      <div>
        <span className="text-xs font-medium uppercase tracking-[0.12em] text-marino/65">
          Alta directa por Mesa Directiva
        </span>
        <h2 className="mt-1 text-2xl font-extralight text-marino">
          Registrar Externo MUN
        </h2>
        <p className="mt-1 text-xs font-normal text-marino/75">
          Su cuenta tendrá acceso únicamente a Modo MUN (bloqueado por middleware y RLS en Día a día y Simulaciones).
        </p>
      </div>

      {state.error && (
        <div className="rounded-[12px] border border-ladrillo/30 bg-ladrillo/10 px-4 py-3 text-sm text-ladrillo">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-[12px] bg-marino px-4 py-3 text-sm text-crema">
          {state.success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Nombre completo
          </label>
          <Input name="fullName" required placeholder="Ej. Valeria Méndez Soto" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Correo electrónico
          </label>
          <Input name="email" type="email" required placeholder="participante@correo.com" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Institución de procedencia
          </label>
          <Input name="institution" required placeholder="Ej. FCPyS UNAM / IPN / ITAM" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Contraseña inicial temporal (entrega directa)
          </label>
          <PasswordInput
            name="initialPassword"
            minLength={8}
            required
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres (usa el ojito para verificar)"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Asignar a comité (opcional)
          </label>
          <Select name="committeeId" defaultValue="">
            <option value="">Asignar después</option>
            {committees.map((c) => (
              <option key={c.id} value={c.id}>
                {c.acronym} — {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Rol dentro del comité
          </label>
          <Select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as "delegate" | "staff")}
          >
            <option value="delegate">Delegado</option>
            <option value="staff">Mesa de Comité</option>
          </Select>
        </div>

        {kind === "delegate" ? (
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
              Representación / País / Cargo (una persona por delegación)
            </label>
            <Input name="delegationName" placeholder="Ej. República Francesa" />
          </div>
        ) : (
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
              Cargo en Mesa de Comité
            </label>
            <Select name="staffRole" defaultValue="moderator">
              <option value="president">Presidente</option>
              <option value="vice_president">Vicepresidente</option>
              <option value="moderator">Moderador</option>
              <option value="conference_officer">Oficial de Conferencias</option>
            </Select>
          </div>
        )}
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Dando de alta..." : "Crear cuenta de Externo MUN"}
      </Button>
    </form>
  );
}
