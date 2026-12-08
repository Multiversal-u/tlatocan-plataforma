-- 0006_audit_and_mesa_vault.sql
-- 1. Ampliación de categorías PDF en MUN (hoja de trabajo y resolución oficial)
-- 2. Límite máximo de 3 tópicos por comité (editables por Mesa o Mesa Directiva)
-- 3. Función segura para listar nombres de Mesa Directiva del comité sin abrir profiles
-- 4. Ajuste de boletas para permitir derecho a explicación en 1ª y 2ª ronda (Plenario APEMUN Art. 1.10)
-- 5. Archivo Institucional de la Mesa Directiva del Club (oficios, actas, estatutos, convenios) + bucket privado club-vault

-- 1. Categorías adicionales para documentos PDF del módulo MUN
alter type public.mun_doc_category add value if not exists 'working_paper';
alter type public.mun_doc_category add value if not exists 'resolution';

-- 2. Límite máximo de 3 tópicos por comité (ONU y Plenario)
create or replace function public.enforce_max_three_topics()
returns trigger
language plpgsql
as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.committee_topics
  where committee_id = new.committee_id
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if v_count >= 3 then
    raise exception 'Cada comité puede tener un máximo de 3 tópicos.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_max_three_topics on public.committee_topics;
create trigger trg_enforce_max_three_topics
  before insert or update on public.committee_topics
  for each row execute function public.enforce_max_three_topics();

-- 3. RPC seguro para que participantes del comité vean nombres de la Mesa Directiva del comité
create or replace function public.get_committee_staff(p_committee_id uuid)
returns table (
  id uuid,
  full_name text,
  staff_role public.staff_role
)
language sql
stable
security definer
set search_path = ''
as $$
  select cm.id, p.full_name, cm.staff_role
  from public.committee_members cm
  join public.profiles p on p.id = cm.user_id
  where cm.committee_id = p_committee_id
    and cm.kind = 'staff'
    and cm.staff_role is not null
    and (select public.is_committee_participant(p_committee_id))
  order by
    case cm.staff_role
      when 'president' then 1
      when 'vice_president' then 2
      when 'conference_officer' then 3
      when 'moderator' then 4
    end,
    p.full_name;
$$;

grant execute on function public.get_committee_staff(uuid) to authenticated;

-- 4. Permitir derecho a explicación en ronda 1 y 2 en ballots (Plenario APEMUN Art. 1.10; ONU valida ronda 1 en motor)
do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.ballots'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%explanation_right%'
  loop
    execute format('alter table public.ballots drop constraint %I', c_name);
  end loop;
end $$;

alter table public.ballots
  add constraint ballots_explanation_right_check
  check (
    not explanation_right
    or (round_no in (1, 2) and choice in ('for', 'against'))
  );

-- 5. Archivo Institucional de la Mesa Directiva del Club (solo club_admin)
do $$
begin
  if not exists (select 1 from pg_type where typname = 'vault_doc_category') then
    create type public.vault_doc_category as enum (
      'oficio',
      'acta',
      'estatuto',
      'convenio',
      'finanzas',
      'constancia',
      'otro'
    );
  end if;
end $$;

create table if not exists public.club_vault_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  category public.vault_doc_category not null default 'oficio',
  folio text not null default '',
  issued_date date,
  notes text not null default '',
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null default 'application/pdf',
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_club_vault_category on public.club_vault_documents (category, created_at desc);

alter table public.club_vault_documents enable row level security;

drop policy if exists "club_vault_admin_all" on public.club_vault_documents;
create policy "club_vault_admin_all"
  on public.club_vault_documents for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- Bucket privado exclusivo de la Mesa Directiva del Club (25 MB: PDF, Office, imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'club-vault',
  'club-vault',
  false,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png',
    'image/jpeg'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = 26214400,
      allowed_mime_types = array[
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/png',
        'image/jpeg'
      ];

drop policy if exists "club_vault_storage_admin_select" on storage.objects;
create policy "club_vault_storage_admin_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'club-vault' and (select public.is_club_admin()));

drop policy if exists "club_vault_storage_admin_insert" on storage.objects;
create policy "club_vault_storage_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'club-vault' and (select public.is_club_admin()));

drop policy if exists "club_vault_storage_admin_delete" on storage.objects;
create policy "club_vault_storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'club-vault' and (select public.is_club_admin()));
