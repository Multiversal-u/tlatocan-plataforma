-- 0008_governance_and_proposal.sql
-- Adecuación a la Propuesta y Reglamento Interno del Club de Debate Tlatocan:
-- 1. Facultades operativas IGUALES para toda la Mesa Directiva (club_admin),
--    con cargo/cartera flexible en texto libre (board_title) para permitir cambios de estructura (Art. 10).
-- 2. Acceso maestro (is_president) reservado a Presidencia para gestionar altas/relevos de la Mesa Directiva
--    y bajas disciplinarias (Arts. 9.I, 12, 13 y 22).
-- 3. Categorías adicionales en la Bóveda Digital Oficial (memoria gráfica y plantillas/manuales).

alter table public.profiles
  add column if not exists is_president boolean not null default false,
  add column if not exists board_title text;

-- Limpiar posibles valores inconsistentes y marcar como Presidencia a las cuentas club_admin actuales
update public.profiles
set is_president = true,
    board_title = coalesce(nullif(trim(board_title), ''), 'Presidencia')
where account_level = 'club_admin'
  and is_president = false
  and board_title is null;

update public.profiles
set is_president = false,
    board_title = null
where account_level <> 'club_admin';

-- Garantizar coherencia: solo cuentas club_admin pueden ser Presidencia o tener cargo directivo
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_president_requires_admin'
  ) then
    alter table public.profiles
      add constraint profiles_president_requires_admin
      check (
        (account_level = 'club_admin')
        or (is_president = false and board_title is null)
      );
  end if;
end $$;

create index if not exists idx_profiles_admin_president
  on public.profiles (account_level, is_president)
  where is_active = true;

-- Trigger de alta segura de usuarios actualizado (acepta board_title e is_president solo por service_role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level public.account_level := 'pending';
  v_is_president boolean := false;
  v_board_title text := null;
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

    if v_level = 'club_admin' then
      v_is_president := coalesce((new.raw_app_meta_data->>'is_president')::boolean, false);
      v_board_title := coalesce(
        nullif(trim(new.raw_app_meta_data->>'board_title'), ''),
        case when v_is_president then 'Presidencia' else 'Mesa Directiva' end
      );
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
    account_level, is_president, board_title, is_active, must_change_password, created_by
  ) values (
    new.id, v_full_name, new.email, v_phone, v_institution,
    v_level, v_is_president, v_board_title, true, v_must_change, v_created_by
  );

  return new;
end;
$$;

-- Función auxiliar para validar acceso maestro de Presidencia
create or replace function public.is_club_president()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.is_active and p.account_level = 'club_admin' and p.is_president = true
    from public.profiles p
    where p.id = (select auth.uid())
  ), false);
$$;

-- Proteger columnas sensibles en profiles (nadie puede auto-asignarse is_president ni board_title)
drop policy if exists "profiles_update_own_safe_fields" on public.profiles;
create policy "profiles_update_own_safe_fields"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and account_level = (select p.account_level from public.profiles p where p.id = (select auth.uid()))
    and is_president = (select p.is_president from public.profiles p where p.id = (select auth.uid()))
    and board_title is not distinct from (select p.board_title from public.profiles p where p.id = (select auth.uid()))
    and is_active = (select p.is_active from public.profiles p where p.id = (select auth.uid()))
  );

-- Solo Presidencia puede modificar directamente roles/estados en profiles (el resto de Mesa Directiva conserva lectura total)
drop policy if exists "profiles_admin_all" on public.profiles;
drop policy if exists "profiles_president_all" on public.profiles;
create policy "profiles_president_all"
  on public.profiles for all
  to authenticated
  using ((select public.is_club_president()))
  with check ((select public.is_club_president()));

-- RPC exclusiva de Presidencia para gestionar integrantes de Mesa Directiva, cargos flexibles y bajas (Arts. 9.I, 10, 12, 13, 22)
create or replace function public.set_member_governance(
  p_target_user_id uuid,
  p_account_level public.account_level,
  p_is_president boolean default false,
  p_board_title text default null,
  p_is_active boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_other_presidents integer;
  v_clean_title text;
begin
  if not (select public.is_club_president()) then
    raise exception 'Solo la Presidencia en funciones puede modificar la integración de la Mesa Directiva o desactivar cuentas';
  end if;

  if p_account_level <> 'club_admin' then
    p_is_president := false;
    v_clean_title := null;
  else
    v_clean_title := coalesce(
      nullif(trim(coalesce(p_board_title, '')), ''),
      case when p_is_president then 'Presidencia' else 'Mesa Directiva' end
    );
  end if;

  -- Evitar quedarse sin ninguna cuenta activa de Presidencia
  if p_target_user_id = v_caller and (not p_is_active or p_account_level <> 'club_admin' or not p_is_president) then
    select count(*) into v_other_presidents
    from public.profiles
    where id <> v_caller
      and is_active = true
      and account_level = 'club_admin'
      and is_president = true;

    if v_other_presidents = 0 then
      raise exception 'Debe existir al menos otra cuenta activa de Presidencia antes de dejar o desactivar el acceso maestro';
    end if;
  end if;

  update public.profiles
  set account_level = p_account_level,
      is_president = case when p_account_level = 'club_admin' then p_is_president else false end,
      board_title = v_clean_title,
      is_active = p_is_active
  where id = p_target_user_id;

  if not found then
    raise exception 'Usuario no encontrado';
  end if;
end;
$$;

grant execute on function public.set_member_governance(uuid, public.account_level, boolean, text, boolean) to authenticated;

-- Categorías adicionales en la Bóveda y Repositorio Digital Oficial (Plan de Memoria Institucional)
alter type public.vault_doc_category add value if not exists 'memoria_grafica';
alter type public.vault_doc_category add value if not exists 'formato_manual';
