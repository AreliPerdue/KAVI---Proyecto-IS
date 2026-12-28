-- T413 · Pruebas de RLS de Fitness Together (spec 14 §8, §9). Se corren contra Postgres (PGlite en local) con
-- todas las migraciones aplicadas. Cada bloque lanza excepción si una regla no se cumple. No deja datos.

delete from auth.users where email like '%@together.test';

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1','ana@together.test','{"username":"ana_tg","display_name":"Ana"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000b2','beto@together.test','{"username":"beto_tg","display_name":"Beto"}'),
  ('cccccccc-0000-4000-8000-0000000000c3','caro@together.test','{"username":"caro_tg","display_name":"Caro"}');

-- Ana y Beto son contactos; Caro no es contacto de nadie.
insert into public.connections (requester_id, addressee_id, status) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1','bbbbbbbb-0000-4000-8000-0000000000b2','accepted');

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
end $$;

set role authenticated;

-- ═══ 1. Ana crea un reto y no puede invitar a quien no es su contacto ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1','Moverse en enero','active_days','days',
        (now() at time zone 'utc')::date - 7);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3);
do $$ begin
  begin
    insert into public.challenge_participants (challenge_id, user_id, role, status, target)
    values ('d0000000-0000-4000-8000-000000000001','cccccccc-0000-4000-8000-0000000000c3','member','invited',3);
    raise exception 'FALLO 1: Ana invitó a Caro sin ser contactos';
  exception when insufficient_privilege then
    raise notice 'OK 1 · solo se invita a contactos';
  end;
end $$;
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',2);

-- ═══ 1b. Mientras nadie acepta, Ana puede cancelar (borrar) una invitación ═══
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-0000000000a1','Borrador','workouts','workouts',
        (now() at time zone 'utc')::date);
insert into public.challenge_participants (challenge_id, user_id, role, status)
values ('d0000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active'),
       ('d0000000-0000-4000-8000-000000000002','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited');
delete from public.challenges where id = 'd0000000-0000-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.challenges where id = 'd0000000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'FALLO 1b: no se pudo cancelar la invitación';
  end if;
  raise notice 'OK 1b · cancelar invitación';
end $$;

-- ═══ 2. Una invitada no puede auto-activarse como dueña ni meterse a un reto ajeno ═══
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  begin
    insert into public.challenge_participants (challenge_id, user_id, role, status)
    values ('d0000000-0000-4000-8000-000000000001','cccccccc-0000-4000-8000-0000000000c3','owner','active');
    raise exception 'FALLO 2: Caro se metió al reto de Ana';
  exception when insufficient_privilege then
    raise notice 'OK 2 · nadie se mete solo a un reto ajeno';
  end;
  if (select count(*) from public.challenges where id = 'd0000000-0000-4000-8000-000000000001') <> 0 then
    raise exception 'FALLO 2b: Caro ve el reto';
  end if;
end $$;

-- ═══ 3. Solo dos personas ═══
reset role;
do $$ begin
  begin
    insert into public.challenge_participants (challenge_id, user_id, role, status)
    values ('d0000000-0000-4000-8000-000000000001','cccccccc-0000-4000-8000-0000000000c3','member','invited');
    raise exception 'FALLO 3: entró una tercera persona';
  exception when raise_exception then
    if sqlerrm <> 'together_two_people' then raise; end if;
    raise notice 'OK 3 · tope de dos';
  end;
end $$;
set role authenticated;

-- ═══ 4. Beto ve la invitación, la acepta y no puede saltar estados ═══
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  if (select count(*) from public.challenges where id = 'd0000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'FALLO 4: Beto no ve el reto al que lo invitaron';
  end if;
  -- Beto no puede registrar mientras siga invitado.
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
            'walk',20,'manual','e0000000-0000-4000-8000-0000000000f0');
    raise exception 'FALLO 4b: un invitado registró';
  exception when insufficient_privilege then null;
  end;
  -- No puede cambiar la fila de Ana.
  update public.challenge_participants set target = 99
   where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'aaaaaaaa-0000-4000-8000-0000000000a1';
end $$;
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
do $$ begin
  if (select target from public.challenge_participants
       where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'aaaaaaaa-0000-4000-8000-0000000000a1') <> 3 then
    raise exception 'FALLO 4c: Beto cambió la meta de Ana';
  end if;
  if (select joined_at from public.challenge_participants
       where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2') is null then
    raise exception 'FALLO 4d: aceptar no fijó la fecha de unión';
  end if;
  begin
    update public.challenge_participants set status = 'invited'
     where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
    raise exception 'FALLO 4e: volvió a invitado';
  exception when raise_exception then
    if sqlerrm <> 'together_status' then raise; end if;
  end;
  raise notice 'OK 4 · invitación, aceptar y estados';
end $$;

-- ═══ 5. Check-ins: solo los propios, una vez por entreno, días cerrados ═══
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, minutes, source, source_id)
values ('f0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',
        (now() at time zone 'utc')::date,'gym',50,'kavi','e0000000-0000-4000-8000-000000000001');
