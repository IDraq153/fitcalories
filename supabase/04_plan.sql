-- =====================================================================
-- 04 · Plan: datos de la persona y entrenos
-- Pega todo el archivo en el SQL Editor de Supabase y pulsa "Run".
-- Requiere 01_esquema.sql ya ejecutado. Se puede ejecutar varias veces
-- sin perder datos.
-- =====================================================================

begin;

-- Un plan por persona. datos: sexo, edad, talla, peso, objetivo, metas, etc.
create table if not exists public.planes (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  datos      jsonb not null check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 20000),
  updated_at timestamptz not null default now()
);

create table if not exists public.entrenos (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         uuid not null,  -- lo crea el teléfono; evita duplicados al reintentar
  fecha      timestamptz not null default now(),
  tipo       text not null check (tipo in ('fuerza', 'cardio', 'deporte')),
  actividad  text not null default '' check (length(actividad) <= 60),
  grupos     text[] not null default '{}' check (cardinality(grupos) <= 12),
  minutos    int not null check (minutos between 1 and 600),
  intensidad text not null check (intensidad in ('suave', 'media', 'fuerte')),
  kcal       numeric not null default 0 check (kcal between 0 and 40000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists entrenos_usuario_fecha_idx
  on public.entrenos (user_id, fecha);

create or replace trigger planes_actualizado
  before update on public.planes
  for each row execute function public.marcar_actualizado();

create or replace trigger entrenos_actualizado
  before update on public.entrenos
  for each row execute function public.marcar_actualizado();

-- Seguridad por filas: cada quien ve y cambia solo lo suyo.
alter table public.planes   enable row level security;
alter table public.entrenos enable row level security;

drop policy if exists planes_propios on public.planes;
create policy planes_propios on public.planes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists entrenos_propios on public.entrenos;
create policy entrenos_propios on public.entrenos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.planes, public.entrenos from public, anon, authenticated;
grant select, insert, update, delete on table public.planes, public.entrenos to authenticated;
grant all on table public.planes, public.entrenos to service_role;

commit;

-- Pide a la API de Supabase que recargue el esquema.
notify pgrst, 'reload schema';
