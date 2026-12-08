-- 0002_dia_a_dia.sql
-- Módulo 1: Día a día (solo miembros internos aprobados y Mesa Directiva del Club)
-- Política de archivos: solo enlaces externos HTTPS (Drive, Docs, Notion, Canva, etc.)

create type public.external_link_kind as enum (
  'drive',
  'docs',
  'notion',
  'canva',
  'other'
);

create type public.club_attendance_status as enum (
  'present',
  'late',
  'absent',
  'excused'
);

create table public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  session_date date not null,
  position integer not null default 0,
  description text not null default '',
  published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.learning_sessions (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  url text not null check (url ~ '^https://'),
  kind public.external_link_kind not null default 'other',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.rubrics (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  description text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.rubric_criteria (
  id uuid primary key default gen_random_uuid(),
  rubric_id uuid not null references public.rubrics (id) on delete cascade,
  title text not null,
  description text not null default '',
  max_points numeric(6,2) not null check (max_points > 0),
  position integer not null default 0
);

create table public.rubric_levels (
  id uuid primary key default gen_random_uuid(),
  criterion_id uuid not null references public.rubric_criteria (id) on delete cascade,
  label text not null,
  description text not null default '',
  points numeric(6,2) not null check (points >= 0),
  position integer not null default 0
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.learning_sessions (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  instructions text not null default '',
  due_at timestamptz,
  external_url text check (external_url is null or external_url ~ '^https://'),
  rubric_id uuid references public.rubrics (id) on delete set null,
  max_points numeric(6,2) not null default 100 check (max_points > 0),
  published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  link_kind public.external_link_kind not null default 'other',
  comment text not null default '',
  submitted_at timestamptz not null default now(),
  feedback text,
  score numeric(6,2),
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  feedback_released boolean not null default false,
  unique (activity_id, student_id)
);

create table public.submission_rubric_scores (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  criterion_id uuid not null references public.rubric_criteria (id) on delete cascade,
  level_id uuid references public.rubric_levels (id) on delete set null,
  points numeric(6,2) not null check (points >= 0),
  comment text not null default '',
  unique (submission_id, criterion_id)
);

create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  title text not null,
  learning_session_id uuid references public.learning_sessions (id) on delete set null,
  opened_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.attendance_records (
  attendance_session_id uuid not null references public.attendance_sessions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  status public.club_attendance_status not null default 'absent',
  note text not null default '',
  recorded_at timestamptz not null default now(),
  primary key (attendance_session_id, member_id)
);

create view public.attendance_stats
with (security_invoker = true) as
select
  p.id as member_id,
  p.full_name,
  count(ar.attendance_session_id) as total_sessions,
  count(*) filter (where ar.status = 'present') as present_count,
  count(*) filter (where ar.status = 'late') as late_count,
  count(*) filter (where ar.status = 'absent') as absent_count,
  count(*) filter (where ar.status = 'excused') as excused_count,
  case
    when count(ar.attendance_session_id) = 0 then 0
    else round(
      (count(*) filter (where ar.status in ('present', 'late'))::numeric * 100.0)
      / count(ar.attendance_session_id),
      1
    )
  end as attendance_pct
from public.profiles p
left join public.attendance_records ar on ar.member_id = p.id
where p.account_level in ('member', 'club_admin') and p.is_active = true
group by p.id, p.full_name;

create index idx_materials_session on public.materials (session_id);
create index idx_activities_session on public.activities (session_id);
create index idx_submissions_activity on public.submissions (activity_id);
create index idx_submissions_student on public.submissions (student_id);
create index idx_attendance_records_member on public.attendance_records (member_id);

-- RLS activado en todas las tablas de Día a día
alter table public.learning_sessions enable row level security;
alter table public.materials enable row level security;
alter table public.rubrics enable row level security;
alter table public.rubric_criteria enable row level security;
alter table public.rubric_levels enable row level security;
alter table public.activities enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_rubric_scores enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;

-- learning_sessions
create policy "sessions_select_internal"
  on public.learning_sessions for select
  to authenticated
  using (
    (select public.is_club_admin())
    or ((select public.is_internal()) and published = true)
  );

create policy "sessions_admin_write"
  on public.learning_sessions for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- materials
create policy "materials_select_internal"
  on public.materials for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (
      (select public.is_internal())
      and exists (
        select 1 from public.learning_sessions ls
        where ls.id = session_id and ls.published = true
      )
    )
  );

create policy "materials_admin_write"
  on public.materials for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- rubrics / criteria / levels
create policy "rubrics_select_internal"
  on public.rubrics for select
  to authenticated
  using ((select public.is_internal()));

create policy "rubrics_admin_write"
  on public.rubrics for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

create policy "rubric_criteria_select_internal"
  on public.rubric_criteria for select
  to authenticated
  using ((select public.is_internal()));

create policy "rubric_criteria_admin_write"
  on public.rubric_criteria for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

create policy "rubric_levels_select_internal"
  on public.rubric_levels for select
  to authenticated
  using ((select public.is_internal()));

create policy "rubric_levels_admin_write"
  on public.rubric_levels for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- activities
create policy "activities_select_internal"
  on public.activities for select
  to authenticated
  using (
    (select public.is_club_admin())
    or ((select public.is_internal()) and published = true)
  );

create policy "activities_admin_write"
  on public.activities for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- submissions
create policy "submissions_select_own_or_admin"
  on public.submissions for select
  to authenticated
  using (
    (select public.is_club_admin())
    or ((select public.is_internal()) and student_id = auth.uid())
  );

create policy "submissions_student_insert"
  on public.submissions for insert
  to authenticated
  with check (
    (select public.is_internal())
    and student_id = auth.uid()
    and feedback is null
    and score is null
    and graded_by is null
    and feedback_released = false
  );

create policy "submissions_student_update_ungraded"
  on public.submissions for update
  to authenticated
  using (
    (select public.is_internal())
    and student_id = auth.uid()
    and graded_by is null
  )
  with check (
    (select public.is_internal())
    and student_id = auth.uid()
    and feedback is null
    and score is null
    and graded_by is null
    and feedback_released = false
  );

create policy "submissions_admin_all"
  on public.submissions for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- submission_rubric_scores
create policy "rubric_scores_select_released_or_admin"
  on public.submission_rubric_scores for select
  to authenticated
  using (
    (select public.is_club_admin())
    or exists (
      select 1 from public.submissions s
      where s.id = submission_id
        and s.student_id = auth.uid()
        and s.feedback_released = true
    )
  );

create policy "rubric_scores_admin_write"
  on public.submission_rubric_scores for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- attendance_sessions & attendance_records
create policy "attendance_sessions_select_internal"
  on public.attendance_sessions for select
  to authenticated
  using ((select public.is_internal()));

create policy "attendance_sessions_admin_write"
  on public.attendance_sessions for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

create policy "attendance_records_select_own_or_admin"
  on public.attendance_records for select
  to authenticated
  using (
    (select public.is_club_admin())
    or ((select public.is_internal()) and member_id = auth.uid())
  );

create policy "attendance_records_admin_write"
  on public.attendance_records for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));