do $$ begin
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
            'gym',50,'kavi','e0000000-0000-4000-8000-000000000001');
    raise exception 'FALLO 5: el mismo entreno contó dos veces';
  exception when unique_violation then null;
  end;
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1',(now() at time zone 'utc')::date,
            'walk',20,'manual','e0000000-0000-4000-8000-000000000002');
    raise exception 'FALLO 5b: Beto registró a nombre de Ana';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date - 5,
            'walk',20,'manual','e0000000-0000-4000-8000-000000000003');
    raise exception 'FALLO 5c: registró un día ya cerrado';
  exception when insufficient_privilege then null;
  end;
  -- T430b: los entrenos de otras apps entran con su propia fuente (se deshace para no mover las cuentas de abajo).
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
            'yoga',35,'health','e0000000-0000-4000-8000-0000000000e1');
    raise exception 'health_ok';
  exception when raise_exception then
    if sqlerrm <> 'health_ok' then raise; end if;
  end;
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
            'walk',20,'strava','e0000000-0000-4000-8000-0000000000e2');
    raise exception 'FALLO 5d: aceptó una fuente que no existe';
  exception when check_violation then null;
  end;
  raise notice 'OK 5 · check-ins';
end $$;

-- ═══ 6. Ana ve el check-in de Beto y reacciona; no a lo suyo; Caro no ve nada ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, minutes, source, source_id)
values ('f0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'walk',30,'manual','e0000000-0000-4000-8000-000000000004');
insert into public.checkin_reactions (checkin_id, user_id, reaction)
values ('f0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1','orgullo');
do $$ begin
  if (select count(*) from public.challenge_checkins where challenge_id = 'd0000000-0000-4000-8000-000000000001') <> 2 then
    raise exception 'FALLO 6: Ana no ve los dos check-ins';
  end if;
  begin
    insert into public.checkin_reactions (checkin_id, user_id, reaction)
    values ('f0000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-0000000000a1','bien');
    raise exception 'FALLO 6b: Ana reaccionó a su propio check-in';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.challenge_checkins) <> 0 or (select count(*) from public.checkin_reactions) <> 0
     or (select count(*) from public.challenge_participants) <> 0 then
    raise exception 'FALLO 6c: Caro ve datos de un reto ajeno';
  end if;
  raise notice 'OK 6 · reacciones y privacidad';
end $$;

-- ═══ 7. Pausar abre un tramo, seguir lo cierra; pausado no registra ═══
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'paused'
 where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
do $$ begin
  begin
    insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
            'walk',20,'manual','e0000000-0000-4000-8000-000000000005');
    raise exception 'FALLO 7: registró en pausa';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-000000000001' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
do $$ begin
  if (select count(*) from public.challenge_pauses
       where challenge_id = 'd0000000-0000-4000-8000-000000000001' and to_at is not null) <> 1 then
    raise exception 'FALLO 7b: la pausa no quedó como tramo cerrado';
  end if;
  begin
    insert into public.challenge_pauses (challenge_id, user_id)
    values ('d0000000-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-0000000000b2');
    raise exception 'FALLO 7c: el cliente escribió una pausa';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK 7 · pausas';
end $$;

-- ═══ 8. Beto no termina el reto de Ana; Ana sí, y no vuelve a empezar; nada se borra ═══
update public.challenges set status = 'ended' where id = 'd0000000-0000-4000-8000-000000000001';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select status from public.challenges where id = 'd0000000-0000-4000-8000-000000000001') <> 'active' then
    raise exception 'FALLO 8: Beto terminó el reto de Ana';
  end if;
  delete from public.challenges where id = 'd0000000-0000-4000-8000-000000000001';
  if (select count(*) from public.challenges where id = 'd0000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'FALLO 8b: se pudo borrar el reto';
  end if;
end $$;
update public.challenges set status = 'ended' where id = 'd0000000-0000-4000-8000-000000000001';
do $$ begin
  if (select ended_at from public.challenges where id = 'd0000000-0000-4000-8000-000000000001') is null then
    raise exception 'FALLO 8c: terminar no fijó la fecha';
  end if;
  begin
    update public.challenges set status = 'active' where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FALLO 8d: el reto terminado volvió a empezar';
  exception when raise_exception then
    if sqlerrm <> 'together_status' then raise; end if;
  end;
  if (select count(*) from public.challenge_checkins where challenge_id = 'd0000000-0000-4000-8000-000000000001') <> 2 then
    raise exception 'FALLO 8e: terminar borró check-ins';
  end if;
  raise notice 'OK 8 · terminar';
end $$;

-- ═══ 9. Juntos pide meta compartida y no admite VS ═══
do $$ begin
  begin
    insert into public.challenges (created_by, name, kind, unit, mode, vs, shared_target, starts_on)
    values ('aaaaaaaa-0000-4000-8000-0000000000a1','x','minutes','minutes','together',true,300,(now() at time zone 'utc')::date);
    raise exception 'FALLO 9: Juntos con VS';
  exception when check_violation then null;
  end;
  raise notice 'OK 9 · modos';
end $$;

-- ═══ 10. Misión del día (T418): un cambio al día por reto, para los dos, solo en retos con misión ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenges (id, created_by, name, kind, unit, game, starts_on)
values ('d0000000-0000-4000-8000-000000000010','aaaaaaaa-0000-4000-8000-0000000000a1','Misiones','active_days','days','mission',
        (now() at time zone 'utc')::date - 3);
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-0000000000a1','Sin juego','active_days','days',
        (now() at time zone 'utc')::date - 3);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-000000000010','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-000000000010','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3),
       ('d0000000-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
where challenge_id = 'd0000000-0000-4000-8000-000000000010' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
-- Beto cambia la misión de hoy.
insert into public.challenge_mission_swaps (challenge_id, day)
values ('d0000000-0000-4000-8000-000000000010', (now() at time zone 'utc')::date);
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select swapped_by from public.challenge_mission_swaps
      where challenge_id = 'd0000000-0000-4000-8000-000000000010') <> 'bbbbbbbb-0000-4000-8000-0000000000b2' then
    raise exception 'FALLO 10: Ana no ve el cambio de Beto';
  end if;
  -- Ya se cambió hoy: Ana no puede cambiarla otra vez.
  begin
    insert into public.challenge_mission_swaps (challenge_id, day)
    values ('d0000000-0000-4000-8000-000000000010', (now() at time zone 'utc')::date);
    raise exception 'FALLO 10b: dos cambios el mismo día';
  exception when unique_violation then null;
  end;
  -- Nadie firma por otra persona.
  begin
    insert into public.challenge_mission_swaps (challenge_id, day, swapped_by)
    values ('d0000000-0000-4000-8000-000000000010', (now() at time zone 'utc')::date - 1, 'bbbbbbbb-0000-4000-8000-0000000000b2');
    raise exception 'FALLO 10c: Ana cambió a nombre de Beto';
  exception when insufficient_privilege then null;
  end;
  -- Un reto sin Misión del día no guarda cambios.
  begin
    insert into public.challenge_mission_swaps (challenge_id, day)
    values ('d0000000-0000-4000-8000-000000000011', (now() at time zone 'utc')::date);
    raise exception 'FALLO 10d: cambio en un reto sin misión';
  exception when insufficient_privilege then null;
  end;
  -- Días cerrados, no.
  begin
    insert into public.challenge_mission_swaps (challenge_id, day)
    values ('d0000000-0000-4000-8000-000000000010', (now() at time zone 'utc')::date - 3);
    raise exception 'FALLO 10e: cambio en un día cerrado';
  exception when insufficient_privilege then null;
  end;
  -- El cambio del día no se deshace.
  delete from public.challenge_mission_swaps where challenge_id = 'd0000000-0000-4000-8000-000000000010';
  if (select count(*) from public.challenge_mission_swaps where challenge_id = 'd0000000-0000-4000-8000-000000000010') <> 1 then
    raise exception 'FALLO 10f: se borró el cambio';
  end if;
