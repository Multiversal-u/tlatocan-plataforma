import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SupabaseNotice } from "@/components/ui/Primitives";
import { CreateExternalForm } from "@/components/admin/CreateExternalForm";

export default async function AdminExternosPage() {
  const configured = isSupabaseConfigured();
  let committees: { id: string; name: string; acronym: string }[] = [];
  let externals: {
    id: string;
    full_name: string;
    email: string;
    institution: string;
    must_change_password: boolean;
  }[] = [];

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const [cRes, eRes] = await Promise.all([
        supabase.from("committees").select("id, name, acronym").order("name"),
        supabase
          .from("profiles")
          .select("id, full_name, email, institution, must_change_password")
          .eq("account_level", "external")
          .order("created_at", { ascending: false }),
      ]);
      committees = cRes.data ?? [];
      externals = eRes.data ?? [];
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {!configured && (
        <div className="lg:col-span-12">
          <SupabaseNotice context="Conecta Supabase con SUPABASE_SERVICE_ROLE_KEY en .env.local para dar de alta usuarios Externos MUN directamente desde este panel." />
        </div>
      )}

      <div className="lg:col-span-5">
        <CreateExternalForm committees={committees} />
      </div>

      <section className="lg:col-span-7">
        <h2 className="mb-4 text-2xl font-extralight text-marino">
          Participantes Externos MUN ({externals.length})
        </h2>

        {externals.length === 0 ? (
          <div className="rounded-[18px] border border-marino/12 bg-crema-elevada p-8 text-sm font-light text-marino/75">
            Aún no hay cuentas de participantes externos dadas de alta.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[16px] border border-marino/12 bg-crema">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-marino/12 bg-crema-elevada text-xs font-semibold uppercase tracking-[0.06em] text-marino/75">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Institución</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marino/10">
                {externals.map((ext) => (
                  <tr key={ext.id}>
                    <td className="px-4 py-3 font-medium">{ext.full_name}</td>
                    <td className="px-4 py-3">{ext.institution}</td>
                    <td className="px-4 py-3 text-marino/75">{ext.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-marino px-2.5 py-0.5 text-[11px] font-medium text-dorado">
                        {ext.must_change_password ? "Clave temporal" : "Activo"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
