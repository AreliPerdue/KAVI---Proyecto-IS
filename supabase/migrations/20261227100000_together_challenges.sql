-- T413 · Spec 14 §8 — Fitness Together: retos de dos, sus participantes, pausas, check-ins y reacciones.
--
-- Regla de privacidad (RF-TG11): los entrenos siguen siendo solo de su dueño. Lo que ve el pal es el
-- check-in, un resumen sin series ni pesos. `source_id` guarda el id del entreno (o del movimiento a mano)
-- para no contar doble, pero no es una llave hacia `workouts`: no abre ningún acceso a esa tabla.

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text check (char_length(description) <= 500),
  kind text not null check (kind in ('active_days', 'workouts', 'minutes', 'reps', 'custom')),
  unit text not null check (unit in ('days', 'workouts', 'minutes', 'reps')),
  cadence text not null default 'week' check (cadence in ('week', 'total')),
  mode text not null default 'personal' check (mode in ('personal', 'together')),
  vs boolean not null default false,
  game text not null default 'none' check (game in ('none', 'mission', 'bingo')),
  shared_target numeric check (shared_target > 0),
  exercise_ids uuid[] not null default '{}',
  starts_on date not null,
  ends_on date,
  status text not null default 'active' check (status in ('active', 'ended')),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  -- Juntos suma hacia una meta compartida; el VS compara porcentajes de metas personales (RF-TG6).
  check (mode = 'personal' or (shared_target is not null and not vs)),
  check (kind <> 'reps' or unit = 'reps')
);

create table public.challenge_participants (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'invited' check (status in ('invited', 'active', 'paused', 'left', 'declined')),
  target numeric check (target > 0),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create index idx_challenge_participants_user on public.challenge_participants (user_id);

-- Las pausas se guardan como tramos: la racha juntos se congela en las semanas pausadas (RF-TG8, RF-TG16).
-- Las escribe solo el trigger de abajo.
create table public.challenge_pauses (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_at timestamptz not null default now(),
  to_at timestamptz,
  check (to_at is null or to_at >= from_at)
);

create index idx_challenge_pauses_challenge on public.challenge_pauses (challenge_id);

create table public.challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  activity_type text not null check (char_length(activity_type) between 1 and 40),
  minutes int check (minutes between 0 and 1440),
  reps int check (reps between 0 and 100000),
  note text check (char_length(note) <= 280),
  source text not null check (source in ('kavi', 'manual', 'route')),
  source_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- RF-TG12: un mismo entreno o movimiento cuenta una sola vez en cada reto.
  unique (challenge_id, source_id)
);

create index idx_challenge_checkins_challenge_day on public.challenge_checkins (challenge_id, day);
create index idx_challenge_checkins_user_day on public.challenge_checkins (user_id, day);

create table public.checkin_reactions (
  checkin_id uuid not null references public.challenge_checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null check (reaction in ('bien', 'orgullo', 'vamos', 'choca')),
  created_at timestamptz not null default now(),
  primary key (checkin_id, user_id)
);

-- ── Ayudantes (security definer para que las políticas no se consulten a sí mismas) ──

/** ¿La persona en sesión participa en el reto? Quien rechazó la invitación ya no lo ve. */
create or replace function public.is_challenge_member(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.challenge_participants p
    where p.challenge_id = cid and p.user_id = auth.uid() and p.status <> 'declined'
  );
$$;

/** ¿Alguien además de quien lo creó llegó a entrar al reto? */
create or replace function public.challenge_has_joined_pal(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.challenge_participants p
    join public.challenges c on c.id = p.challenge_id
    where p.challenge_id = cid and p.user_id <> c.created_by and p.joined_at is not null
  );
$$;

create or replace function public.challenge_creator(cid uuid)
returns uuid language sql security definer stable set search_path = public as $$
  select created_by from public.challenges where id = cid;
$$;

/**
 * ¿Puede la persona en sesión registrar o corregir un check-in de ese día? Tiene que estar activa en un reto
 * activo y el día dentro de sus fechas. La app limita la corrección a "hasta el día siguiente" en la zona de
 * cada quien (RF-TG13); aquí, sin conocer la zona, se deja un margen de dos días hacia atrás y uno adelante.
 */
