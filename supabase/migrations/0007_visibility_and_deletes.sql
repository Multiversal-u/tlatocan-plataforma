-- 0007_visibility_and_deletes.sql
-- Ocultar / mostrar y eliminar comités, materiales de Día a día, documentos MUN y archivos de Mesa Directiva

-- 1. Visibilidad por material individual en Día a día (ocultar sin eliminar)
alter table public.materials
  add column if not exists published boolean not null default true;

drop policy if exists "materials_select_internal" on public.materials;
create policy "materials_select_internal"
  on public.materials for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (
      (select public.is_internal())
      and published = true
      and exists (
        select 1 from public.learning_sessions ls
        where ls.id = session_id and ls.published = true
      )
    )
  );

-- 2. Ocultar comités en estado draft a delegados/externos (solo visibles a Mesa del comité y Mesa Directiva)
drop policy if exists "committees_select_participant" on public.committees;
create policy "committees_select_participant"
  on public.committees for select
  to authenticated
  using (
    (select public.is_club_admin())
    or (select public.is_committee_staff(id))
    or (
      status = 'active'
      and (select public.is_committee_participant(id))
    )
  );

-- 3. Permitir a la Mesa y Mesa Directiva ocultar/mostrar (actualizar visibility) documentos PDF de MUN
drop policy if exists "mun_documents_update_operator" on public.mun_documents;
create policy "mun_documents_update_operator"
  on public.mun_documents for update
  to authenticated
  using (
    (scope = 'general' and (select public.is_club_admin()))
    or (scope = 'committee' and (select public.is_committee_operator(committee_id)))
  )
  with check (
    (scope = 'general' and (select public.is_club_admin()))
    or (scope = 'committee' and (select public.is_committee_operator(committee_id)))
  );

-- 4. Ocultar / archivar documentos en el Archivo Institucional de la Mesa Directiva
alter table public.club_vault_documents
  add column if not exists archived boolean not null default false;
