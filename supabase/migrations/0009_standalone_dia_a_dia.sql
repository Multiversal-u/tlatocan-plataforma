-- 0009_standalone_dia_a_dia.sql
-- Permite subir materiales y crear actividades/tareas en Día a día de forma independiente,
-- sin necesidad de abrir previamente una sesión semanal (session_id pasa a ser opcional).

alter table public.materials
  alter column session_id drop not null;

alter table public.activities
  alter column session_id drop not null;

-- Si se elimina una sesión opcional, conservar sus materiales y actividades como elementos generales
-- (evita perder materiales sueltos por cascada; si se desean borrar se eliminan individualmente)
alter table public.materials
  drop constraint if exists materials_session_id_fkey,
  add constraint materials_session_id_fkey
    foreign key (session_id) references public.learning_sessions (id) on delete set null;

alter table public.activities
  drop constraint if exists activities_session_id_fkey,
  add constraint activities_session_id_fkey
    foreign key (session_id) references public.learning_sessions (id) on delete set null;

-- Índice parcial para acelerar la carga de materiales y actividades generales (sin sesión)
create index if not exists idx_materials_standalone
  on public.materials (created_at desc)
  where session_id is null;

create index if not exists idx_activities_standalone
  on public.activities (created_at desc)
  where session_id is null;

-- Actualizar política RLS de materials para mostrar a miembros internos tanto los materiales
-- generales (session_id is null) publicados como los pertenecientes a sesiones publicadas
drop policy if exists "materials_select_internal" on public.materials;
create policy "materials_select_internal"
  on public.materials for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (
      (select public.is_internal())
      and published = true
      and (
        session_id is null
        or exists (
          select 1 from public.learning_sessions ls
          where ls.id = session_id and ls.published = true
        )
      )
    )
  );

-- Política RLS de activities: los miembros internos ven actividades publicadas generales o de sesiones publicadas
drop policy if exists "activities_select_internal" on public.activities;
create policy "activities_select_internal"
  on public.activities for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (
      (select public.is_internal())
      and published = true
      and (
        session_id is null
        or exists (
          select 1 from public.learning_sessions ls
          where ls.id = session_id and ls.published = true
        )
      )
    )
  );
