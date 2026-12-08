-- 0004_mun_runtime.sql
-- Estado operativo aislado por comité: sesiones, pase de lista, cronómetros, oradores,
-- caucus, mociones, puntos, sanciones, notas diplomáticas, comité de escritura,
-- flujo documental, votaciones en 3 rondas y bitácora de auditoría.

create type public.mun_session_status as enum ('open', 'suspended', 'closed');
create type public.roll_call_status as enum ('present_voting', 'present', 'absent');
create type public.timer_state as enum ('idle', 'running', 'paused', 'finished');
create type public.speaker_list_kind as enum ('official_positions', 'speakers');
create type public.speaker_entry_status as enum ('queued', 'speaking', 'done', 'removed');
create type public.yield_kind as enum ('none', 'questions', 'comments', 'chair', 'extraordinary');
create type public.caucus_kind as enum (
  'moderated',
  'unmoderated',
  'formal_debate',
  'simple_debate',
  'round_robin',
  'extraordinary'
);
create type public.sanction_kind as enum ('warning_call', 'admonition', 'direct_admonition');
create type public.resolution_stage as enum (
  'possible_working_paper',
  'working_paper',
  'possible_draft',
  'draft',
  'resolution'
);
create type public.vote_mode as enum ('economic', 'nominal');
create type public.majority_kind as enum ('simple', 'qualified', 'absolute');
create type public.ballot_choice as enum ('for', 'against', 'abstain', 'pass');

create table public.mun_sessions (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  number integer not null check (number >= 1),
  topic_id uuid references public.committee_topics (id) on delete set null,
  status public.mun_session_status not null default 'open',
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (committee_id, number)
);

create table public.timers (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  kind text not null,
  label text not null default '',
  duration_seconds integer not null check (duration_seconds > 0),
  started_at timestamptz,
  elapsed_before_pause integer not null default 0 check (elapsed_before_pause >= 0),
  state public.timer_state not null default 'idle',
  updated_at timestamptz not null default now()
);

