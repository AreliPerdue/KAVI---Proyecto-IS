-- T430a · RLS de los totales diarios de Health Connect (spec 11, RF-H10, decisión S8). Se corre contra Postgres
-- (PGlite en local) con todas las migraciones aplicadas. Cada bloque lanza excepción si una regla no se cumple.

delete from auth.users where email like '%@health.test';

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-1111-4000-8000-0000000000a1','ana@health.test','{"username":"ana_hd","display_name":"Ana"}'),
  ('bbbbbbbb-1111-4000-8000-0000000000b2','beto@health.test','{"username":"beto_hd","display_name":"Beto"}');

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
end $$;

set role authenticated;

-- ═══ 1. Ana guarda sus totales, los reemplaza y los lee ═══
select pg_temp.act_as('aaaaaaaa-1111-4000-8000-0000000000a1');
insert into public.health_daily (user_id, day, steps, distance_m, active_kcal)
values ('aaaaaaaa-1111-4000-8000-0000000000a1', '2026-12-27', 8200, 6100, 310);
insert into public.health_daily (user_id, day, steps)
values ('aaaaaaaa-1111-4000-8000-0000000000a1', '2026-12-27', 9100)
on conflict (user_id, day) do update set steps = excluded.steps;
do $$ begin
  if (select steps from public.health_daily where day = '2026-12-27') <> 9100 then
    raise exception 'FALLO 1a: Ana no pudo reemplazar su total';
  end if;
  begin
    insert into public.health_daily (user_id, day, steps) values ('bbbbbbbb-1111-4000-8000-0000000000b2', '2026-12-27', 5);
    raise exception 'FALLO 1b: Ana escribió totales de Beto';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.health_daily (user_id, day, steps) values ('aaaaaaaa-1111-4000-8000-0000000000a1', '2026-12-26', -3);
    raise exception 'FALLO 1c: se guardaron pasos negativos';
  exception when check_violation then null;
  end;
  raise notice 'OK 1 · Ana guarda y reemplaza lo suyo';
end $$;

-- ═══ 2. Beto no ve ni toca lo de Ana ═══
select pg_temp.act_as('bbbbbbbb-1111-4000-8000-0000000000b2');
update public.health_daily set steps = 1;
delete from public.health_daily;
do $$ begin
  if (select count(*) from public.health_daily) <> 0 then
    raise exception 'FALLO 2a: Beto ve los totales de Ana';
  end if;
end $$;
select pg_temp.act_as('aaaaaaaa-1111-4000-8000-0000000000a1');
do $$ begin
  if (select steps from public.health_daily where day = '2026-12-27') <> 9100 then
    raise exception 'FALLO 2b: Beto cambió o borró los totales de Ana';
  end if;
  raise notice 'OK 2 · nadie más los ve';
end $$;

-- ═══ 3. Sin sesión no hay nada; desconectar borra todo lo de Ana ═══
reset role;
set role anon;
do $$ begin
  begin
    perform 1 from public.health_daily;
    raise exception 'FALLO 3a: sin sesión se leen totales';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated;
select pg_temp.act_as('aaaaaaaa-1111-4000-8000-0000000000a1');
delete from public.health_daily where user_id = 'aaaaaaaa-1111-4000-8000-0000000000a1';
do $$ begin
  if (select count(*) from public.health_daily) <> 0 then
    raise exception 'FALLO 3b: desconectar no borró los totales';
  end if;
  raise notice 'OK 3 · sin sesión nada, y desconectar borra';
end $$;

reset role;
delete from auth.users where email like '%@health.test';
