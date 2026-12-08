-- seed.sql
-- Datos iniciales de referencia para entornos locales/staging (sin contraseñas reales)
-- Nota: Crea primero tu cuenta de Mesa Directiva del Club en Supabase Auth y actualiza su perfil:
--   update public.profiles set account_level = 'club_admin', is_active = true where email = 'tu-correo@ejemplo.com';

insert into public.committees (slug, name, acronym, description, engine, status, config)
values
  (
    'consejo-seguridad-2026',
    'Consejo de Seguridad de las Naciones Unidas',
    'CS',
    'Órgano principal encargado del mantenimiento de la paz y la seguridad internacionales. Cuenta con derecho a veto para los cinco miembros permanentes.',
    'un',
    'active',
    jsonb_build_object(
      'veto_enabled', true,
      'established_total', 15,
      'default_speaker_seconds', 120
    )
  ),
  (
    'camara-diputados-2026',
    'Cámara de Diputados — Periodo Extraordinario',
    'CDIP',
    'Plenario legislativo bajo protocolo parlamentario con debate formal, debate simple, round robin y comité de escritura.',
    'plenary',
    'active',
    jsonb_build_object(
      'veto_enabled', false,
      'established_total', 24,
      'default_speaker_seconds', 120
    )
  )
on conflict (slug) do nothing;