-- Fila única por comité a la que se suscribe Realtime (Consola <-> Proyección)
create table public.committee_state (
  committee_id uuid primary key references public.committees (id) on delete cascade,
  active_session_id uuid references public.mun_sessions (id) on delete set null,
  phase text not null default 'roll_call',
  active_timer_id uuid references public.timers (id) on delete set null,
  active_speaker_delegation_id uuid references public.delegations (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table public.attendance_calls (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.attendance_marks (
  attendance_call_id uuid not null references public.attendance_calls (id) on delete cascade,
  committee_id uuid not null references public.committees (id) on delete cascade,
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  status public.roll_call_status not null default 'absent',
  marked_at timestamptz not null default now(),
  primary key (attendance_call_id, delegation_id)
);

create table public.speaker_entries (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  list_kind public.speaker_list_kind not null default 'speakers',
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  position integer not null,
  status public.speaker_entry_status not null default 'queued',
  yield public.yield_kind not null default 'none',
  duration_seconds integer not null default 120,
  created_at timestamptz not null default now()
);

-- Evita duplicar una delegación activa en la lista de oradores
create unique index idx_unique_active_speaker_per_list
  on public.speaker_entries (committee_id, session_id, list_kind, delegation_id)
  where status in ('queued', 'speaking');

create table public.caucuses (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  kind public.caucus_kind not null,
  topic text not null default '',
  duration_minutes integer not null check (duration_minutes between 1 and 45),
  speaker_seconds integer,
  proposed_by uuid references public.delegations (id) on delete set null,
  seconded_by uuid references public.delegations (id) on delete set null,
  extension_of uuid references public.caucuses (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

-- Una sola extensión por caucus
create unique index idx_single_extension_per_caucus
  on public.caucuses (extension_of)
  where extension_of is not null;

create table public.motions (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  kind text not null,
  proposed_by uuid references public.delegations (id) on delete set null,
  seconded_by uuid references public.delegations (id) on delete set null,
  params jsonb not null default '{}'::jsonb,
  required_majority public.majority_kind not null default 'simple',
  status text not null default 'pending' check (status in ('pending', 'voting', 'approved', 'rejected', 'withdrawn')),
  result text,
  created_at timestamptz not null default now()
);

create table public.floor_events (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  kind text not null check (
    kind in (
      'personal_privilege',
      'parliamentary_inquiry',
      'order',
      'evidence',
      'reply_right',
      'amendment_right'
    )
  ),
  delegation_id uuid references public.delegations (id) on delete set null,
  note text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.sanctions (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid references public.mun_sessions (id) on delete set null,
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  kind public.sanction_kind not null,
  issued_by uuid references public.profiles (id) on delete set null,
  note text not null default '',
  auto_generated boolean not null default false,
  created_at timestamptz not null default now()
);

-- Trigger de sanciones por comité:
-- - En Plenario: cada 3 warning_call generan automáticamente 1 amonestación.
-- - 1ª amonestación -> award_ineligible = true (sin premio)
-- - 2ª amonestación -> out_of_session (ONU) o observer_temp (Plenario)
-- - 3ª amonestación -> expelled
create or replace function public.handle_sanction_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_engine public.protocol_engine;
  v_warnings integer;
  v_admonitions integer;
begin
  select engine into v_engine
  from public.committees
  where id = new.committee_id;

  if new.kind = 'warning_call' and v_engine = 'plenary' then
    select count(*) into v_warnings
    from public.sanctions
    where committee_id = new.committee_id
      and delegation_id = new.delegation_id
      and kind = 'warning_call';

    if v_warnings > 0 and (v_warnings % 3) = 0 then
      insert into public.sanctions (
        committee_id, session_id, delegation_id, kind, issued_by, note, auto_generated
      ) values (
        new.committee_id, new.session_id, new.delegation_id, 'admonition',
        new.issued_by, 'Amonestación automática por acumulación de 3 llamadas de atención', true
      );
    end if;
  end if;

  select count(*) into v_admonitions
  from public.sanctions
  where committee_id = new.committee_id
    and delegation_id = new.delegation_id
    and kind in ('admonition', 'direct_admonition');

  if v_admonitions >= 3 then
    update public.delegations
    set standing = 'expelled', award_ineligible = true
    where id = new.delegation_id;
  elsif v_admonitions = 2 then
    update public.delegations
    set standing = case when v_engine = 'plenary' then 'observer_temp' else 'out_of_session' end,
        award_ineligible = true
    where id = new.delegation_id;
  elsif v_admonitions = 1 then
    update public.delegations
    set award_ineligible = true
    where id = new.delegation_id;
  end if;

  return new;
end;
$$;

create trigger trg_handle_sanction_insert
  after insert on public.sanctions
  for each row execute function public.handle_sanction_insert();

create table public.diplomatic_notes (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid references public.mun_sessions (id) on delete set null,
  from_delegation_id uuid not null references public.delegations (id) on delete cascade,
  to_delegation_id uuid references public.delegations (id) on delete set null,
  body text not null check (char_length(trim(body)) >= 1),
  status text not null default 'sent' check (status in ('sent', 'approved', 'delivered', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.writing_committees (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  officer_member_id uuid references public.committee_members (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table public.writing_committee_members (
  writing_committee_id uuid not null references public.writing_committees (id) on delete cascade,
  committee_id uuid not null references public.committees (id) on delete cascade,
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  primary key (writing_committee_id, delegation_id)
);

create table public.resolution_documents (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  stage public.resolution_stage not null default 'possible_working_paper',
  title text not null check (char_length(trim(title)) >= 2),
  file_id uuid references public.mun_documents (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_supports (
  document_id uuid not null references public.resolution_documents (id) on delete cascade,
  committee_id uuid not null references public.committees (id) on delete cascade,
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  role text not null check (role in ('endorser', 'sponsor', 'signatory')),
  primary key (document_id, delegation_id, role)
);

create table public.amendments (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  document_id uuid not null references public.resolution_documents (id) on delete cascade,
  proposed_by uuid references public.delegations (id) on delete set null,
  text text not null check (char_length(trim(text)) >= 3),
  support_pct numeric(5,2) not null default 0,
  resolution text not null default 'pending' check (
    resolution in ('pending', 'debated', 'approved_unanimous', 'approved_qualified', 'rejected')
  ),
  created_at timestamptz not null default now()
);

create table public.vote_events (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  session_id uuid not null references public.mun_sessions (id) on delete cascade,
  subject_type text not null check (subject_type in ('motion', 'amendment', 'resolution', 'other')),
  subject_id uuid,
  title text not null,
  mode public.vote_mode not null default 'nominal',
  majority_rule public.majority_kind not null default 'simple',
  eligible_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'closed', 'cancelled')),
  result text check (result is null or result in ('approved', 'rejected', 'vetoed')),
  created_at timestamptz not null default now()
);

create table public.vote_rounds (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  vote_event_id uuid not null references public.vote_events (id) on delete cascade,
  round_no smallint not null check (round_no between 1 and 3),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  unique (vote_event_id, round_no)
);

create table public.ballots (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  vote_round_id uuid not null references public.vote_rounds (id) on delete cascade,
  round_no smallint not null check (round_no between 1 and 3),
  delegation_id uuid not null references public.delegations (id) on delete cascade,
  choice public.ballot_choice not null,
  explanation_right boolean not null default false,
  created_at timestamptz not null default now(),
  unique (vote_round_id, delegation_id),
  -- Regla ONU: derecho a explicación solo en ronda 1 y solo si A favor o En contra
  check (
    not explanation_right
    or (round_no = 1 and choice in ('for', 'against'))
  ),
  -- Regla ronda 3: sin abstenciones
  check (
    round_no <> 3 or choice in ('for', 'against')
  )
);

create table public.vote_tallies (
  vote_event_id uuid primary key references public.vote_events (id) on delete cascade,
  committee_id uuid not null references public.committees (id) on delete cascade,
  votes_for integer not null default 0 check (votes_for >= 0),
  votes_against integer not null default 0 check (votes_against >= 0),
  votes_abstain integer not null default 0 check (votes_abstain >= 0)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references public.committees (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Índices
create index idx_mun_sessions_committee on public.mun_sessions (committee_id);
create index idx_speaker_entries_session on public.speaker_entries (committee_id, session_id, position);
create index idx_sanctions_delegation on public.sanctions (committee_id, delegation_id);
create index idx_ballots_round on public.ballots (vote_round_id);
create index idx_audit_log_committee on public.audit_log (committee_id, created_at desc);

-- Habilitar RLS en todas las tablas operativas
alter table public.mun_sessions enable row level security;
alter table public.timers enable row level security;
alter table public.committee_state enable row level security;
alter table public.attendance_calls enable row level security;
alter table public.attendance_marks enable row level security;
alter table public.speaker_entries enable row level security;
alter table public.caucuses enable row level security;
alter table public.motions enable row level security;
alter table public.floor_events enable row level security;
alter table public.sanctions enable row level security;
alter table public.diplomatic_notes enable row level security;
alter table public.writing_committees enable row level security;
alter table public.writing_committee_members enable row level security;
alter table public.resolution_documents enable row level security;
alter table public.document_supports enable row level security;
alter table public.amendments enable row level security;
alter table public.vote_events enable row level security;
alter table public.vote_rounds enable row level security;
alter table public.ballots enable row level security;
alter table public.vote_tallies enable row level security;
alter table public.audit_log enable row level security;

-- Macro de políticas estándar: lectura para participantes del comité, escritura para operadores del comité
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'mun_sessions', 'timers', 'committee_state', 'attendance_calls', 'attendance_marks',
    'speaker_entries', 'caucuses', 'motions', 'floor_events',
    'writing_committees', 'writing_committee_members',
    'resolution_documents', 'document_supports', 'amendments',
    'vote_events', 'vote_rounds', 'vote_tallies'
  ] loop
    execute format(
      'create policy "%s_select_participant" on public.%I for select to authenticated using ((select public.is_committee_participant(committee_id)));',
      tbl, tbl
    );
    execute format(
      'create policy "%s_operator_write" on public.%I for all to authenticated using ((select public.is_committee_operator(committee_id))) with check ((select public.is_committee_operator(committee_id)));',
      tbl, tbl
    );
  end loop;
end;
$$;

-- Sanciones: operador ve todas; delegado solo ve las suyas
create policy "sanctions_select_operator_or_own"
  on public.sanctions for select
  to authenticated
  using (
    (select public.is_committee_operator(committee_id))
    or exists (
      select 1
      from public.delegations d
      join public.committee_members cm on cm.id = d.member_id
      where d.id = sanctions.delegation_id and cm.user_id = auth.uid()
    )
  );

create policy "sanctions_operator_write"
  on public.sanctions for all
  to authenticated
  using ((select public.is_committee_operator(committee_id)))
  with check ((select public.is_committee_operator(committee_id)));

-- Ballots: operador ve todos; delegado ve el suyo o todos cuando la ronda está cerrada
create policy "ballots_select_rules"
  on public.ballots for select
  to authenticated
  using (
    (select public.is_committee_operator(committee_id))
    or exists (
      select 1 from public.vote_rounds vr
      where vr.id = ballots.vote_round_id and vr.status = 'closed'
    )
    or exists (
      select 1
      from public.delegations d
      join public.committee_members cm on cm.id = d.member_id
      where d.id = ballots.delegation_id and cm.user_id = auth.uid()
    )
  );

create policy "ballots_operator_write"
  on public.ballots for all
  to authenticated
  using ((select public.is_committee_operator(committee_id)))
  with check ((select public.is_committee_operator(committee_id)));

-- Notas diplomáticas (Plenario): emisor, destinatario u operador
create policy "diplomatic_notes_select"
  on public.diplomatic_notes for select
  to authenticated
  using (
    (select public.is_committee_operator(committee_id))
    or exists (
      select 1
      from public.delegations d
      join public.committee_members cm on cm.id = d.member_id
      where d.id in (diplomatic_notes.from_delegation_id, diplomatic_notes.to_delegation_id)
        and cm.user_id = auth.uid()
    )
  );

create policy "diplomatic_notes_delegate_insert"
  on public.diplomatic_notes for insert
  to authenticated
  with check (
    (select public.is_committee_operator(committee_id))
    or (
      status = 'sent'
      and exists (
        select 1
        from public.delegations d
        join public.committee_members cm on cm.id = d.member_id
        where d.id = diplomatic_notes.from_delegation_id
          and d.committee_id = diplomatic_notes.committee_id
          and cm.user_id = auth.uid()
      )
    )
  );

create policy "diplomatic_notes_operator_update"
  on public.diplomatic_notes for update
  to authenticated
  using ((select public.is_committee_operator(committee_id)))
  with check ((select public.is_committee_operator(committee_id)));

-- Audit log: solo operadores leen; nadie edita ni borra
create policy "audit_log_select_operator"
  on public.audit_log for select
  to authenticated
  using ((select public.is_committee_operator(committee_id)));

create policy "audit_log_insert_operator"
  on public.audit_log for insert
  to authenticated
  with check ((select public.is_committee_operator(committee_id)));

-- Realtime para sincronizar Consola de Mesa <-> Vista de Proyección
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.committee_state;
    alter publication supabase_realtime add table public.timers;
    alter publication supabase_realtime add table public.speaker_entries;
    alter publication supabase_realtime add table public.vote_events;
  end if;
end;
$$;
