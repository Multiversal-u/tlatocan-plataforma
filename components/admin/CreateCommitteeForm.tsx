"use client";

import React, { useActionState, useState } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui/Primitives";
import { createCommitteeAction, type AdminActionResult } from "@/app/admin/actions";

const initialState: AdminActionResult = {};

export function CreateCommitteeForm() {
  const [state, formAction, pending] = useActionState(
    createCommitteeAction,
    initialState
  );
  const [engine, setEngine] = useState<"un" | "plenary">("un");

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-[20px] border border-marino/12 bg-crema-elevada p-6"
    >
      <div>
        <span className="text-xs font-medium uppercase tracking-[0.12em] text-marino/65">
          Arquitectura Multi-Comité
        </span>
        <h2 className="mt-1 text-2xl font-extralight text-marino">
          Crear comité independiente
        </h2>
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
            Nombre del comité
          </label>
          <Input
            name="name"
            required
            placeholder="Ej. Consejo de Seguridad / Cámara de Senadores"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Siglas
          </label>
          <Input name="acronym" required maxLength={16} placeholder="Ej. CS / CDIP" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Identificador URL (slug)
          </label>
          <Input
            name="slug"
            required
            pattern="[a-z0-9-]+"
            placeholder="ej. consejo-seguridad-2026"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Motor de protocolo
          </label>
          <Select
            name="engine"
            value={engine}
            onChange={(e) => setEngine(e.target.value as "un" | "plenary")}
          >
            <option value="un">Protocolo ONU</option>
            <option value="plenary">Protocolo Parlamentario (Senado / Parlamento)</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Total establecido de delegaciones
          </label>
          <Input
            name="establishedTotal"
            type="number"
            min={2}
            max={250}
            defaultValue={15}
          />
        </div>

        {engine === "un" && (
          <div className="sm:col-span-2 flex items-center gap-3 rounded-[12px] border border-marino/15 bg-crema px-4 py-3">
            <input
              id="vetoEnabled"
              name="vetoEnabled"
              type="checkbox"
              className="h-4 w-4 accent-marino"
            />
            <label htmlFor="vetoEnabled" className="text-sm font-normal text-marino">
              Habilitar derecho a veto (exclusivo para Consejo de Seguridad: EE. UU., Rusia, Reino Unido, Francia y China)
            </label>
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Tópico principal (A)
          </label>
          <Input
            name="topicTitle"
            placeholder="Tema a debatir en el comité"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Fecha de corte histórico (opcional)
          </label>
          <Input name="historicalCutoff" type="date" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Fecha de inicio (opcional)
          </label>
          <Input name="startsAt" type="date" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium uppercase tracking-[0.06em]">
            Descripción
          </label>
          <Textarea name="description" rows={2} placeholder="Resumen del mandato del comité" />
        </div>
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creando comité..." : "Crear comité"}
      </Button>
    </form>
  );
}
