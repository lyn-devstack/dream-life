-- Dream Life: tablas, permisos y protección (RLS).
-- Se ejecuta una vez en el SQL Editor de Supabase. Se puede repetir sin romper nada.
-- Aquí no hay datos personales: solo la estructura.
--
-- Reglas:
--   * Cada tabla lleva user_id, que se rellena solo con el usuario de la sesión.
--   * RLS activado: cada persona solo lee y escribe sus propias filas.
--   * Permisos solo para usuarios con sesión iniciada (rol authenticated). Nada para anon,
--     salvo la función ping() del final, que no toca ningún dato.
--   * Al borrar un usuario se borran todos sus datos.
--   * Los ids son texto, generados por la app (p. ej. 'h1', 't1734...'), únicos por usuario.

-- ---------- Tablas ----------

create table if not exists public.ajustes (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  estilo text not null default 'femenino' check (char_length(estilo) <= 40),
  vasos_dia smallint not null default 8 check (vasos_dia between 1 and 30),
  nombre text not null default '' check (char_length(nombre) <= 40),
  importante_habito text,
  importante_titulo text check (char_length(importante_titulo) <= 200),
  bloque_min smallint not null default 25 check (bloque_min between 1 and 240),
  minimo_min smallint not null default 10 check (minimo_min between 1 and 240),
  enlace_plan text check (char_length(enlace_plan) <= 500),
  enlace_practica text check (char_length(enlace_practica) <= 500),
  enlace_practica_nombre text check (char_length(enlace_practica_nombre) <= 40),
  camino_meta text,
  camino_desde date,
  estado_frases jsonb not null default '{}'::jsonb, -- qué frases han salido y cuál toca hoy
  actualizado timestamptz not null default now()
);

create table if not exists public.habitos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  area text not null default '' check (char_length(area) <= 60),
  nombre text not null check (char_length(nombre) between 1 and 60),
  objetivo smallint not null check (objetivo between 1 and 7),
  tipo text not null default 'toque' check (tipo in ('toque', 'estudio', 'ejercicio', 'agua', 'rutina')),
  activo boolean not null default true,
  pasos text[] not null default '{}',
  extras text[] not null default '{}',
  orden integer not null default 0,
  primary key (user_id, id)
);

create table if not exists public.objetivos_semana (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habito text not null,
  lunes date not null,
  objetivo smallint not null check (objetivo between 0 and 7),
  primary key (user_id, habito, lunes)
);

create table if not exists public.registros (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habito text not null,
  fecha date not null,
  hecho boolean not null default false,
  minutos smallint check (minutos between 0 and 1440),
  vasos smallint check (vasos between 0 and 50),
  tipos text[] not null default '{}',   -- tipos de ejercicio
  pasos text[] not null default '{}',   -- pasos de la rutina de noche
  extras text[] not null default '{}',  -- extras de la rutina (no cuentan)
  primary key (user_id, habito, fecha)
);

create table if not exists public.tipos_ejercicio (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  orden integer not null default 0,
  activo boolean not null default true,
  primary key (user_id, nombre)
);

create table if not exists public.tipos_fecha (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  nombre text not null check (char_length(nombre) between 1 and 30),
  icono text not null default '●' check (char_length(icono) <= 8),
  color text not null default '#B0306A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  visible boolean not null default true,
  regla boolean not null default false,
  orden integer not null default 0,
  primary key (user_id, id)
);

-- "Mis fechas". Las de la regla son datos de salud: solo las ve su dueña.
create table if not exists public.fechas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  tipo text not null,
  fecha date not null,
  fin date check (fin is null or fin >= fecha),
  nota text check (char_length(nota) <= 200),
  primary key (user_id, id)
);

create table if not exists public.tareas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  fecha date,                                   -- sin fecha = Pendientes
  texto text not null check (char_length(texto) between 1 and 120),
  rapida boolean not null default false,
  hecha boolean not null default false,
  creada timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.citas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  titulo text not null check (char_length(titulo) between 1 and 80),
  fecha date not null,
  hora time,                                    -- sin hora = todo el día
  lugar text check (char_length(lugar) <= 80),
  nota text check (char_length(nota) <= 200),
  primary key (user_id, id)
);

create table if not exists public.dias (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fecha date not null,
  minimo boolean not null default false,
  primary key (user_id, fecha)
);

create table if not exists public.metas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  nombre text not null check (char_length(nombre) between 1 and 100),
  fecha date not null,
  hora time,
  precision text not null default 'dia' check (precision in ('dia', 'mes')),
  hecha boolean not null default false,
  hecha_el date,
  primary key (user_id, id)
);

create table if not exists public.proyectos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  nombre text not null check (char_length(nombre) between 1 and 80),
  columna text not null default 'despues' check (columna in ('ahora', 'despues', 'hecho')),
  orden integer not null default 0,
  primary key (user_id, id)
);
-- En "Ahora" solo cabe un proyecto por persona.
create unique index if not exists proyectos_un_ahora on public.proyectos (user_id) where columna = 'ahora';

create table if not exists public.ideas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  texto text not null check (char_length(texto) between 1 and 120),
  creada timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.frases (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  grupo text not null check (grupo in ('empezar', 'pereza', 'terminar')),
  texto text not null check (char_length(texto) between 1 and 200),
  orden integer not null default 0,
  primary key (user_id, id)
);

-- ---------- Permisos y RLS en todas las tablas ----------

do $$
declare
  t text;
begin
  foreach t in array array[
    'ajustes', 'habitos', 'objetivos_semana', 'registros', 'tipos_ejercicio', 'tipos_fecha',
    'fechas', 'tareas', 'citas', 'dias', 'metas', 'proyectos', 'ideas', 'frases'
  ] loop
    -- Sin sesión, nada. Con sesión, leer y escribir (RLS decide qué filas).
    execute format('revoke all on public.%I from anon, public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "solo lo mio" on public.%I', t);
    execute format(
      'create policy "solo lo mio" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------- Latido (para que Supabase no pause el proyecto) ----------
-- GitHub Actions la llama cada 3 días con la clave pública (rol anon).
-- No lee ni escribe ninguna tabla: solo devuelve 'ok'.
-- Solo la puede ejecutar anon: se quita a todos los demás roles de la API.

create or replace function public.ping()
returns text
language sql
immutable
security invoker
set search_path = ''
as $$ select 'ok'::text $$;

revoke all on function public.ping() from public, authenticated, service_role;
grant execute on function public.ping() to anon;

-- Que la API vea la función nueva sin esperar.
notify pgrst, 'reload schema';
