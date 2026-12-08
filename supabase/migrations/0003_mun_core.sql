-- 0003_mun_core.sql
-- Módulo 3: Estructura multi-comité (ONU y Plenario), membresías, delegaciones y documentos PDF

create type public.protocol_engine as enum ('un', 'plenary');
create type public.committee_status as enum ('draft', 'active', 'archived');
create type public.committee_member_kind as enum ('delegate', 'staff');
create type public.staff_role as enum (
  'president',
  'vice_president',
  'moderator',
  'conference_officer'
);
create type public.delegation_type as enum ('member', 'observer', 'veto');
create type public.delegation_standing as enum (
  'active',
  'observer_temp',
  'out_of_session',
  'expelled'
);
create type public.mun_doc_scope as enum ('general', 'committee');
create type public.mun_doc_category as enum (
  'handbook',
  'committee_guide',
  'protocol',
  'position_paper',
  'draft_resolution',
  'other'
);
create type public.mun_doc_visibility as enum (
  'participants',
  'staff_only',
  'owner_and_staff'
);

create table public.committees (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(trim(name)) >= 2),
  acronym text not null check (char_length(trim(acronym)) between 2 and 16),
  description text not null default '',
  engine public.protocol_engine not null,
  status public.committee_status not null default 'draft',
  starts_at date,
  config jsonb not null default jsonb_build_object(
    'veto_enabled', false,
    'established_total', 0,
    'default_speaker_seconds', 120
  ),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.committee_topics (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  description text not null default '',
  historical_cutoff date,
  position integer not null default 0,
  is_current boolean not null default false
);

create table public.committee_members (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.committee_member_kind not null,
  staff_role public.staff_role,
  created_at timestamptz not null default now(),
  unique (committee_id, user_id),
  check (
    (kind = 'staff' and staff_role is not null)
    or (kind = 'delegate' and staff_role is null)
  )
);

-- Una sola persona por delegación (member_id único; puede quedar vacante)
create table public.delegations (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  delegation_type public.delegation_type not null default 'member',
  member_id uuid unique references public.committee_members (id) on delete set null,
  standing public.delegation_standing not null default 'active',
  award_ineligible boolean not null default false,
  sort_key text not null,
  unique (committee_id, name)
);

-- Validación: solo comités ONU con veto_enabled = true permiten delegaciones con veto
create or replace function public.validate_delegation_veto()
returns trigger
language plpgsql
as $$
declare
  v_engine public.protocol_engine;
  v_veto boolean;
begin
  if new.delegation_type = 'veto' then
    select engine, coalesce((config->>'veto_enabled')::boolean, false)
    into v_engine, v_veto
    from public.committees
    where id = new.committee_id;

    if v_engine <> 'un' or not v_veto then
      raise exception 'El derecho a veto solo está permitido en comités ONU con veto habilitado (ej. Consejo de Seguridad)';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_validate_delegation_veto
  before insert or update on public.delegations
  for each row execute function public.validate_delegation_veto();

create table public.mun_documents (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid references public.committees (id) on delete cascade,
  scope public.mun_doc_scope not null,
  category public.mun_doc_category not null,
  title text not null check (char_length(trim(title)) >= 2),
  storage_path text not null unique,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  visibility public.mun_doc_visibility not null default 'participants',
  owner_delegation_id uuid references public.delegations (id) on delete set null,
  uploaded_by uuid references public.profiles (id) on delete set null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  check (
    (scope = 'general' and committee_id is null)
    or (scope = 'committee' and committee_id is not null)
  )
);

create index idx_committee_topics_committee on public.committee_topics (committee_id);
create index idx_committee_members_user on public.committee_members (user_id);
create index idx_committee_members_committee on public.committee_members (committee_id);
create index idx_delegations_committee_sort on public.delegations (committee_id, sort_key);
create index idx_mun_documents_committee on public.mun_documents (committee_id);