end $$;
-- Quien no está en el reto no ve nada.
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.challenge_mission_swaps) <> 0 then
    raise exception 'FALLO 10g: Caro ve cambios de un reto ajeno';
  end if;
  begin
    insert into public.challenge_mission_swaps (challenge_id, day)
    values ('d0000000-0000-4000-8000-000000000010', (now() at time zone 'utc')::date - 1);
    raise exception 'FALLO 10h: Caro cambió la misión de un reto ajeno';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK 10 · misión del día';
end $$;

-- ═══ 11. Bingo (T419): tableros de cada quien o compartido, casillas antes de empezar y marcas con check-in ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  begin
    insert into public.challenges (created_by, name, kind, unit, game, starts_on)
    values ('aaaaaaaa-0000-4000-8000-0000000000a1','x','active_days','days','bingo',(now() at time zone 'utc')::date);
    raise exception 'FALLO 11a: Bingo sin configuración';
  exception when check_violation then null;
  end;
end $$;
-- Reto B1: cada quien su tablero 3×3, gana con línea. Reto B2: compartido.
insert into public.challenges (id, created_by, name, kind, unit, game, bingo_size, bingo_win, bingo_shared, starts_on)
values ('d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1','Bingo propio','active_days','days','bingo',3,'line',false,
        (now() at time zone 'utc')::date - 1),
       ('d0000000-0000-4000-8000-0000000000b2','aaaaaaaa-0000-4000-8000-0000000000a1','Bingo juntas','active_days','days','bingo',3,'full',true,
        (now() at time zone 'utc')::date - 1);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-0000000000b1','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3),
       ('d0000000-0000-4000-8000-0000000000b2','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-0000000000b2','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
 where challenge_id in ('d0000000-0000-4000-8000-0000000000b1','d0000000-0000-4000-8000-0000000000b2')
   and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e0000000-0000-4000-8000-0000000000b9','d0000000-0000-4000-8000-0000000000b1','bbbbbbbb-0000-4000-8000-0000000000b2',
        (now() at time zone 'utc')::date,'walk','manual','f0000000-0000-4000-8000-0000000000b9');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e0000000-0000-4000-8000-0000000000a1','d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'yoga','manual','f0000000-0000-4000-8000-0000000000a1'),
       ('e0000000-0000-4000-8000-0000000000a2','d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'walk','manual','f0000000-0000-4000-8000-0000000000a2'),
       ('e0000000-0000-4000-8000-0000000000a3','d0000000-0000-4000-8000-0000000000b2','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'walk','manual','f0000000-0000-4000-8000-0000000000a3');
insert into public.bingo_boards (id, challenge_id, owner_id)
values ('b0000000-0000-4000-8000-0000000000a1','d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  begin
    insert into public.bingo_boards (challenge_id, owner_id)
    values ('d0000000-0000-4000-8000-0000000000b1','bbbbbbbb-0000-4000-8000-0000000000b2');
    raise exception 'FALLO 11b: Ana armó el tablero de Beto';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.bingo_boards (challenge_id, owner_id) values ('d0000000-0000-4000-8000-0000000000b1', null);
    raise exception 'FALLO 11c: tablero compartido en un Bingo de cada quien';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.bingo_boards (challenge_id, owner_id)
    values ('d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1');
    raise exception 'FALLO 11d: dos tableros para Ana';
  exception when unique_violation then null;
  end;
end $$;
insert into public.bingo_squares (board_id, position, activity_id)
select 'b0000000-0000-4000-8000-0000000000a1', p, case when p = 4 then null else 'walk_10' end from generate_series(0, 8) p;
do $$ begin
  begin
    insert into public.bingo_squares (board_id, position, activity_id) values ('b0000000-0000-4000-8000-0000000000a1', 9, 'yoga_15');
    raise exception 'FALLO 11e: casilla fuera del tablero';
  exception when raise_exception then if sqlerrm <> 'bingo_rules' then raise; end if;
  end;
  -- Antes de empezar, las casillas se cambian; la libre no.
  update public.bingo_squares set activity_id = 'yoga_15' where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0;
  begin
    update public.bingo_squares set activity_id = 'yoga_15' where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 4;
    raise exception 'FALLO 11f: se cambió la casilla libre';
  exception when raise_exception then if sqlerrm <> 'bingo_rules' then raise; end if;
  end;
  -- Con el check-in de Beto, no.
  begin
    update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000b9'
     where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0;
    raise exception 'FALLO 11g: Ana marcó con el check-in de Beto';
  exception when raise_exception then if sqlerrm <> 'bingo_checkin' then raise; end if;
  end;
  -- Con el suyo, sí: la base pone quién y cuándo, y el tablero empieza.
  update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a1', marked_by = 'bbbbbbbb-0000-4000-8000-0000000000b2'
   where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0;
  if (select marked_by from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0)
     <> 'aaaaaaaa-0000-4000-8000-0000000000a1'
     or (select started_at from public.bingo_boards where id = 'b0000000-0000-4000-8000-0000000000a1') is null then
    raise exception 'FALLO 11h: la marca no quedó a nombre de Ana o el tablero no empezó';
  end if;
  begin
    update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a1'
     where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 1;
    raise exception 'FALLO 11i: un check-in en dos casillas';
  exception when unique_violation then null;
  end;
  begin
    update public.bingo_squares set activity_id = 'stairs' where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 2;
    raise exception 'FALLO 11j: se cambió una casilla ya empezado';
  exception when raise_exception then if sqlerrm <> 'bingo_started' then raise; end if;
  end;
  -- Empezado, ya no se tira.
  delete from public.bingo_boards where id = 'b0000000-0000-4000-8000-0000000000a1';
  if (select count(*) from public.bingo_boards where id = 'b0000000-0000-4000-8000-0000000000a1') <> 1 then
    raise exception 'FALLO 11k: se borró un tablero empezado';
  end if;
  -- Las reglas del Bingo no cambian.
  begin
    update public.challenges set bingo_size = 5 where id = 'd0000000-0000-4000-8000-0000000000b1';
    raise exception 'FALLO 11l: cambió el tamaño del Bingo';
  exception when raise_exception then if sqlerrm <> 'together_rules' then raise; end if;
  end;
end $$;

-- Beto ve el tablero de Ana pero no lo mueve.
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.bingo_squares set checkin_id = null where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0;
do $$ begin
  if (select count(*) from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000a1') <> 9 then
    raise exception 'FALLO 11m: Beto no ve el tablero de Ana';
  end if;
  if (select checkin_id from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 0) is null then
    raise exception 'FALLO 11n: Beto desmarcó el tablero de Ana';
  end if;
end $$;

-- Compartido: Beto lo arma, Ana marca, y Beto no pisa ni quita la marca de Ana.
insert into public.bingo_boards (id, challenge_id, owner_id)
values ('b0000000-0000-4000-8000-0000000000b2','d0000000-0000-4000-8000-0000000000b2', null);
insert into public.bingo_squares (board_id, position, activity_id)
select 'b0000000-0000-4000-8000-0000000000b2', p, case when p = 4 then null else 'walk_20' end from generate_series(0, 8) p;
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e0000000-0000-4000-8000-0000000000b8','d0000000-0000-4000-8000-0000000000b2','bbbbbbbb-0000-4000-8000-0000000000b2',
        (now() at time zone 'utc')::date,'walk','manual','f0000000-0000-4000-8000-0000000000b8');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a3'
 where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 0;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  begin
    update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000b8'
     where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 0;
    raise exception 'FALLO 11o: Beto pisó la marca de Ana';
  exception when raise_exception then if sqlerrm <> 'bingo_rules' then raise; end if;
  end;
  begin
    update public.bingo_squares set checkin_id = null where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 0;
    raise exception 'FALLO 11p: Beto quitó la marca de Ana';
  exception when raise_exception then if sqlerrm <> 'bingo_rules' then raise; end if;
  end;
  update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000b8'
   where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 1;
  if (select marked_by from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 1)
     <> 'bbbbbbbb-0000-4000-8000-0000000000b2' then
    raise exception 'FALLO 11q: Beto no pudo marcar el compartido';
  end if;
end $$;

-- Si Ana borra el check-in, su marca se cae sola.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
delete from public.challenge_checkins where id = 'e0000000-0000-4000-8000-0000000000a3';
do $$ begin
  if (select checkin_id from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 0) is not null
     or (select marked_by from public.bingo_squares where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 0) is not null then
    raise exception 'FALLO 11r: la marca siguió sin su check-in';
  end if;
end $$;

-- Caro no ve tableros ajenos.
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.bingo_boards) + (select count(*) from public.bingo_squares) <> 0 then
    raise exception 'FALLO 11s: Caro ve un Bingo ajeno';
  end if;
  raise notice 'OK 11 · bingo';
end $$;

-- ═══ 12. Avisos (T420): los crea la base, cada quien ve y marca solo los suyos, y se respetan los silencios ═══
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  -- Las invitaciones (secciones 1, 10 y 11) y el reto que Ana terminó (sección 8) ya le avisaron a Beto.
  if (select count(*) from public.notifications where kind = 'invited') <> 4
     or (select count(*) from public.notifications where kind = 'ended') <> 1
     or (select actor_id from public.notifications where kind = 'ended') <> 'aaaaaaaa-0000-4000-8000-0000000000a1' then
    raise exception 'FALLO 12: a Beto no le llegaron sus invitaciones o el fin del reto';
  end if;
  if (select count(*) from public.notifications where recipient_id <> 'bbbbbbbb-0000-4000-8000-0000000000b2') <> 0 then
    raise exception 'FALLO 12b: Beto ve avisos de otra persona';
  end if;
  begin
    insert into public.notifications (recipient_id, actor_id, kind, challenge_id)
    values ('aaaaaaaa-0000-4000-8000-0000000000a1','bbbbbbbb-0000-4000-8000-0000000000b2','nudge','d0000000-0000-4000-8000-0000000000b1');
    raise exception 'FALLO 12c: el cliente escribió un aviso';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.together_notify('aaaaaaaa-0000-4000-8000-0000000000a1','bbbbbbbb-0000-4000-8000-0000000000b2','nudge',
                                   'd0000000-0000-4000-8000-0000000000b1', null, '{}'::jsonb);
    raise exception 'FALLO 12d: el cliente llamó a together_notify';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.notifications set kind = 'nudge' where kind = 'ended';
    raise exception 'FALLO 12e: se cambió algo más que la lectura';
  exception when insufficient_privilege then null;
  end;
  update public.notifications set read_at = now() where kind = 'invited';
  if (select count(*) from public.notifications where read_at is not null) <> 4 then
    raise exception 'FALLO 12f: Beto no pudo marcar como leídos';
  end if;
  delete from public.notifications where kind = 'ended';
  if (select count(*) from public.notifications where kind = 'ended') <> 0 then
    raise exception 'FALLO 12g: Beto no pudo borrar su aviso';
  end if;
end $$;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  -- Beto aceptó los cuatro retos de Ana.
  if (select count(*) from public.notifications where kind = 'accepted') <> 4 then
    raise exception 'FALLO 12h: a Ana no le avisaron que Beto aceptó';
  end if;
  update public.notifications set read_at = now() where recipient_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
  begin
    insert into public.together_settings (user_id) values ('bbbbbbbb-0000-4000-8000-0000000000b2');
    raise exception 'FALLO 12i: Ana escribió los ajustes de Beto';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Meta de la semana: un reto semanal de minutos en el que la meta de Beto es 30.
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-0000000000c1','aaaaaaaa-0000-4000-8000-0000000000a1','Minutos','minutes','minutes',
        (now() at time zone 'utc')::date - 1);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-0000000000c1','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',60),
       ('d0000000-0000-4000-8000-0000000000c1','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',30);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000c1' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
values ('d0000000-0000-4000-8000-0000000000c1','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
        'walk',20,'manual','f0000000-0000-4000-8000-0000000000c1');
insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
values ('d0000000-0000-4000-8000-0000000000c1','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
        'run',15,'manual','f0000000-0000-4000-8000-0000000000c2');
insert into public.challenge_checkins (challenge_id, user_id, day, activity_type, minutes, source, source_id)
values ('d0000000-0000-4000-8000-0000000000c1','bbbbbbbb-0000-4000-8000-0000000000b2',(now() at time zone 'utc')::date,
        'yoga',10,'manual','f0000000-0000-4000-8000-0000000000c3');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select count(*) from public.notifications where kind = 'pal_week_goal') <> 1 then
    raise exception 'FALLO 12j: el aviso de la meta de la semana no llegó una sola vez';
  end if;
