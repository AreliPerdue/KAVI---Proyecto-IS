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

reset role;
delete from auth.users where email like '%@together.test';
