-- T420 · Avisos de Fitness Together dentro de la app (spec 14, RF-TG25, RF-TG27, RF-TG28).
--
-- Quien crea los avisos es la base (RF-TG27): triggers `security definer` que reaccionan a lo que ya pasó
-- (una invitación, aceptar, salir, terminar, cumplir la meta de la semana, completar el Bingo) y verifican que el
-- destinatario siga en el reto y no lo haya silenciado. El cliente no tiene política para insertar avisos: nunca
-- escribe uno para otra persona. Las horas de silencio no impiden guardar el aviso en la lista; solo deciden si
-- suena (push, T422), por eso viven aquí pero se usan allá.

create table public.together_settings (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  -- Silenciar a un pal o un reto sin salirse (RF-TG28).
  muted_pals uuid[] not null default '{}',
  muted_challenges uuid[] not null default '{}',
  nudges boolean not null default true,
  quiet_start time not null default '22:00',
  quiet_end time not null default '08:00',
  time_zone text not null default 'America/Mexico_City' check (char_length(time_zone) between 1 and 64),
  updated_at timestamptz not null default now()
);

alter table public.together_settings enable row level security;

create policy "together_settings_select_own" on public.together_settings
  for select to authenticated using (user_id = auth.uid());
create policy "together_settings_insert_own" on public.together_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy "together_settings_update_own" on public.together_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in (
    'invited', 'accepted', 'left', 'ended', 'pal_week_goal', 'bingo_won', 'reaction', 'nudge', 'streak', 'ending_soon'
  )),
  challenge_id uuid references public.challenges(id) on delete cascade,
  checkin_id uuid references public.challenge_checkins(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  -- Cuándo salió como push (T422); en la lista no cambia nada.
  pushed_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_recipient on public.notifications (recipient_id, created_at desc);

alter table public.notifications enable row level security;

create policy "notifications_select_own" on public.notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "notifications_delete_own" on public.notifications
  for delete to authenticated using (recipient_id = auth.uid());

-- De un aviso propio solo se marca si ya se leyó.
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

/**
 * Crea un aviso si corresponde: nunca a quien lo provocó, solo a quien sigue en el reto, y respetando lo que esa
 * persona silenció (una invitación siempre llega: es la única forma de enterarse de ella).
 */
create or replace function public.together_notify(
  p_recipient uuid, p_actor uuid, p_kind text, p_challenge uuid, p_checkin uuid default null, p_payload jsonb default '{}'::jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare ajustes public.together_settings;
begin
  if p_recipient is null or p_recipient = p_actor then
    return;
  end if;
  if not exists (
    select 1 from public.challenge_participants
    where challenge_id = p_challenge and user_id = p_recipient and status not in ('declined', 'left')
  ) then
    return;
  end if;
  select * into ajustes from public.together_settings where user_id = p_recipient;
  if found and p_kind <> 'invited'
     and (coalesce(p_actor = any(ajustes.muted_pals), false) or p_challenge = any(ajustes.muted_challenges)) then
    return;
  end if;
  insert into public.notifications (recipient_id, actor_id, kind, challenge_id, checkin_id, payload)
  values (p_recipient, p_actor, p_kind, p_challenge, p_checkin, coalesce(p_payload, '{}'::jsonb));
end $$;

revoke all on function public.together_notify(uuid, uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;

-- ── Invitación, aceptar y salir ──────────────────────────────────────────────────────────────────

create or replace function public.together_notify_participants()
returns trigger language plpgsql security definer set search_path = public as $$
declare otro record;
begin
  if tg_op = 'INSERT' then
    if new.status = 'invited' then
      perform public.together_notify(new.user_id, public.challenge_creator(new.challenge_id), 'invited', new.challenge_id);
    end if;
    return new;
  end if;
  if old.status = 'invited' and new.status = 'active' then
    for otro in select user_id from public.challenge_participants where challenge_id = new.challenge_id and user_id <> new.user_id loop
      perform public.together_notify(otro.user_id, new.user_id, 'accepted', new.challenge_id);
    end loop;
  elsif old.status <> 'left' and new.status = 'left' then
    for otro in select user_id from public.challenge_participants where challenge_id = new.challenge_id and user_id <> new.user_id loop
      perform public.together_notify(otro.user_id, new.user_id, 'left', new.challenge_id);
    end loop;
  end if;
  return new;
end $$;

create trigger challenge_participants_notify
  after insert or update of status on public.challenge_participants
  for each row execute function public.together_notify_participants();

-- ── Reto terminado ───────────────────────────────────────────────────────────────────────────────

create or replace function public.together_notify_ended()
returns trigger language plpgsql security definer set search_path = public as $$
declare otro record;
begin
  if old.status = 'active' and new.status = 'ended' then
    for otro in select user_id from public.challenge_participants where challenge_id = new.id loop
      perform public.together_notify(otro.user_id, coalesce(auth.uid(), new.created_by), 'ended', new.id);
    end loop;
  end if;
  return new;
end $$;

create trigger challenges_notify_ended
  after update of status on public.challenges
  for each row execute function public.together_notify_ended();

-- ── Meta de la semana cumplida ───────────────────────────────────────────────────────────────────

/** Lo hecho por una persona en la semana (lunes a domingo) de ese día, en la unidad del reto. */
create or replace function public.together_week_value(p_challenge uuid, p_user uuid, p_day date, p_unit text, p_skip uuid)
returns numeric language sql security definer stable set search_path = public as $$
  select case p_unit
    when 'days' then count(distinct c.day)::numeric
    when 'workouts' then count(*)::numeric
    when 'minutes' then coalesce(sum(c.minutes), 0)::numeric
    else coalesce(sum(c.reps), 0)::numeric
  end
  from public.challenge_checkins c
  where c.challenge_id = p_challenge and c.user_id = p_user
    and c.day between date_trunc('week', p_day::timestamp)::date and date_trunc('week', p_day::timestamp)::date + 6
    and (p_skip is null or c.id <> p_skip);
$$;

revoke all on function public.together_week_value(uuid, uuid, date, text, uuid) from public, anon, authenticated;

create or replace function public.together_notify_week_goal()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reto public.challenges;
  meta numeric;
  antes numeric;
  despues numeric;
  otro record;
begin
  select * into reto from public.challenges where id = new.challenge_id;
  if reto.cadence <> 'week' or reto.mode <> 'personal' then
    return new;
  end if;
  select target into meta from public.challenge_participants where challenge_id = new.challenge_id and user_id = new.user_id;
  if meta is null then
    return new;
  end if;
  antes := public.together_week_value(new.challenge_id, new.user_id, new.day, reto.unit, new.id);
  despues := public.together_week_value(new.challenge_id, new.user_id, new.day, reto.unit, null);
  if antes < meta and despues >= meta then
    for otro in select user_id from public.challenge_participants where challenge_id = new.challenge_id and user_id <> new.user_id loop
      perform public.together_notify(otro.user_id, new.user_id, 'pal_week_goal', new.challenge_id, new.id,
        jsonb_build_object('week', date_trunc('week', new.day::timestamp)::date));
    end loop;
  end if;
  return new;
end $$;

create trigger challenge_checkins_notify_week_goal
  after insert on public.challenge_checkins
  for each row execute function public.together_notify_week_goal();

-- ── Bingo completado ─────────────────────────────────────────────────────────────────────────────

/** ¿El tablero cumple su condición? Sin contar la casilla `p_skip` (para saber cómo estaba antes de marcarla). */
create or replace function public.bingo_board_complete(p_board uuid, p_skip smallint)
returns boolean language plpgsql security definer stable set search_path = public as $$
declare
  lado int;
  regla text;
  hechas int[];
begin
  select c.bingo_size, c.bingo_win into lado, regla
  from public.bingo_boards b join public.challenges c on c.id = b.challenge_id where b.id = p_board;
  if lado is null then
    return false;
  end if;
  select coalesce(array_agg(position), '{}') into hechas from public.bingo_squares
  where board_id = p_board and (activity_id is null or checkin_id is not null) and (p_skip is null or position <> p_skip);
  if regla = 'full' then
    return cardinality(hechas) = lado * lado;
  elsif regla = 'corners' then
    return array[0, lado - 1, lado * (lado - 1), lado * lado - 1] <@ hechas;
  elsif regla = 'diagonal' then
    return (select count(*) from unnest(hechas) p where p / lado = p % lado) = lado
        or (select count(*) from unnest(hechas) p where p / lado + p % lado = lado - 1) = lado;
  else
    return exists (select 1 from unnest(hechas) p group by p / lado having count(*) = lado)
        or exists (select 1 from unnest(hechas) p group by p % lado having count(*) = lado);
  end if;
end $$;

revoke all on function public.bingo_board_complete(uuid, smallint) from public, anon, authenticated;

/**
 * La marca que completa el tablero avisa al pal. En el compartido ganan los dos, así que también le llega a quien
 * puso la última casilla (sin actor: nadie se avisa a sí misma "Ana completó").
 */
create or replace function public.together_notify_bingo()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reto uuid;
  compartido boolean;
  otro record;
begin
  if old.checkin_id is null and new.checkin_id is not null
     and public.bingo_board_complete(new.board_id, null) and not public.bingo_board_complete(new.board_id, new.position) then
    select challenge_id, owner_id is null into reto, compartido from public.bingo_boards where id = new.board_id;
    for otro in select user_id from public.challenge_participants where challenge_id = reto loop
      if otro.user_id <> new.marked_by then
        perform public.together_notify(otro.user_id, new.marked_by, 'bingo_won', reto, new.checkin_id,
          jsonb_build_object('board', new.board_id, 'shared', compartido));
      elsif compartido then
        perform public.together_notify(otro.user_id, null, 'bingo_won', reto, new.checkin_id,
          jsonb_build_object('board', new.board_id, 'shared', true));
      end if;
    end loop;
  end if;
  return new;
end $$;

create trigger bingo_squares_notify
  after update of checkin_id on public.bingo_squares
  for each row execute function public.together_notify_bingo();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;