end $$;

-- Bingo: Ana completa la primera fila de su tablero (la 0 ya estaba marcada) y Beto se entera una vez.
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e0000000-0000-4000-8000-0000000000a4','d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'run','manual','f0000000-0000-4000-8000-0000000000a4'),
       ('e0000000-0000-4000-8000-0000000000a5','d0000000-0000-4000-8000-0000000000b1','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'run','manual','f0000000-0000-4000-8000-0000000000a5');
update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a2'
 where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 1;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  if (select count(*) from public.notifications where kind = 'bingo_won') <> 0 then
    raise exception 'FALLO 12k: aviso de Bingo antes de completar';
  end if;
end $$;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a4'
 where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 2;
-- Una casilla más ya no es "completar" otra vez.
update public.bingo_squares set checkin_id = 'e0000000-0000-4000-8000-0000000000a5'
 where board_id = 'b0000000-0000-4000-8000-0000000000a1' and position = 3;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  if (select count(*) from public.notifications where kind = 'bingo_won'
       and actor_id = 'aaaaaaaa-0000-4000-8000-0000000000a1') <> 1 then
    raise exception 'FALLO 12l: el Bingo de Ana no le llegó a Beto una sola vez';
  end if;
end $$;

-- Compartido (lleno): Beto pone la última casilla y les llega a los dos.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
select ('e1000000-0000-4000-8000-00000000000' || p)::uuid, 'd0000000-0000-4000-8000-0000000000b2','aaaaaaaa-0000-4000-8000-0000000000a1',
       (now() at time zone 'utc')::date, 'walk', 'manual', ('f1000000-0000-4000-8000-00000000000' || p)::uuid
from generate_series(0, 7) p where p not in (1, 4);
update public.bingo_squares q set checkin_id = ('e1000000-0000-4000-8000-00000000000' || q.position)::uuid
 where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position not in (1, 4, 8);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e1000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-0000000000b2','bbbbbbbb-0000-4000-8000-0000000000b2',
        (now() at time zone 'utc')::date,'walk','manual','f1000000-0000-4000-8000-000000000008');
