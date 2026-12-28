-- Pruebas de RLS de las listas compartidas (spec 10, RF-L14 – RF-L17). Se corren contra Postgres (PGlite en local)
-- con todas las migraciones aplicadas. Cada bloque lanza excepción si una regla no se cumple. No deja datos.

delete from auth.users where email like '%@lists.test';

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000a1a1','ana@lists.test','{"username":"ana_ls","display_name":"Ana"}'),
  ('bbbbbbbb-0000-4000-8000-00000000b2b2','beto@lists.test','{"username":"beto_ls","display_name":"Beto"}'),
  ('cccccccc-0000-4000-8000-00000000c3c3','caro@lists.test','{"username":"caro_ls","display_name":"Caro"}');
insert into public.connections (requester_id, addressee_id, status) values
  ('aaaaaaaa-0000-4000-8000-00000000a1a1','bbbbbbbb-0000-4000-8000-00000000b2b2','accepted');

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
end $$;

set role authenticated;

-- ═══ 1. Ana crea la lista y la comparte con Beto para editar ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-00000000a1a1');
insert into public.lists (id, owner_id, name, icon, color)
values ('11111111-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-00000000a1a1','Súper','cart','#4CAF50')
returning id;
insert into public.list_items (list_id, title, note, created_by)
values ('11111111-0000-4000-8000-000000000001','Leche','deslactosada','aaaaaaaa-0000-4000-8000-00000000a1a1')
returning id;
insert into public.list_shares (list_id, shared_with_id, permission)
values ('11111111-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-00000000b2b2','edit')
on conflict (list_id, shared_with_id) do update set permission = excluded.permission
returning id;
do $$ begin
  begin
    insert into public.list_shares (list_id, shared_with_id, permission)
    values ('11111111-0000-4000-8000-000000000001','cccccccc-0000-4000-8000-00000000c3c3','edit');
    raise exception 'FALLO 1: compartió con alguien que no es contacto';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK 1 · compartir';
end $$;

-- ═══ 2. Beto la ve en "Compartidas", con lo que tiene, y agrega y palomea ═══
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-00000000b2b2');
do $$ begin
  if (select count(*) from public.lists l join public.list_shares s on s.list_id = l.id
       where s.shared_with_id = 'bbbbbbbb-0000-4000-8000-00000000b2b2') <> 1 then
    raise exception 'FALLO 2: Beto no ve la lista compartida';
  end if;
  if (select note from public.list_items where list_id = '11111111-0000-4000-8000-000000000001') is distinct from 'deslactosada' then
    raise exception 'FALLO 2b: Beto no ve lo que tiene la lista';
  end if;
end $$;
insert into public.list_items (list_id, title, note, created_by)
values ('11111111-0000-4000-8000-000000000001','Pan','integral','bbbbbbbb-0000-4000-8000-00000000b2b2')
returning id;
update public.list_items set completed_at = now(), completed_by = 'bbbbbbbb-0000-4000-8000-00000000b2b2', note = 'ya'
 where list_id = '11111111-0000-4000-8000-000000000001' and title = 'Leche';

-- ═══ 3. Ana ve lo de Beto; Caro no ve nada ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-00000000a1a1');
do $$ begin
  if (select count(*) from public.list_items where list_id = '11111111-0000-4000-8000-000000000001') <> 2 then
    raise exception 'FALLO 3: Ana no ve lo que agregó Beto';
  end if;
  if (select note from public.list_items where title = 'Leche') <> 'ya' then
    raise exception 'FALLO 3b: Ana no ve lo que cambió Beto';
  end if;
  if (select count(*) from public.list_shares s join public.profiles p on p.id = s.shared_with_id
       where s.list_id = '11111111-0000-4000-8000-000000000001') <> 1 then
    raise exception 'FALLO 3c: Ana no ve con quién la compartió';
  end if;
end $$;
select pg_temp.act_as('cccccccc-0000-4000-8000-00000000c3c3');
do $$ begin
  if exists (select 1 from public.lists where id = '11111111-0000-4000-8000-000000000001')
     or exists (select 1 from public.list_items where list_id = '11111111-0000-4000-8000-000000000001') then
    raise exception 'FALLO 3d: Caro ve una lista ajena';
  end if;
  raise notice 'OK 3 · los dos ven lo mismo';
end $$;

reset role;
delete from auth.users where email like '%@lists.test';