create or replace function public.can_check_in(cid uuid, d date)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.challenges c
    join public.challenge_participants p on p.challenge_id = c.id and p.user_id = auth.uid()
    where c.id = cid
      and c.status = 'active'
      and p.status = 'active'
      and d >= c.starts_on
      and (c.ends_on is null or d <= c.ends_on)
      and d between (now() at time zone 'utc')::date - 2 and (now() at time zone 'utc')::date + 1
  );
$$;

create or replace function public.checkin_challenge(chk uuid)
returns uuid language sql security definer stable set search_path = public as $$
  select challenge_id from public.challenge_checkins where id = chk;
$$;

create or replace function public.checkin_owner(chk uuid)
returns uuid language sql security definer stable set search_path = public as $$
  select user_id from public.challenge_checkins where id = chk;
$$;

revoke all on function public.is_challenge_member(uuid) from public;
revoke all on function public.challenge_creator(uuid) from public;
revoke all on function public.challenge_has_joined_pal(uuid) from public;
grant execute on function public.challenge_has_joined_pal(uuid) to authenticated;
revoke all on function public.can_check_in(uuid, date) from public;
revoke all on function public.checkin_challenge(uuid) from public;
revoke all on function public.checkin_owner(uuid) from public;
grant execute on function public.is_challenge_member(uuid) to authenticated;
grant execute on function public.challenge_creator(uuid) to authenticated;
grant execute on function public.can_check_in(uuid, date) to authenticated;
grant execute on function public.checkin_challenge(uuid) to authenticated;
grant execute on function public.checkin_owner(uuid) to authenticated;

-- ── RLS ──

alter table public.challenges enable row level security;
alter table public.challenge_participants enable row level security;
alter table public.challenge_pauses enable row level security;
alter table public.challenge_checkins enable row level security;
alter table public.checkin_reactions enable row level security;

create policy "challenges_select_member" on public.challenges
  for select to authenticated
  using (created_by = auth.uid() or public.is_challenge_member(id));
create policy "challenges_insert_own" on public.challenges
  for insert to authenticated
  with check (created_by = auth.uid() and status = 'active');
-- Solo quien lo creó lo edita o lo termina (terminar no borra nada, RF-TG8).
create policy "challenges_update_creator" on public.challenges
  for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
-- Borrar solo sirve para cancelar una invitación que nadie aceptó: con el pal dentro ya no se borra.
create policy "challenges_delete_unjoined" on public.challenges
  for delete to authenticated
  using (created_by = auth.uid() and not public.challenge_has_joined_pal(id));

create policy "challenge_participants_select_member" on public.challenge_participants
  for select to authenticated
  using (public.is_challenge_member(challenge_id) or public.challenge_creator(challenge_id) = auth.uid());
-- Quien crea el reto se agrega a sí misma como dueña e invita a un contacto aceptado (RF-TG2).
create policy "challenge_participants_insert_creator" on public.challenge_participants
  for insert to authenticated
  with check (
    public.challenge_creator(challenge_id) = auth.uid()
    and (
      (user_id = auth.uid() and role = 'owner' and status = 'active')
      or (user_id <> auth.uid() and role = 'member' and status = 'invited' and public.are_connected(auth.uid(), user_id))
    )
  );
-- Cada quien cambia solo su fila: aceptar, rechazar, pausar, seguir, salir o su meta.
create policy "challenge_participants_update_own" on public.challenge_participants
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "challenge_pauses_select_member" on public.challenge_pauses
  for select to authenticated
  using (public.is_challenge_member(challenge_id));

create policy "challenge_checkins_select_member" on public.challenge_checkins
  for select to authenticated
  using (public.is_challenge_member(challenge_id));
create policy "challenge_checkins_insert_own" on public.challenge_checkins
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_check_in(challenge_id, day));
create policy "challenge_checkins_update_own" on public.challenge_checkins
  for update to authenticated
  using (user_id = auth.uid() and public.can_check_in(challenge_id, day))
  with check (user_id = auth.uid() and public.can_check_in(challenge_id, day));
create policy "challenge_checkins_delete_own" on public.challenge_checkins
  for delete to authenticated
  using (user_id = auth.uid() and public.can_check_in(challenge_id, day));