update public.bingo_squares set checkin_id = 'e1000000-0000-4000-8000-000000000008'
 where board_id = 'b0000000-0000-4000-8000-0000000000b2' and position = 8;
do $$ begin
  if (select count(*) from public.notifications where kind = 'bingo_won'
       and challenge_id = 'd0000000-0000-4000-8000-0000000000b2' and actor_id is null) <> 1 then
    raise exception 'FALLO 12l2: a Beto no le llegó el Bingo compartido';
  end if;
end $$;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select count(*) from public.notifications where kind = 'bingo_won'
       and challenge_id = 'd0000000-0000-4000-8000-0000000000b2' and actor_id = 'bbbbbbbb-0000-4000-8000-0000000000b2') <> 1 then
    raise exception 'FALLO 12l3: a Ana no le llegó el Bingo compartido';
  end if;
end $$;

-- Silencios: Beto silencia el reto de minutos y Ana, a Beto. Ya no se avisan nada… salvo una invitación.
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
insert into public.together_settings (muted_challenges) values ('{d0000000-0000-4000-8000-0000000000c1}');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.together_settings (muted_pals) values ('{bbbbbbbb-0000-4000-8000-0000000000b2}');
update public.challenges set status = 'ended' where id = 'd0000000-0000-4000-8000-0000000000c1';
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-0000000000c2','aaaaaaaa-0000-4000-8000-0000000000a1','Días','active_days','days',
        (now() at time zone 'utc')::date);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-0000000000c2','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-0000000000c2','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3);
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000c2' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
update public.challenge_participants set status = 'left'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000c2' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
do $$ begin
  if (select count(*) from public.notifications where challenge_id = 'd0000000-0000-4000-8000-0000000000c1' and kind = 'ended') <> 0 then
    raise exception 'FALLO 12m: llegó el aviso de un reto silenciado';
  end if;
  if (select count(*) from public.notifications where challenge_id = 'd0000000-0000-4000-8000-0000000000c2' and kind = 'invited') <> 1 then
    raise exception 'FALLO 12n: la invitación no llegó';
  end if;
  begin
    update public.together_settings set user_id = 'aaaaaaaa-0000-4000-8000-0000000000a1';
    raise exception 'FALLO 12o: Beto se pasó los ajustes a Ana';
  exception when insufficient_privilege or unique_violation then null;
  end;
  if (select count(*) from public.together_settings) <> 1 then
    raise exception 'FALLO 12p: Beto ve ajustes ajenos';
  end if;
