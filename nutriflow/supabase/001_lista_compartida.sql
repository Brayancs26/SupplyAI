-- ============================================================
-- NutriFlow — Lista de compras compartida en tiempo real
-- Modelo de seguridad: "enlace con capacidad". Cada lista tiene un
-- código aleatorio de 32 caracteres (128 bits) que solo conoce la
-- familia. Las tablas tienen RLS activado y SIN políticas: el rol
-- anónimo no puede leerlas ni escribirlas directamente; solo a través
-- de funciones que exigen el código. Así nadie puede listar las
-- listas de otras familias aunque conozca la llave pública.
-- ============================================================

create table if not exists public.nf_listas (
  codigo      text primary key check (codigo ~ '^[a-f0-9]{32}$'),
  nombre      text not null default 'Lista familiar' check (length(nombre) <= 80),
  creada      timestamptz not null default now(),
  actualizada timestamptz not null default now()
);

create table if not exists public.nf_items (
  codigo      text not null references public.nf_listas(codigo) on delete cascade,
  clave       text not null check (length(clave) <= 80),
  nombre      text not null check (length(nombre) <= 120),
  cantidad    text check (length(cantidad) <= 40),
  cat         text not null default 'granos' check (cat in ('frutas','carnes','lacteos','granos','congelados','condimentos')),
  costo       numeric(10,2) not null default 0,
  ok          boolean not null default false,
  manual      boolean not null default false,
  por         text check (length(por) <= 40),
  actualizado timestamptz not null default now(),
  primary key (codigo, clave)
);

alter table public.nf_listas enable row level security;
alter table public.nf_items  enable row level security;
-- Sin políticas a propósito: acceso solo vía las funciones de abajo.

-- Leer una lista completa
create or replace function public.nf_lista_get(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when l.codigo is null then null else jsonb_build_object(
    'nombre', l.nombre, 'actualizada', l.actualizada,
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'clave', i.clave, 'nombre', i.nombre, 'cantidad', i.cantidad, 'cat', i.cat, 'costo', i.costo,
        'ok', i.ok, 'manual', i.manual, 'por', i.por, 'actualizado', i.actualizado) order by i.nombre)
      from public.nf_items i where i.codigo = l.codigo), '[]'::jsonb)) end
  from (select 1) x left join public.nf_listas l on l.codigo = p_codigo;
$$;

-- Crear lista (idempotente)
create or replace function public.nf_lista_crear(p_codigo text, p_nombre text)
returns void language sql security definer set search_path = '' as $$
  insert into public.nf_listas (codigo, nombre) values (p_codigo, left(coalesce(p_nombre, 'Lista familiar'), 80))
  on conflict (codigo) do update set nombre = excluded.nombre, actualizada = now();
$$;

-- El dueño publica los ítems calculados del plan. Conserva el estado
-- "ok" de lo que ya estaba, borra lo que salió del plan y nunca toca
-- los ítems agregados a mano.
create or replace function public.nf_lista_publicar(p_codigo text, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.nf_listas where codigo = p_codigo) then
    raise exception 'lista no existe';
  end if;
  if jsonb_array_length(p_items) > 300 then raise exception 'demasiados items'; end if;
  insert into public.nf_items (codigo, clave, nombre, cantidad, cat, costo, manual)
  select p_codigo, x->>'clave', left(x->>'nombre', 120), left(x->>'cantidad', 40), x->>'cat', coalesce((x->>'costo')::numeric, 0), false
  from jsonb_array_elements(p_items) x
  on conflict (codigo, clave) do update
    set nombre = excluded.nombre, cantidad = excluded.cantidad, cat = excluded.cat, costo = excluded.costo,
        actualizado = case when public.nf_items.cantidad is distinct from excluded.cantidad then now() else public.nf_items.actualizado end;
  delete from public.nf_items i
   where i.codigo = p_codigo and not i.manual
     and not exists (select 1 from jsonb_array_elements(p_items) x where x->>'clave' = i.clave);
  update public.nf_listas set actualizada = now() where codigo = p_codigo;
end $$;

-- Marcar / desmarcar un ítem
create or replace function public.nf_item_set(p_codigo text, p_clave text, p_ok boolean, p_por text)
returns void language sql security definer set search_path = '' as $$
  update public.nf_items set ok = p_ok, por = case when p_ok then left(p_por, 40) else null end, actualizado = now()
   where codigo = p_codigo and clave = p_clave;
$$;

-- Agregar ítem manual (papel toalla, detergente…)
create or replace function public.nf_item_add(p_codigo text, p_clave text, p_nombre text, p_cat text, p_por text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.nf_items where codigo = p_codigo) >= 300 then raise exception 'lista llena'; end if;
  insert into public.nf_items (codigo, clave, nombre, cat, manual, por)
  values (p_codigo, left(p_clave, 80), left(p_nombre, 120), p_cat, true, left(p_por, 40))
  on conflict (codigo, clave) do nothing;
end $$;

create or replace function public.nf_item_del(p_codigo text, p_clave text)
returns void language sql security definer set search_path = '' as $$
  delete from public.nf_items where codigo = p_codigo and clave = p_clave and manual;
$$;

create or replace function public.nf_lista_reiniciar(p_codigo text)
returns void language sql security definer set search_path = '' as $$
  update public.nf_items set ok = false, por = null, actualizado = now() where codigo = p_codigo;
$$;

revoke all on function public.nf_lista_get(text), public.nf_lista_crear(text, text), public.nf_lista_publicar(text, jsonb),
  public.nf_item_set(text, text, boolean, text), public.nf_item_add(text, text, text, text, text),
  public.nf_item_del(text, text), public.nf_lista_reiniciar(text) from public;
grant execute on function public.nf_lista_get(text), public.nf_lista_crear(text, text), public.nf_lista_publicar(text, jsonb),
  public.nf_item_set(text, text, boolean, text), public.nf_item_add(text, text, text, text, text),
  public.nf_item_del(text, text), public.nf_lista_reiniciar(text) to anon, authenticated;
