-- 0001_identity.sql
-- Identidad, niveles de cuenta, solicitudes de ingreso y funciones base de autorización

create extension if not exists "pgcrypto";

create type public.account_level as enum (
  'pending',
  'rejected',
  'external',
  'member',
  'club_admin'
);

create type public.application_status as enum (
  'pending',
  'approved',
  'rejected'
);

create type public.study_shift as enum (
  'matutino',
  'vespertino',
  'mixto'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  email text not null unique,
  phone text,
  institution text not null default 'FCA UNAM',
  account_level public.account_level not null default 'pending',
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.club_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  account_number text not null check (account_number ~ '^[0-9]{9}$'),
  degree text not null check (
    degree in (
      'Administración',
      'Contaduría',
      'Informática',
      'Negocios Internacionales'
    )
  ),
  semester smallint not null check (semester between 1 and 12),
  shift public.study_shift not null,
  phone text not null check (char_length(trim(phone)) >= 8),
  prior_experience text not null default '',
  status public.application_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

create table public.member_details (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  account_number text not null unique check (account_number ~ '^[0-9]{9}$'),
  degree text not null check (
    degree in (
      'Administración',
      'Contaduría',
      'Informática',
      'Negocios Internacionales'
    )
  ),
  semester smallint not null check (semester between 1 and 12),
  shift public.study_shift not null,
  joined_at timestamptz not null default now()
);

create index idx_profiles_account_level on public.profiles (account_level);
create index idx_applications_status on public.club_applications (status);

-- Trigger de actualización de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Trigger de creación segura de perfil al registrarse en auth.users.
-- Ignora SIEMPRE cualquier nivel enviado por el cliente en raw_user_meta_data.
-- Solo raw_app_meta_data (exclusivo de service_role) puede crear externos o admins iniciales.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level public.account_level := 'pending';
  v_must_change boolean := false;
  v_full_name text;
  v_phone text;
  v_institution text;
  v_created_by uuid;
begin
  if coalesce(new.raw_app_meta_data->>'created_by_admin', 'false') = 'true' then
    if (new.raw_app_meta_data->>'initial_level') in ('external', 'member', 'club_admin') then
      v_level := (new.raw_app_meta_data->>'initial_level')::public.account_level;
    else
      v_level := 'external';
    end if;
    v_must_change := coalesce((new.raw_app_meta_data->>'must_change_password')::boolean, true);
    if new.raw_app_meta_data ? 'created_by' then
      v_created_by := nullif(new.raw_app_meta_data->>'created_by', '')::uuid;
    end if;
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, 'usuario@tlatocan'), '@', 1)
  );
  v_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');
  v_institution := coalesce(
    nullif(trim(new.raw_user_meta_data->>'institution'), ''),
    'FCA UNAM'
  );

  insert into public.profiles (
    id, full_name, email, phone, institution,
    account_level, is_active, must_change_password, created_by
  ) values (
    new.id, v_full_name, new.email, v_phone, v_institution,
    v_level, true, v_must_change, v_created_by
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funciones auxiliares de autorización (SECURITY DEFINER + STABLE + search_path = '')
create or replace function public.current_level()
returns public.account_level
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.is_active then p.account_level else null end
  from public.profiles p
  where p.id = auth.uid();
$$;

create or replace function public.is_club_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.current_level()) = 'club_admin', false);
$$;

create or replace function public.is_internal()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.current_level()) in ('member', 'club_admin'), false);
$$;

-- RLS activado en todas las tablas de identidad
alter table public.profiles enable row level security;
alter table public.club_applications enable row level security;
alter table public.member_details enable row level security;

-- Restricción a nivel columna: usuarios autenticados solo pueden modificar full_name y phone en su propio perfil
revoke update on public.profiles from authenticated;
grant update (full_name, phone, must_change_password) on public.profiles to authenticated;

-- Políticas de profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or (select public.is_club_admin()));

create policy "profiles_update_own_safe_fields"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and account_level = (select p.account_level from public.profiles p where p.id = auth.uid())
    and is_active = (select p.is_active from public.profiles p where p.id = auth.uid())
  );

create policy "profiles_admin_all"
  on public.profiles for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- Políticas de club_applications
create policy "applications_select_own_or_admin"
  on public.club_applications for select
  to authenticated
  using (user_id = auth.uid() or (select public.is_club_admin()));

create policy "applications_insert_own_pending"
  on public.club_applications for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

create policy "applications_admin_update"
  on public.club_applications for update
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- Políticas de member_details
create policy "member_details_select_own_or_admin"
  on public.member_details for select
  to authenticated
  using (user_id = auth.uid() or (select public.is_club_admin()));

create policy "member_details_admin_write"
  on public.member_details for all
  to authenticated
  using ((select public.is_club_admin()))
  with check ((select public.is_club_admin()));

-- RPCs transaccionales para aprobar / rechazar solicitudes
create or replace function public.approve_club_application(
  p_application_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.club_applications%rowtype;
begin
  if not (select public.is_club_admin()) then
    raise exception 'Solo la Mesa Directiva del Club puede aprobar solicitudes';
  end if;

  select * into v_app
  from public.club_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  update public.club_applications
  set status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = p_note
  where id = p_application_id;

  update public.profiles
  set account_level = 'member',
      is_active = true
  where id = v_app.user_id;

  insert into public.member_details (
    user_id, account_number, degree, semester, shift
  ) values (
    v_app.user_id, v_app.account_number, v_app.degree, v_app.semester, v_app.shift
  )
  on conflict (user_id) do update
    set account_number = excluded.account_number,
        degree = excluded.degree,
        semester = excluded.semester,
        shift = excluded.shift;
end;
$$;

create or replace function public.reject_club_application(
  p_application_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if not (select public.is_club_admin()) then
    raise exception 'Solo la Mesa Directiva del Club puede rechazar solicitudes';
  end if;

  update public.club_applications
  set status = 'rejected',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = p_note
  where id = p_application_id
  returning user_id into v_user_id;

  if v_user_id is null then
    raise exception 'Solicitud no encontrada';
  end if;

  update public.profiles
  set account_level = 'rejected',
      is_active = false
  where id = v_user_id;
end;
$$;