end $$;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select count(*) from public.notifications where challenge_id = 'd0000000-0000-4000-8000-0000000000c2') <> 0 then
    raise exception 'FALLO 12q: con Beto silenciado, a Ana le avisaron que aceptó o se fue';
  end if;
end $$;

-- Caro no ve avisos ajenos.
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.notifications) + (select count(*) from public.together_settings) <> 0 then
    raise exception 'FALLO 12r: Caro ve avisos o ajustes ajenos';
  end if;
  raise notice 'OK 12 · avisos';
end $$;

-- ═══ 13. Reacciones y empujoncitos (T421) ═══
-- Un reto nuevo de Ana con Beto; Ana deja de silenciar a Beto.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
update public.together_settings set muted_pals = '{}';
insert into public.challenges (id, created_by, name, kind, unit, starts_on)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','Ánimo','active_days','days',
        (now() at time zone 'utc')::date - 1),
       ('d0000000-0000-4000-8000-0000000000d2','aaaaaaaa-0000-4000-8000-0000000000a1','Sin aceptar','active_days','days',
        (now() at time zone 'utc')::date);
insert into public.challenge_participants (challenge_id, user_id, role, status, target)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3),
       ('d0000000-0000-4000-8000-0000000000d2','aaaaaaaa-0000-4000-8000-0000000000a1','owner','active',3),
       ('d0000000-0000-4000-8000-0000000000d2','bbbbbbbb-0000-4000-8000-0000000000b2','member','invited',3);
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e2000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-0000000000d2','aaaaaaaa-0000-4000-8000-0000000000a1',
        (now() at time zone 'utc')::date,'walk','manual','f2000000-0000-4000-8000-000000000002');
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000d1' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
insert into public.challenge_checkins (id, challenge_id, user_id, day, activity_type, source, source_id)
values ('e2000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2',
        (now() at time zone 'utc')::date,'run','manual','f2000000-0000-4000-8000-000000000001');
do $$ begin
  -- Beto sigue invitado en el otro reto: todavía no reacciona ahí.
  begin
    insert into public.checkin_reactions (checkin_id, user_id, reaction)
    values ('e2000000-0000-4000-8000-000000000002','bbbbbbbb-0000-4000-8000-0000000000b2','bien');
    raise exception 'FALLO 13a: Beto reaccionó en un reto que no ha aceptado';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Ana reacciona, cambia de reacción, la quita y la vuelve a poner: a Beto le llega un solo aviso con la última.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.checkin_reactions (checkin_id, user_id, reaction)
