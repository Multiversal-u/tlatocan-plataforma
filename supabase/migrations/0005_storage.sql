-- 0005_storage.sql
-- Bucket privado de Supabase Storage exclusivamente para PDFs del módulo MUN y Protocolo Plenario

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mun-documents',
  'mun-documents',
  false,
  20971520, -- 20 MB
  array['application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 20971520,
      allowed_mime_types = array['application/pdf'];

-- Lectura de documentos generales (general/{categoria}/{uuid}.pdf)
create policy "mun_storage_read_general"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'mun-documents'
    and (storage.foldername(name))[1] = 'general'
    and (select public.is_any_mun_participant())
  );

-- Lectura de documentos de comité (committees/{committee_id}/...)
create policy "mun_storage_read_committee"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'mun-documents'
    and (storage.foldername(name))[1] = 'committees'
    and exists (
      select 1 from public.mun_documents md
      where md.storage_path = name
        and (
          (select public.is_committee_operator(md.committee_id))
          or (
            md.visibility = 'participants'
            and (select public.is_committee_participant(md.committee_id))
          )
          or (
            md.visibility = 'owner_and_staff'
            and md.owner_delegation_id is not null
            and exists (
              select 1
              from public.delegations d
              join public.committee_members cm on cm.id = d.member_id
              where d.id = md.owner_delegation_id
                and cm.user_id = auth.uid()
            )
          )
        )
    )
  );

-- Subida de documentos generales: solo Mesa Directiva del Club
create policy "mun_storage_insert_general"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'mun-documents'
    and (storage.foldername(name))[1] = 'general'
    and (select public.is_club_admin())
  );

-- Subida en carpeta de comité: operadores de ese comité o delegado a su propia subcarpeta
create policy "mun_storage_insert_committee"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'mun-documents'
    and (storage.foldername(name))[1] = 'committees'
    and (
      (select public.is_committee_operator(((storage.foldername(name))[2])::uuid))
      or (
        (storage.foldername(name))[3] = 'delegations'
        and exists (
          select 1
          from public.delegations d
          join public.committee_members cm on cm.id = d.member_id
          where d.id = ((storage.foldername(name))[4])::uuid
            and d.committee_id = ((storage.foldername(name))[2])::uuid
            and cm.user_id = auth.uid()
        )
      )
    )
  );

-- Eliminación: solo admin (general) u operador del comité
create policy "mun_storage_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'mun-documents'
    and (
      ((storage.foldername(name))[1] = 'general' and (select public.is_club_admin()))
      or (
        (storage.foldername(name))[1] = 'committees'
        and (select public.is_committee_operator(((storage.foldername(name))[2])::uuid))
      )
    )
  );
