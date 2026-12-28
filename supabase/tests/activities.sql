-- Quién ve las fechas de una serie y editar la lista de visores (spec 04, RF-C14; T163, reporte del 28 dic 2026).
-- Se corre contra Postgres (PGlite en local) con todas las migraciones aplicadas. Cada bloque lanza excepción si
-- una regla no se cumple.

delete from auth.users where email like '%@acts.test';

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000aa001','ana@acts.test','{"username":"ana_ac","display_name":"Ana"}'),
  ('bbbbbbbb-0000-4000-8000-0000000bb002','beto@acts.test','{"username":"beto_ac","display_name":"Beto"}'),
  ('cccccccc-0000-4000-8000-0000000cc003','caro@acts.test','{"username":"caro_ac","display_name":"Caro"}');
insert into public.connections (requester_id, addressee_id, status) values
  ('aaaaaaaa-0000-4000-8000-0000000aa001','bbbbbbbb-0000-4000-8000-0000000bb002','accepted'),
  ('aaaaaaaa-0000-4000-8000-0000000aa001','cccccccc-0000-4000-8000-0000000cc003','accepted');

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
end $$;

set role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000aa001');

-- ═══ 1. Una serie privada: sus fechas nuevas también son privadas, aunque el cliente no lo mande ═══
insert into public.activities (id, owner_id, title, start_at, end_at, recurrence_rule, visibility)
values ('a1000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000aa001','Terapia',
        '2027-01-04 16:00+00','2027-01-04 17:00+00','FREQ=WEEKLY','private');
insert into public.activities (id, owner_id, title, start_at, end_at, recurrence_parent_id)
values ('a1000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-0000000aa001','Terapia',
        '2027-01-11 16:00+00','2027-01-11 17:00+00','a1000000-0000-4000-8000-000000000001');
do $$ begin
  if (select visibility from public.activities where id = 'a1000000-0000-4000-8000-000000000002') <> 'private' then
    raise exception 'FALLO 1: la fecha de una serie privada quedó visible';
  end if;
  raise notice 'OK 1 · fechas de serie privada';
end $$;

-- ═══ 2. "Algunas personas": la fecha nueva la ven las mismas que la madre ═══
insert into public.activities (id, owner_id, title, start_at, end_at, recurrence_rule, visibility)
values ('a2000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000aa001','Clase',
        '2027-01-05 23:00+00','2027-01-06 00:55+00','FREQ=WEEKLY','selected');
insert into public.activity_viewers (activity_id, user_id)
values ('a2000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000bb002');
insert into public.activities (id, owner_id, title, start_at, end_at, recurrence_parent_id)
values ('a2000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-0000000aa001','Clase',
        '2027-01-12 23:00+00','2027-01-13 00:55+00','a2000000-0000-4000-8000-000000000001');
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000bb002');
do $$ begin
  if not exists (select 1 from public.activity_viewers
                  where activity_id = 'a2000000-0000-4000-8000-000000000002'
                    and user_id = 'bbbbbbbb-0000-4000-8000-0000000bb002') then
    raise exception 'FALLO 2: la fecha nueva no copió la lista de la madre';
  end if;
  raise notice 'OK 2 · visores en fechas nuevas';
end $$;

-- ═══ 3. Editar: la dueña sustituye la lista (antes chocaba con la llave primaria) ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000aa001');
update public.activities set title = 'Clase de TI' where id = 'a2000000-0000-4000-8000-000000000002';
select public.set_activity_viewers('a2000000-0000-4000-8000-000000000002',
  array['bbbbbbbb-0000-4000-8000-0000000bb002','cccccccc-0000-4000-8000-0000000cc003']::uuid[]);
select public.set_activity_viewers('a2000000-0000-4000-8000-000000000002',
  array['cccccccc-0000-4000-8000-0000000cc003']::uuid[]);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000bb002');
do $$ begin
  if exists (select 1 from public.activity_viewers where activity_id = 'a2000000-0000-4000-8000-000000000002') then
    raise exception 'FALLO 3: Beto sigue en la lista después de quitarlo';
  end if;
end $$;
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000cc003');
do $$ begin
  if not exists (select 1 from public.activity_viewers where activity_id = 'a2000000-0000-4000-8000-000000000002') then
    raise exception 'FALLO 3b: Caro no quedó en la lista';
  end if;
  raise notice 'OK 3 · sustituir la lista';
end $$;

-- ═══ 4. Con otra visibilidad la lista queda vacía; nadie más puede cambiarla ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000aa001');
update public.activities set visibility = 'default' where id = 'a2000000-0000-4000-8000-000000000002';
select public.set_activity_viewers('a2000000-0000-4000-8000-000000000002', array['cccccccc-0000-4000-8000-0000000cc003']::uuid[]);
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000cc003');
do $$ begin
  if exists (select 1 from public.activity_viewers where activity_id = 'a2000000-0000-4000-8000-000000000002') then
    raise exception 'FALLO 4: la lista no se vació al dejar "algunas personas"';
  end if;
  begin
    perform public.set_activity_viewers('a2000000-0000-4000-8000-000000000001', array['cccccccc-0000-4000-8000-0000000cc003']::uuid[]);
    raise exception 'FALLO 4b: Caro cambió la lista de una actividad ajena';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK 4 · lista vacía y solo la dueña';
end $$;

reset role;
delete from auth.users where email like '%@acts.test';