values ('e2000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1','bien');
update public.checkin_reactions set reaction = 'vamos' where checkin_id = 'e2000000-0000-4000-8000-000000000001';
delete from public.checkin_reactions where checkin_id = 'e2000000-0000-4000-8000-000000000001';
insert into public.checkin_reactions (checkin_id, user_id, reaction)
values ('e2000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-0000000000a1','choca')
on conflict (checkin_id, user_id) do update set reaction = excluded.reaction;
do $$ begin
  begin
    update public.checkin_reactions set checkin_id = 'e2000000-0000-4000-8000-000000000002'
     where checkin_id = 'e2000000-0000-4000-8000-000000000001';
    raise exception 'FALLO 13b: Ana pasó su reacción a su propio check-in';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  if (select count(*) from public.notifications where kind = 'reaction'
       and checkin_id = 'e2000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'FALLO 13c: a Beto no le llegó un solo aviso de reacción';
  end if;
  if (select payload->>'reaction' from public.notifications where kind = 'reaction'
       and checkin_id = 'e2000000-0000-4000-8000-000000000001') <> 'choca' then
    raise exception 'FALLO 13d: el aviso no trae la última reacción';
  end if;
  -- La de la sección 6 (Ana a Beto en el primer reto) también avisó.
  if (select count(*) from public.notifications where kind = 'reaction'
       and checkin_id = 'f0000000-0000-4000-8000-000000000001' and payload->>'reaction' = 'orgullo') <> 1 then
    raise exception 'FALLO 13e: la primera reacción no avisó';
  end if;
end $$;

-- Empujoncitos: a un pal en pausa no; a sí misma ni a quien no está, tampoco.
update public.challenge_participants set status = 'paused'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000d1' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  begin
    insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
    values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','tu_puedes');
    raise exception 'FALLO 13f: Ana le mandó un empujoncito a Beto en pausa';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
    values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','tu_puedes');
    raise exception 'FALLO 13g: Ana se mandó un empujoncito';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
    values ('d0000000-0000-4000-8000-0000000000d1','cccccccc-0000-4000-8000-0000000000c3','tu_puedes');
    raise exception 'FALLO 13h: Ana le mandó un empujoncito a Caro';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_nudges (challenge_id, sender_id, recipient_id, phrase)
    values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','aaaaaaaa-0000-4000-8000-0000000000a1','racha');
    raise exception 'FALLO 13i: Ana mandó un empujoncito a nombre de Beto';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
update public.challenge_participants set status = 'active'
 where challenge_id = 'd0000000-0000-4000-8000-0000000000d1' and user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';

-- Tres al día; el cuarto lo rechaza la base, aunque se invente otra hora o borre los anteriores.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','tu_puedes');
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','movimiento');
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','racha');
delete from public.challenge_nudges;
do $$ begin
  if (select count(*) from public.challenge_nudges) <> 3 then
    raise exception 'FALLO 13j: Ana no ve sus 3 empujoncitos (o los pudo borrar)';
  end if;
  begin
    insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
    values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','tu_puedes');
    raise exception 'FALLO 13k: pasó el cuarto empujoncito';
  exception when raise_exception then
    if sqlerrm <> 'together_nudge_limit' then raise; end if;
  end;
  begin
    insert into public.challenge_nudges (challenge_id, recipient_id, phrase, created_at)
    values ('d0000000-0000-4000-8000-0000000000d1','bbbbbbbb-0000-4000-8000-0000000000b2','tu_puedes', now() - interval '3 days');
    raise exception 'FALLO 13l: con otra hora pasó el cuarto empujoncito';
  exception when raise_exception then null;
  end;
  begin
    update public.challenge_nudges set created_at = now() - interval '3 days';
    if (select count(*) from public.challenge_nudges where created_at < now() - interval '1 day') <> 0 then
      raise exception 'FALLO 13m: Ana cambió la hora de un empujoncito';
    end if;
  exception when insufficient_privilege then null;
  end;
end $$;

-- Beto ve los tres avisos pero no la tabla de Ana; luego apaga los empujoncitos y el de Ana ya no le llega.
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
do $$ begin
  if (select count(*) from public.notifications where kind = 'nudge') <> 3 then
    raise exception 'FALLO 13n: a Beto no le llegaron los 3 empujoncitos';
  end if;
  if (select count(*) from public.notifications where kind = 'nudge' and payload->>'phrase' = 'racha') <> 1 then
    raise exception 'FALLO 13o: el aviso no trae la frase';
  end if;
  if (select count(*) from public.challenge_nudges) <> 0 then
    raise exception 'FALLO 13p: Beto ve los empujoncitos que mandó Ana';
  end if;
end $$;
update public.together_settings set nudges = false;
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','tu_puedes');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
update public.together_settings set nudges = false;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','movimiento');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  -- El primero llegó (Ana aún los tenía prendidos); el segundo ya no.
  if (select count(*) from public.notifications where kind = 'nudge') <> 1 then
    raise exception 'FALLO 13q: con los empujoncitos apagados, le llegó uno a Ana';
  end if;
  -- Una reacción sí llega aunque los empujoncitos estén apagados.
  if (select count(*) from public.notifications where kind = 'reaction') <> 0 then
    raise exception 'FALLO 13r: Ana tiene una reacción que nadie le dejó';
  end if;
end $$;

-- Caro no ve nada de esto.
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.challenge_nudges) + (select count(*) from public.checkin_reactions) <> 0 then
    raise exception 'FALLO 13s: Caro ve empujoncitos o reacciones ajenos';
  end if;
  raise notice 'OK 13 · reacciones y empujoncitos';
