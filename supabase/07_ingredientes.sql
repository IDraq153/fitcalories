-- =====================================================================
-- 07 · Ingredientes editables y "Mis versiones"
-- Pega todo el archivo en el SQL Editor de Supabase y pulsa "Run".
-- Ejecutar DESPUÉS de 01_esquema.sql y ANTES de publicar la app.
-- Se puede ejecutar varias veces sin perder datos.
-- =====================================================================

begin;

-- Los ingredientes de cada alimento guardado, para poder editarlos después.
alter table public.comida_alimentos add column if not exists ingredientes jsonb;

create table if not exists public.mis_versiones (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre          text not null check (length(nombre) between 1 and 80),
  base_nombre     text not null default '' check (length(base_nombre) <= 80),
  ingredientes    jsonb not null default '[]'
                  check (jsonb_typeof(ingredientes) = 'array' and length(ingredientes::text) <= 4000),
  gramos          numeric not null default 100 check (gramos between 1 and 5000),
  kcal            numeric not null default 0 check (kcal between 0 and 40000),
  proteina_g      numeric not null default 0 check (proteina_g between 0 and 5000),
  carbohidratos_g numeric not null default 0 check (carbohidratos_g between 0 and 5000),
  grasa_g         numeric not null default 0 check (grasa_g between 0 and 5000),
  creado          timestamptz not null default now()
);

create index if not exists mis_versiones_usuario_idx on public.mis_versiones (user_id, creado desc);

-- Seguridad por filas: cada quien lee, crea y borra solo lo suyo.
alter table public.mis_versiones enable row level security;

drop policy if exists mis_versiones_ver on public.mis_versiones;
create policy mis_versiones_ver on public.mis_versiones
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists mis_versiones_crear on public.mis_versiones;
create policy mis_versiones_crear on public.mis_versiones
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists mis_versiones_borrar on public.mis_versiones;
create policy mis_versiones_borrar on public.mis_versiones
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on table public.mis_versiones from public, anon, authenticated;
grant select, insert, delete on table public.mis_versiones to authenticated;
grant all on table public.mis_versiones to service_role;

-- Igual que en 01, pero guarda también los ingredientes.
create or replace function public.guardar_comida(p_comida jsonb, p_alimentos jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_usuario    uuid := auth.uid();
  v_alimentos  jsonb := coalesce(nullif(p_alimentos, 'null'::jsonb), '[]'::jsonb);
  v_fecha      timestamptz := (p_comida ->> 'fecha')::timestamptz;
  v_referencia uuid;
  v_comida     uuid;
begin
  if v_usuario is null then
    raise exception 'Debes iniciar sesión para guardar una comida' using errcode = '42501';
  end if;
  if (p_comida ->> 'client_id') is null then
    raise exception 'Falta client_id en la comida' using errcode = '22023';
  end if;
  if jsonb_typeof(v_alimentos) <> 'array' then
    raise exception 'La lista de alimentos debe ser un arreglo' using errcode = '22023';
  end if;

  -- Si el objeto se borró (p. ej. mientras no había conexión) o no es tuyo, queda en null.
  select o.id into v_referencia
    from public.objetos_referencia o
   where o.id = (p_comida ->> 'referencia_id')::uuid
     and o.user_id = v_usuario
     for key share;

  insert into public.comidas as c (
    user_id, client_id, fecha, tipo, miniatura, kcal, proteina_g,
    carbohidratos_g, grasa_g, confianza, referencia_id, referencia_detectada)
  values (
    v_usuario,
    (p_comida ->> 'client_id')::uuid,
    coalesce(v_fecha, now()),
    p_comida ->> 'tipo',
    p_comida ->> 'miniatura',
    coalesce((p_comida ->> 'kcal')::numeric, 0),
    coalesce((p_comida ->> 'proteina_g')::numeric, 0),
    coalesce((p_comida ->> 'carbohidratos_g')::numeric, 0),
    coalesce((p_comida ->> 'grasa_g')::numeric, 0),
    p_comida ->> 'confianza',
    v_referencia,
    coalesce((p_comida ->> 'referencia_detectada')::boolean, false))
  on conflict (user_id, client_id) do update set
    fecha                = coalesce(v_fecha, c.fecha),
    tipo                 = excluded.tipo,
    miniatura            = excluded.miniatura,
    kcal                 = excluded.kcal,
    proteina_g           = excluded.proteina_g,
    carbohidratos_g      = excluded.carbohidratos_g,
    grasa_g              = excluded.grasa_g,
    confianza            = excluded.confianza,
    referencia_id        = excluded.referencia_id,
    referencia_detectada = excluded.referencia_detectada
  returning c.id into v_comida;

  delete from public.comida_alimentos ca
   where ca.comida_id = v_comida and ca.user_id = v_usuario;

  insert into public.comida_alimentos (
    comida_id, user_id, alimento_id, nombre, gramos, kcal,
    proteina_g, carbohidratos_g, grasa_g, confianza, orden, ingredientes)
  select
    v_comida,
    v_usuario,
    -- Un alimento_id que no está en el catálogo queda en null.
    (select a.id from public.alimentos a where a.id = (e.item ->> 'alimento_id')::bigint),
    e.item ->> 'nombre',
    coalesce((e.item ->> 'gramos')::numeric, 0),
    coalesce((e.item ->> 'kcal')::numeric, 0),
    coalesce((e.item ->> 'proteina_g')::numeric, 0),
    coalesce((e.item ->> 'carbohidratos_g')::numeric, 0),
    coalesce((e.item ->> 'grasa_g')::numeric, 0),
    e.item ->> 'confianza',
    (e.posicion - 1)::int,  -- 0 = primer elemento del arreglo
    case when jsonb_typeof(e.item -> 'ingredientes') = 'array' then e.item -> 'ingredientes' end
  from jsonb_array_elements(v_alimentos) with ordinality as e(item, posicion);

  return v_comida;
end;
$$;

commit;

-- Pide a la API de Supabase que recargue el esquema.
notify pgrst, 'reload schema';
