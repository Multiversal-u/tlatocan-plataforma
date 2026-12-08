import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SupabaseNotice } from "@/components/ui/Primitives";
import { CreateCommitteeForm } from "@/components/admin/CreateCommitteeForm";
import { CommitteeAdminActions } from "@/components/admin/CommitteeAdminActions";

interface CommitteeItem {
  id: string;
  slug: string;
  name: string;
  acronym: string;
  engine: "un" | "plenary";
  status: string;
  config: { veto_enabled?: boolean; established_total?: number } | null;
}

const DEMO_COMMITTEES: CommitteeItem[] = [
  {
    id: "demo-csonu",
    slug: "consejo-de-seguridad",
    name: "Consejo de Seguridad de las Naciones Unidas",
    acronym: "CSONU",
    engine: "un",
    status: "active",
    config: { veto_enabled: true, established_total: 10 },
  },
  {
    id: "demo-diputados",
    slug: "camara-de-diputados",
    name: "Cámara de Diputados del H. Congreso de la Unión",
    acronym: "DIPUTADOS",
    engine: "plenary",
    status: "active",
    config: { veto_enabled: false, established_total: 10 },
  },
];

export default async function AdminComitesPage() {
  const configured = isSupabaseConfigured();
  let committees: CommitteeItem[] = [];

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("committees")
        .select("id, slug, name, acronym, engine, status, config")
        .order("created_at", { ascending: false });
      committees = (data ?? []) as CommitteeItem[];
    }
  } else {
    committees = DEMO_COMMITTEES;
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {!configured && (
        <div className="lg:col-span-12">
          <SupabaseNotice context="Vista previa con dos comités de muestra (ONU con veto + Plenario Cámara de Diputados). Al conectar Supabase podrás crear tantos comités simultáneos como necesite el club." />
        </div>
      )}

      <div className="lg:col-span-5">
        <CreateCommitteeForm />
      </div>

      <section className="space-y-4 lg:col-span-7">
        <h2 className="text-2xl font-extralight text-marino">
          Comités registrados ({committees.length})
        </h2>

        {committees.map((c) => (
          <article
            key={c.id}
            className="flex flex-col justify-between gap-4 rounded-[18px] border border-marino/12 bg-crema-elevada p-6 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-marino px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-dorado">
                  {c.acronym}
                </span>
                <span className="rounded-md border border-marino/20 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-marino">
                  {c.engine === "un" ? "Protocolo ONU" : "Protocolo Plenario"}
                </span>
                {c.config?.veto_enabled && (
                  <span className="rounded-md bg-dorado px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-marino">
                    Veto activo
                  </span>
                )}
                {c.status !== "active" && (
                  <span className="rounded-md border border-ladrillo/40 bg-ladrillo/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ladrillo">
                    Oculto ({c.status})
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-medium text-marino">{c.name}</h3>
              <p className="text-xs text-marino/70">
                Ruta: /mun/{c.slug} · Total establecido: {c.config?.established_total ?? 15}
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/comites/${c.id}`}
                  className="rounded-[10px] border border-marino/25 px-3.5 py-2 text-xs font-medium text-marino hover:bg-marino/5"
                >
                  Padrón y tópicos
                </Link>
                <Link
                  href={`/mun/${c.slug}/documentos`}
                  className="rounded-[10px] border border-marino/25 px-3.5 py-2 text-xs font-medium text-marino hover:bg-marino/5"
                >
                  Documentos
                </Link>
                <Link
                  href={`/mun/${c.slug}/mesa`}
                  className="rounded-[10px] bg-dorado px-3.5 py-2 text-xs font-medium text-marino hover:bg-[#d1ae68]"
                >
                  Consola Mesa
                </Link>
                <Link
                  href={`/mun/${c.slug}/proyeccion`}
                  className="rounded-[10px] bg-marino px-3.5 py-2 text-xs font-medium text-crema hover:bg-marino-elevado"
                >
                  Proyección
                </Link>
              </div>
              <CommitteeAdminActions
                committeeId={c.id}
                committeeName={c.name}
                status={c.status}
                configured={configured}
              />
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
