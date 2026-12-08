-- supabase/tests/rls_matrix.sql
-- Matriz de pruebas pgTAP para validar aislamiento estricto de roles y multi-comité
-- Ejecutar con: supabase test db

begin;
select plan(8);

-- 1. Crear usuarios simulados en auth.users
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', 'admin@tlatocan.test', '{"full_name":"Admin Club"}', '{"created_by_admin":"true","initial_level":"club_admin"}'),
  ('22222222-2222-2222-2222-222222222222', 'pending@tlatocan.test', '{"full_name":"Aspirante"}', '{}'),
  ('33333333-3333-3333-3333-333333333333', 'externo@externa.test', '{"full_name":"Externo MUN","institution":"FCPyS"}', '{"created_by_admin":"true","initial_level":"external"}'),
  ('44444444-4444-4444-4444-444444444444', 'miembro@tlatocan.test', '{"full_name":"Miembro Mesa A"}', '{"created_by_admin":"true","initial_level":"member"}');

-- 2. Crear datos de Día a día y 2 comités aislados (A y B)
insert into public.learning_sessions (id, title, session_date, published)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sesión 1: Argumentación', '2026-09-01', true);

insert into public.committees (id, slug, name, acronym, engine, status)
values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'comite-a', 'Comité A', 'CMA', 'un', 'active'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'comite-b', 'Comité B', 'CMB', 'plenary', 'active');

-- Externo asignado solo a Comité A como delegado; Miembro asignado como Mesa de A y nada en B
insert into public.committee_members (committee_id, user_id, kind, staff_role)
values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333', 'delegate', null),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '44444444-4444-4444-4444-444444444444', 'staff', 'president');

-- Test 1: Trigger ignora metadatos del cliente y deja aspirante en 'pending'
select is(
  (select account_level::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'pending',
  'Aspirante público inicia siempre en estado pending'
);

-- Simular sesión como pending
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

-- Test 2: Pending NO ve Día a día
select is(
  (select count(*)::int from public.learning_sessions),
  0,
  'Usuario pending no puede leer sesiones de Día a día'
);

-- Test 3: Pending NO ve comités MUN
select is(
  (select count(*)::int from public.committees),
  0,
  'Usuario pending no puede leer comités MUN'
);

-- Simular sesión como Externo MUN
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);

-- Test 4: Externo MUN NO ve Día a día
select is(
  (select count(*)::int from public.learning_sessions),
  0,
  'Externo MUN tiene acceso bloqueado a Día a día por RLS'
);

-- Test 5: Externo MUN solo ve Comité A, no Comité B
select is(
  (select count(*)::int from public.committees),
  1,
  'Externo MUN solo ve el comité donde está inscrito'
);

-- Test 6: Externo MUN delegado no puede abrir sesión en Comité A
select throws_ok(
  $$insert into public.mun_sessions (committee_id, number) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$$,
  '42501',
  null,
  'Delegado no puede escribir en tablas operativas de Mesa'
);

-- Simular sesión como Miembro (Mesa de A, no de B)
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);

-- Test 7: Miembro SÍ ve Día a día y puede abrir sesión en Comité A
select is(
  (select count(*)::int from public.learning_sessions),
  1,
  'Miembro aprobado lee Día a día'
);

-- Test 8: Mesa de Comité A NO puede operar Comité B
select throws_ok(
  $$insert into public.mun_sessions (committee_id, number) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 1)$$,
  '42501',
  null,
  'Mesa de Comité A no puede operar Comité B'
);

select * from finish();
rollback;
