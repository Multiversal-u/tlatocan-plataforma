"use client";

import React, { useState, useTransition } from "react";
import {
  resetPasswordDirectAction,
  setMemberGovernanceAction,
} from "@/app/admin/actions";
import { Button, PasswordInput } from "@/components/ui/Primitives";

export function ExternalAccountActions({
  userId,
  fullName,
  isActive,
  isPresident,
  configured,
}: {
  userId: string;
  fullName: string;
  isActive: boolean;
  isPresident: boolean;
  configured: boolean;
}) {
  const [openReset, setOpenReset] = useState(false);
  const [tempPassword, setTempPassword] = useState("");
  const [activeState, setActiveState] = useState(isActive);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempPassword.trim().length < 8) {
      setFeedback("Mínimo 8 caracteres.");
      return;
    }
    if (!configured) {
      setOpenReset(false);
      setTempPassword("");
      setFeedback("Clave simulada.");
      return;
    }
    startTransition(async () => {
      const res = await resetPasswordDirectAction({
        userId,
        tempPassword: tempPassword.trim(),
      });
      if (res.error) {
        setFeedback(res.error);
      } else {
        setOpenReset(false);
        setTempPassword("");
        setFeedback("Clave temporal actualizada.");
      }
    });
  };

  const handleToggleActive = () => {
    if (!configured || !isPresident) return;
    const next = !activeState;
    if (
      !next &&
      !window.confirm(`¿Desactivar el acceso de la cuenta externa de ${fullName}?`)
    ) {
      return;
    }
    startTransition(async () => {
      const res = await setMemberGovernanceAction({
        userId,
        accountLevel: "external",
        isPresident: false,
        boardTitle: "",
        isActive: next,
      });
      if (res.error) {
        setFeedback(res.error);
      } else {
        setActiveState(next);
        setFeedback(next ? "Cuenta reactivada." : "Cuenta desactivada.");
      }
    });
  };

  return (
    <div className="space-y-1.5 text-right">
      <div className="flex flex-wrap justify-end gap-1.5">
        <button
          type="button"
          disabled={!configured || isPending}
          onClick={() => {
            setOpenReset((v) => !v);
            setFeedback(null);
          }}
          className="cursor-pointer rounded-[8px] border border-marino/25 px-2.5 py-1 text-[11px] font-medium text-marino hover:bg-marino/5 disabled:opacity-40"
        >
          Clave temp.
        </button>
        {isPresident ? (
          <button
            type="button"
            disabled={!configured || isPending}
            onClick={handleToggleActive}
            className={`cursor-pointer rounded-[8px] border px-2.5 py-1 text-[11px] font-medium disabled:opacity-40 ${
              activeState
                ? "border-ladrillo/40 text-ladrillo hover:bg-ladrillo/10"
                : "border-marino/30 bg-marino text-dorado"
            }`}
          >
            {activeState ? "Desactivar" : "Reactivar"}
          </button>
        ) : null}
      </div>

      {openReset ? (
        <form onSubmit={handleReset} className="mt-2 flex items-center justify-end gap-1.5">
          <div className="w-44">
            <PasswordInput
              compact
              minLength={8}
              required
              autoComplete="new-password"
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              placeholder="Nueva clave (8+)"
            />
          </div>
          <Button type="submit" size="sm" disabled={isPending}>
            Guardar
          </Button>
        </form>
      ) : null}

      {feedback ? <p className="text-[11px] text-marino/75">{feedback}</p> : null}
    </div>
  );
}
