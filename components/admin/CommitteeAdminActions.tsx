"use client";

import React, { useTransition } from "react";
import { deleteCommitteeAction, toggleCommitteeStatusAction } from "@/app/admin/actions";

export function CommitteeAdminActions({
  committeeId,
  committeeName,
  status,
  configured,
}: {
  committeeId: string;
  committeeName: string;
  status: string;
  configured: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const isHidden = status !== "active";

  const handleToggle = () => {
    if (!configured) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("committeeId", committeeId);
      fd.set("nextStatus", isHidden ? "active" : "draft");
      await toggleCommitteeStatusAction(fd);
    });
  };

  const handleDelete = () => {
    if (!configured) return;
    const confirmed = window.confirm(
      `¿Eliminar definitivamente el comité "${committeeName}"? Se borrarán sus tópicos, delegaciones, historial y documentos PDF.`
    );
    if (!confirmed) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("committeeId", committeeId);
      await deleteCommitteeAction(fd);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={!configured || isPending}
        onClick={handleToggle}
        className="cursor-pointer rounded-[10px] border border-marino/25 px-3 py-2 text-xs font-medium text-marino hover:bg-marino/5 disabled:opacity-45"
      >
        {isHidden ? "Publicar comité" : "Ocultar comité"}
      </button>
      <button
        type="button"
        disabled={!configured || isPending}
        onClick={handleDelete}
        className="cursor-pointer rounded-[10px] border border-ladrillo/40 px-3 py-2 text-xs font-medium text-ladrillo hover:bg-ladrillo/10 disabled:opacity-45"
      >
        Eliminar
      </button>
    </div>
  );
}
