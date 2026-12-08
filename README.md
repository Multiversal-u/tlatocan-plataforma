# Plataforma Web · Club de Debate Tlatocan (FCA UNAM)

Plataforma integral desarrollada con **Next.js (App Router + TypeScript)**, **Tailwind CSS v4** y **Supabase** (Auth, PostgreSQL con Row Level Security, Storage privado y Realtime), lista para despliegue en **Vercel**.

---

## Arquitectura de módulos

| Módulo | Ruta | Acceso | Almacenamiento |
|---|---|---|---|
| **Landing editorial e inscripción** | `/`, `/inscripcion` | Público (`Visitante`) | — |
| **Autenticación y control de estado** | `/login`, `/pendiente`, `/cambiar-contrasena` | Según estado | Supabase Auth |
| **Día a día** (sesiones, materiales, tareas, rúbricas, pase de lista) | `/dia-a-dia`, `/dia-a-dia/pase-de-lista` | Solo internos (`member`, `club_admin`) | Enlaces externos HTTPS únicamente (Drive, Docs, Notion, Canva) |
| **Simulaciones cortas** (cronómetro monotónico de precisión) | `/simulaciones` | Solo internos (`member`, `club_admin`) | Cliente (Web Audio + `performance.now()`) |
| **Modo MUN y Protocolo Plenario** (multi-comité aislado) | `/mun`, `/mun/[comite]`, `/mun/[comite]/mesa`, `/mun/[comite]/proyeccion` | Internos y `Externo MUN` asignados (Consola Mesa solo para `staff` del comité o `club_admin`) | Bucket privado `mun-documents` (PDF ≤ 20 MB vía URLs firmadas) |
| **Administración del Club** | `/admin/solicitudes`, `/admin/externos`, `/admin/comites`, `/admin/comites/[id]` | Solo `club_admin` (Mesa Directiva del Club) | Supabase Postgres + Auth Admin |

---

## Sistema visual (60 / 30 / 10)

- **60% Base:** `#f7f5f0` (crema editorial cálido, superficie elevada `#efece4`).
- **30% Secundario:** `#112242` (azul marino institucional, superficie elevada `#1b315a`, cápsulas en vidrio esmerilado con respaldo sólido para `prefers-reduced-transparency`).
- **10% Acento:** `#c5a059` (dorado universitario — siempre con texto `#112242` en botones o como texto únicamente sobre `#112242`, cumpliendo WCAG AA).
- **Señal funcional (<2%):** `#9b2c2c` / `#e39a9a` reservado exclusivamente para errores y últimos 15 segundos de cronómetro.
- **Tipografía:** `Montserrat` (100/200 en display y subtítulos, 300–600 en lectura y tablas).
  > **Nota sobre Aquatico Regular:** el archivo proporcionado tenía licencia *Personal Use* y carecía de acentos en español (`ÁÉÍÓÚÑÜ¿¡`), por lo que no se incrustó en producción. Cuando el club adquiera la licencia comercial con soporte latino, basta colocar `Aquatico-Regular.woff2` en `public/fonts/` y declararla en `app/globals.css` en `--font-display`.

---

## Ejecución local inmediata (con o sin Supabase)

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.
- **Sin credenciales de Supabase:** todas las vistas operan en modo interactivo local con datos de demostración (incluyendo Consejo de Seguridad ONU con veto y Cámara de Diputados Plenario, sincronización en vivo entre Consola de Mesa y Proyección vía `BroadcastChannel`, visor PDF local y cronómetro de precisión).
- **Con Supabase conectado:** copia `.env.example` a `.env.local` y completa las llaves.

---

## Configuración de Supabase (Producción)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En **Authentication → Providers → Email**, desactiva **Confirm email** (mientras el club no cuente con dominio de correo propio; el acceso queda protegido por aprobación manual de la Mesa Directiva + middleware + RLS).
3. Ejecuta las migraciones SQL en orden dentro de **SQL Editor** (o con Supabase CLI):
   1. `supabase/migrations/0001_identity.sql`
   2. `supabase/migrations/0002_dia_a_dia.sql`
   3. `supabase/migrations/0003_mun_core.sql`
   4. `supabase/migrations/0004_mun_runtime.sql`
   5. `supabase/migrations/0005_storage.sql`
   6. *(Opcional)* `supabase/seed.sql` para cargar comités iniciales de ejemplo.
4. Crea tu primer usuario desde `/inscripcion` (o Authentication → Users) y promuévelo a **Mesa Directiva del Club** en SQL Editor:
   ```sql
   update public.profiles
   set account_level = 'club_admin', is_active = true
   where email = 'tu-correo@ejemplo.com';
   ```
5. Configura `.env.local` (y las mismas variables en **Vercel → Project Settings → Environment Variables**):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
   > `SUPABASE_SERVICE_ROLE_KEY` solo se usa en el servidor (`lib/supabase/admin.ts`) para dar de alta y restablecer contraseñas de usuarios `Externo MUN`.

---

## Pruebas y verificación

```bash
npm run typecheck   # Validación estricta de TypeScript
npm test            # Pruebas unitarias Vitest de motores ONU y Plenario
npm run build       # Compilación de producción para Vercel
```

También se incluye la matriz de pruebas de seguridad RLS en `supabase/tests/rls_matrix.sql` para ejecutar con `supabase test db` (pgTAP).