end $$;

-- ═══ 14. Teléfonos para el push (T422) ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
select public.register_push_token('ExponentPushToken[ana-telefono-1]', 'android', 'es');
-- Volver a registrarlo solo lo refresca.
select public.register_push_token('ExponentPushToken[ana-telefono-1]', 'android', 'en');
do $$ begin
  if (select count(*) from public.push_tokens) <> 1 or (select locale from public.push_tokens) <> 'en' then
    raise exception 'FALLO 14a: el token de Ana no quedó una vez y con su idioma';
  end if;
  begin
    insert into public.push_tokens (token, user_id, platform)
    values ('ExponentPushToken[colado-12345]', 'bbbbbbbb-0000-4000-8000-0000000000b2', 'android');
    raise exception 'FALLO 14b: Ana escribió un token directo en la tabla';
  exception when insufficient_privilege then null;
  end;
  update public.push_tokens set user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2';
  if (select count(*) from public.push_tokens where user_id = 'aaaaaaaa-0000-4000-8000-0000000000a1') <> 1 then
    raise exception 'FALLO 14c: Ana le pasó su token a Beto';
  end if;
end $$;
-- Con un teléfono registrado, los avisos se siguen creando (sin pg_net no se llama a nadie).
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-0000000000b2');
insert into public.challenge_nudges (challenge_id, recipient_id, phrase)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','racha');
do $$ begin
  if (select count(*) from public.push_tokens) <> 0 then
    raise exception 'FALLO 14d: Beto ve el teléfono de Ana';
  end if;
  delete from public.push_tokens;
end $$;
-- El mismo teléfono pasa a la cuenta de Beto.
select public.register_push_token('ExponentPushToken[ana-telefono-1]', 'android', 'es');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  if (select count(*) from public.push_tokens) <> 0 then
    raise exception 'FALLO 14e: el teléfono sigue con Ana después de entrar Beto';
  end if;
  -- Más de 10 teléfonos: se quedan los 10 más recientes.
  for i in 1..11 loop
    perform public.register_push_token('ExponentPushToken[ana-' || lpad(i::text, 6, '0') || ']', 'android', 'es');
  end loop;
  if (select count(*) from public.push_tokens) <> 10 then
    raise exception 'FALLO 14f: Ana tiene más de 10 teléfonos';
  end if;
  delete from public.push_tokens where token = (select min(token) from public.push_tokens);
  if (select count(*) from public.push_tokens) <> 9 then
    raise exception 'FALLO 14g: Ana no pudo borrar su teléfono';
  end if;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform public.register_push_token('ExponentPushToken[anonimo-1234]', 'android', 'es');
    raise exception 'FALLO 14h: sin sesión se registró un teléfono';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated;
select pg_temp.act_as('cccccccc-0000-4000-8000-0000000000c3');
do $$ begin
  if (select count(*) from public.push_tokens) <> 0 then
    raise exception 'FALLO 14i: Caro ve teléfonos ajenos';
  end if;
  raise notice 'OK 14 · teléfonos para el push';
end $$;

-- ═══ 15. Revisión de cada hora (T423): la bitácora es solo de la función y el fin por fecha avisa a los dos ═══
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-0000000000a1');
do $$ begin
  begin
    perform 1 from public.together_notices_sent;
    raise exception 'FALLO 15a: Ana lee la bitácora de avisos';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.together_notices_sent (challenge_id, user_id, key)
    values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','streak-d-10');
    raise exception 'FALLO 15b: Ana se anotó un hito para no recibirlo';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role service_role;
select pg_temp.act_as(null);
insert into public.together_notices_sent (challenge_id, user_id, key)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','streak-d-10')
on conflict do nothing;
insert into public.together_notices_sent (challenge_id, user_id, key)
values ('d0000000-0000-4000-8000-0000000000d1','aaaaaaaa-0000-4000-8000-0000000000a1','streak-d-10')
on conflict do nothing;
-- La función termina el reto sin sesión: nadie es el actor y el aviso dice que llegó a su fecha.
update public.challenges set status = 'ended' where id = 'd0000000-0000-4000-8000-0000000000d1';
do $$ begin
  if (select count(*) from public.together_notices_sent) <> 1 then
    raise exception 'FALLO 15c: la bitácora repitió un aviso';
  end if;
  if (select count(*) from public.notifications
      where challenge_id = 'd0000000-0000-4000-8000-0000000000d1' and kind = 'ended'
        and actor_id is null and payload = '{"auto": true}'::jsonb) < 2 then
    raise exception 'FALLO 15d: el fin por fecha no avisó a los dos';
  end if;
  -- La función también crea avisos con la misma regla de siempre.
  perform public.together_notify('aaaaaaaa-0000-4000-8000-0000000000a1', 'bbbbbbbb-0000-4000-8000-0000000000b2', 'streak',
    'd0000000-0000-4000-8000-0000000000d1', null, '{"weeks": 4, "milestone": true}'::jsonb);
  if not exists (select 1 from public.notifications where kind = 'streak' and payload ->> 'weeks' = '4') then
    raise exception 'FALLO 15e: la función no pudo avisar la racha';
  end if;
  raise notice 'OK 15 · revisión de cada hora';
end $$;

reset role;
delete from auth.users where email like '%@together.test';