-- Funciones auxiliares de aislamiento multi-comité
create or replace function public.is_committee_participant(p_committee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select public.current_level()) in ('member', 'external', 'club_admin')
    and (
      (select public.is_club_admin())
      or exists (
        select 1 from public.committee_members cm
        where cm.committee_id = p_committee_id
          and cm.user_id = auth.uid()
      )
    );
$$;

create or replace function public.is_committee_staff(p_committee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select public.current_level()) in ('member', 'external', 'club_admin')
    and exists (
      select 1 from public.committee_members cm
      where cm.committee_id = p_committee_id
        and cm.user_id = auth.uid()
        and cm.kind = 'staff'
    );
$$;

create or replace function public.is_committee_operator(p_committee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_club_admin()) or (select public.is_committee_staff(p_committee_id));
$$;

create or replace function public.is_any_mun_participant()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select public.current_level()) in ('member', 'external', 'club_admin')
    and (
      (select public.is_club_admin())
      or exists (
        select 1 from public.committee_members cm
        where cm.user_id = auth.uid()
      )
    );
$$;

-- RLS activado
alter table public.committees enable row level security;
alter table public.committee_topics enable row level security;
alter table public.committee_members enable row level security;
alter table public.delegations enable row level security;
alter table public.mun_documents enable row level security;

create policy "committees_select_participant"
  on public.committees for select
  to authenticated
  using ((select public.is_committee_participant(id)));

create policy "committees_admin_write"
  on public.committees for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

create policy "topics_select_participant"
  on public.committee_topics for select
  to authenticated
  using ((select public.is_committee_participant(committee_id)));

create policy "topics_operator_write"
  on public.committee_topics for all
  to authenticated
  using ((select public.is_committee_operator(committee_id)))
  with check ((select public.is_committee_operator(committee_id)));

create policy "committee_members_select_participant"
  on public.committee_members for select
  to authenticated
  using ((select public.is_committee_participant(committee_id)));

create policy "committee_members_admin_write"
  on public.committee_members for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

create policy "delegations_select_participant"
  on public.delegations for select
  to authenticated
  using ((select public.is_committee_participant(committee_id)));

create policy "delegations_operator_write"
  on public.delegations for all
  to authenticated
  using ((select public.is_committee_operator(committee_id)))
  with check ((select public.is_committee_operator(committee_id)));

create policy "mun_documents_select"
  on public.mun_documents for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (
      scope = 'general'
      and visibility = 'participants'
      and (select public.is_any_mun_participant())
    )
    or (
      scope = 'committee'
      and (
        (select public.is_committee_operator(committee_id))
        or (
          visibility = 'participants'
          and (select public.is_committee_participant(committee_id))
        )
        or (
          visibility = 'owner_and_staff'
          and owner_delegation_id is not null
          and exists (
            select 1
            from public.delegations d
            join public.committee_members cm on cm.id = d.member_id
            where d.id = owner_delegation_id and cm.user_id = auth.uid()
          )
        )
      )
    )
  );

create policy "mun_documents_insert"
  on public.mun_documents for insert
  to authenticated
  with check (
    (scope = 'general' and (select public.is_club_admin()))
    or (scope = 'committee' and (select public.is_committee_operator(committee_id)))
    or (
      scope = 'committee'
      and category in ('position_paper', 'draft_resolution')
      and visibility = 'owner_and_staff'
      and owner_delegation_id is not null
      and exists (
        select 1
        from public.delegations d
        join public.committee_members cm on cm.id = d.member_id
        where d.id = owner_delegation_id
          and d.committee_id = mun_documents.committee_id
          and cm.user_id = auth.uid()
      )
    )
  );

create policy "mun_documents_delete_operator"
  on public.mun_documents for delete
  to authenticated
  using (
    (scope = 'general' and (select public.is_club_admin()))
    or (scope = 'committee' and (select public.is_committee_operator(committee_id)))
  );