create policy "checkin_reactions_select_member" on public.checkin_reactions
  for select to authenticated
  using (public.is_challenge_member(public.checkin_challenge(checkin_id)));
-- Se reacciona a lo del pal, no a lo propio (RF-TG23).
create policy "checkin_reactions_insert_own" on public.checkin_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_challenge_member(public.checkin_challenge(checkin_id))
    and public.checkin_owner(checkin_id) <> auth.uid()
  );
create policy "checkin_reactions_update_own" on public.checkin_reactions
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "checkin_reactions_delete_own" on public.checkin_reactions
  for delete to authenticated
  using (user_id = auth.uid());

-- ── Reglas que no caben en una política ──

/**
 * Por ahora los retos son de dos personas (RF-TG3). Va después de insertar para que la RLS rechace primero a quien
 * no tiene nada que hacer en el reto, sin contarle cuántas personas hay.
 */
create or replace function public.challenge_two_people()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.challenge_participants where challenge_id = new.challenge_id) > 2 then
    raise exception 'together_two_people' using errcode = 'P0001', hint = 'together_two_people';
  end if;
  return null;
end $$;

create trigger challenge_participants_two_people
  after insert on public.challenge_participants
  for each row execute function public.challenge_two_people();

/**
 * Cambios de estado válidos para la propia fila, la fecha de unión y los tramos de pausa.
 * invitada → activa | rechazó · activa ⇄ pausada · activa | pausada → salió. Salir y rechazar no tienen vuelta.
 */
create or replace function public.challenge_participant_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role <> old.role or new.challenge_id <> old.challenge_id then
    raise exception 'together_status' using errcode = 'P0001', hint = 'together_status';
  end if;
  if new.status <> old.status then
    if not (
      (old.status = 'invited' and new.status in ('active', 'declined'))
      or (old.status = 'active' and new.status in ('paused', 'left'))
      or (old.status = 'paused' and new.status in ('active', 'left'))
    ) then
      raise exception 'together_status' using errcode = 'P0001', hint = 'together_status';
    end if;
    if new.status = 'active' and new.joined_at is null then
      new.joined_at := now();
    end if;
    if new.status = 'paused' then
      insert into public.challenge_pauses (challenge_id, user_id) values (new.challenge_id, new.user_id);
    end if;
    if old.status = 'paused' then
      update public.challenge_pauses set to_at = now()
       where challenge_id = new.challenge_id and user_id = new.user_id and to_at is null;
    end if;
  end if;
  return new;
end $$;

create trigger challenge_participants_status
  before update on public.challenge_participants
  for each row execute function public.challenge_participant_status();

/** La dueña entra activa desde que crea el reto. */
create or replace function public.challenge_participant_joined()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'active' and new.joined_at is null then
    new.joined_at := now();
  end if;
  return new;
end $$;

create trigger challenge_participants_joined
  before insert on public.challenge_participants
  for each row execute function public.challenge_participant_joined();

/** Terminar fija la fecha; un reto terminado no vuelve a empezar. Lo que define al reto no cambia después. */
create or replace function public.challenge_update_rules()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.status = 'ended' and new.status <> 'ended' then
    raise exception 'together_status' using errcode = 'P0001', hint = 'together_status';
  end if;
  if new.status = 'ended' and old.status <> 'ended' then
    new.ended_at := now();
  end if;
  if new.kind <> old.kind or new.unit <> old.unit or new.cadence <> old.cadence or new.mode <> old.mode
     or new.vs <> old.vs or new.game <> old.game or new.created_by <> old.created_by then
    raise exception 'together_rules' using errcode = 'P0001', hint = 'together_rules';
  end if;
  return new;
end $$;

create trigger challenges_update_rules
  before update on public.challenges
  for each row execute function public.challenge_update_rules();

create or replace function public.challenge_checkin_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger challenge_checkins_touch
  before update on public.challenge_checkins
  for each row execute function public.challenge_checkin_touch();

-- Realtime: el avance del pal se ve sin recargar (la RLS de arriba decide quién recibe qué).
do $$
declare t text;
begin
  foreach t in array array['challenges', 'challenge_participants', 'challenge_checkins', 'checkin_reactions']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;
