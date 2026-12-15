-- Prueba de que cada persona solo ve lo suyo (RLS). No hacen falta contraseñas:
-- se simula, dentro de la base de datos, que actúa un usuario u otro.
-- Usa el primer usuario creado (A) y el segundo (B). No deja nada guardado.
-- Se ejecuta en el SQL Editor de Supabase. Supabase avisará de "operaciones destructivas"
-- por los delete/update: son sobre la tarea de prueba, que se borra al final.

create temp table if not exists prueba_rls (n int, prueba text, resultado text);
truncate prueba_rls;

do $$
declare
  a uuid;
  b uuid;
  n int;
  r text[] := '{}';
  ok text;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users order by created_at offset 1 limit 1;
  if b is null then
    raise exception 'Falta el usuario de prueba: crea un segundo usuario en Authentication > Users';
  end if;

  -- A crea una tarea y la ve
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.tareas (id, texto) values ('prueba-rls', 'Tarea de prueba');
  select count(*) into n from public.tareas where id = 'prueba-rls';
  r := r || ('1|A ve su propia tarea|' || case when n = 1 then 'OK' else 'FALLA' end);

  -- B no la ve, no la cambia, no la borra
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tareas where id = 'prueba-rls';
  r := r || ('2|B no ve la tarea de A|' || case when n = 0 then 'OK' else 'FALLA' end);
  update public.tareas set texto = 'cambiada' where id = 'prueba-rls';
  get diagnostics n = row_count;
  r := r || ('3|B no puede cambiarla|' || case when n = 0 then 'OK' else 'FALLA' end);
  delete from public.tareas where id = 'prueba-rls';
  get diagnostics n = row_count;
  r := r || ('4|B no puede borrarla|' || case when n = 0 then 'OK' else 'FALLA' end);

  -- B no puede escribir haciéndose pasar por A
  begin
    insert into public.tareas (user_id, id, texto) values (a, 'intruso', 'x');
    ok := 'FALLA';
  exception when others then
    ok := 'OK';
  end;
  r := r || ('5|B no puede escribir como A|' || ok);

  -- Sin sesión no se lee nada (tampoco Mis fechas)
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.tareas limit 1;
    ok := 'FALLA';
  exception when insufficient_privilege then
    ok := 'OK';
  end;
  r := r || ('6|Sin sesión no se leen tareas|' || ok);
  begin
    perform 1 from public.fechas limit 1;
    ok := 'FALLA';
  exception when insufficient_privilege then
    ok := 'OK';
  end;
  r := r || ('7|Sin sesión no se leen Mis fechas|' || ok);

  -- Limpieza: A borra su tarea de prueba
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.tareas where id = 'prueba-rls';
  get diagnostics n = row_count;
  r := r || ('8|A borra su tarea de prueba|' || case when n = 1 then 'OK' else 'FALLA' end);
  execute 'reset role';

  insert into prueba_rls
    select split_part(x, '|', 1)::int, split_part(x, '|', 2), split_part(x, '|', 3) from unnest(r) as x;
end $$;

select n, prueba, resultado from prueba_rls order by n;
