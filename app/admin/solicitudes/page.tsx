import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Button, SupabaseNotice } from "@/components/ui/Primitives";
import {
  approveApplicationAction,
  rejectApplicationAction,
} from "../actions";

interface AppRow {
  id: string;
  account_number: string;
  degree: string;
  semester: number;
  shift: string;
  phone: string;
  prior_experience: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  profiles: { full_name: string; email: string } | null;
}

export default async function AdminSolicitudesPage() {
  const configured = isSupabaseConfigured();
  let rows: AppRow[] = [];

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("club_applications")
        .select(
          "id, account_number, degree, semester, shift, phone, prior_experience, status, created_at, profiles!club_applications_user_id_fkey(full_name, email)"
        )
        .order("created_at", { ascending: false });
      rows = (data ?? []) as unknown as AppRow[];
    }
  }

  const pendingRows = rows.filter((r) => r.status === "pending");
  const resolvedRows = rows.filter((r) => r.status !== "pending");

  return (
    <div className="space-y-8">
      {!configured && (
        <SupabaseNotice context="Conecta Supabase en .env.local para consultar y aprobar solicitudes reales de estudiantes de la FCA UNAM." />
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-extralight text-marino">
            Solicitudes pendientes ({pendingRows.length})
          </h2>
        </div>

        {pendingRows.length === 0 ? (
          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-8 text-sm font-light text-marino/75">
            No hay solicitudes pendientes de revisión en este momento.
          </div>
        ) : (
          <div className="space-y-4">
            {pendingRows.map((app) => (
              <article
                key={app.id}
                className="flex flex-col justify-between gap-5 rounded-[18px] border border-marino/12 bg-crema-elevada p-6 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-medium text-marino">
                      {app.profiles?.full_name ?? "Aspirante"}
                    </h3>
                    <span className="rounded-full bg-marino px-3 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-dorado">
                      {app.degree} · {app.semester}º ({app.shift})
                    </span>
                  </div>
                  <p className="text-sm text-marino/75 tabular-nums">
                    Cuenta UNAM: <strong>{app.account_number}</strong> · {app.profiles?.email} · Tel. {app.phone}
                  </p>
                  {app.prior_experience && (
                    <p className="max-w-2xl text-sm font-light text-marino/80">
                      Experiencia: {app.prior_experience}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2.5">
                  <form action={approveApplicationAction}>
                    <input type="hidden" name="applicationId" value={app.id} />
                    <Button type="submit" variant="primary" size="md">
                      Aprobar ingreso
                    </Button>
                  </form>
                  <form action={rejectApplicationAction}>
                    <input type="hidden" name="applicationId" value={app.id} />
                    <Button type="submit" variant="outline" size="md">
                      Rechazar
                    </Button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {resolvedRows.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-extralight text-marino">
            Historial reciente
          </h2>
          <div className="overflow-x-auto rounded-[16px] border border-marino/12 bg-crema">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-marino/12 bg-crema-elevada text-xs font-semibold uppercase tracking-[0.06em] text-marino/75">
                <tr>
                  <th className="px-4 py-3">Estudiante</th>
                  <th className="px-4 py-3">No. Cuenta</th>
                  <th className="px-4 py-3">Licenciatura</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marino/10">
                {resolvedRows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">
                      {r.profiles?.full_name}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.account_number}</td>
                    <td className="px-4 py-3">{r.degree}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.status === "approved"
                            ? "bg-marino text-dorado"
                            : "border border-ladrillo/40 text-ladrillo"
                        }`}
                      >
                        {r.status === "approved" ? "Aprobada" : "Rechazada"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
