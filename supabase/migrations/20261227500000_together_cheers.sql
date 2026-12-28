-- T421 · Reacciones y empujoncitos de Fitness Together (spec 14, RF-TG23, RF-TG24, RF-TG27).
--
-- Reacciones: la tabla `checkin_reactions` ya existe (T413). Aquí se cierra a quien sigue jugando (activa o en pausa,
-- en un reto activo) y su aviso lo crea la base: uno por persona y check-in, aunque cambie de reacción o la quite y
-- la vuelva a poner (cambiarla actualiza el aviso que ya tiene, sin volver a sonar).
--
-- Empujoncitos: cada uno es una fila de `challenge_nudges` que escribe quien lo manda; el aviso lo crea un trigger.
-- El tope de 3 al día por persona y reto lo aplica la base, con el día en la zona horaria de quien lo manda, y nadie
-- borra ni cambia lo enviado (así no se puede "reiniciar" la cuenta). Si el pal apagó los empujoncitos o silenció a
-- quien lo manda, el empujoncito cuenta igual, pero no le llega.

-- ── Quién puede animar ───────────────────────────────────────────────────────────────────────────

/** ¿La persona en sesión sigue jugando ese reto? Activa o en pausa, en un reto activo. */
create or replace function public.can_cheer(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.challenges c
    join public.challenge_participants p on p.challenge_id = c.id and p.user_id = auth.uid()
    where c.id = cid and c.status = 'active' and p.status in ('active', 'paused')
  );
$$;

/**
 * ¿Se le puede mandar un empujoncito a esa persona en ese reto? Quien lo manda sigue jugando y quien lo recibe está
 * activa: a quien se tomó una pausa no se le presiona (RF-TG29, "ánimo sin presión").
 */
create or replace function public.can_nudge(cid uuid, recipient uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select recipient <> auth.uid()
    and public.can_cheer(cid)
    and exists (
      select 1 from public.challenge_participants p
      where p.challenge_id = cid and p.user_id = recipient and p.status = 'active'
    );
$$;

revoke all on function public.can_cheer(uuid) from public;
revoke all on function public.can_nudge(uuid, uuid) from public;
grant execute on function public.can_cheer(uuid) to authenticated;
grant execute on function public.can_nudge(uuid, uuid) to authenticated;

-- ── Reacciones ───────────────────────────────────────────────────────────────────────────────────

alter table public.checkin_reactions add column updated_at timestamptz not null default now();

drop policy "checkin_reactions_insert_own" on public.checkin_reactions;
drop policy "checkin_reactions_update_own" on public.checkin_reactions;

-- Se reacciona a lo del pal, no a lo propio (RF-TG23), y solo mientras se sigue en el reto.
create policy "checkin_reactions_insert_own" on public.checkin_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_cheer(public.checkin_challenge(checkin_id))
    and public.checkin_owner(checkin_id) <> auth.uid()
  );
create policy "checkin_reactions_update_own" on public.checkin_reactions
  for update to authenticated
  using (user_id = auth.uid() and public.can_cheer(public.checkin_challenge(checkin_id)))
  with check (
    user_id = auth.uid()
    and public.can_cheer(public.checkin_challenge(checkin_id))
    and public.checkin_owner(checkin_id) <> auth.uid()
  );

create or replace function public.checkin_reaction_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger checkin_reactions_touch
  before update on public.checkin_reactions
  for each row execute function public.checkin_reaction_touch();

/**
 * El aviso de una reacción. Si ya hay uno de esa persona por ese check-in, solo se actualiza cuál fue: cambiar de
 * reacción (o quitarla y volver a ponerla) no manda otro aviso.
 */
create or replace function public.together_notify_reaction()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  dueno uuid;
  reto uuid;
begin
  select user_id, challenge_id into dueno, reto from public.challenge_checkins where id = new.checkin_id;
  update public.notifications set payload = jsonb_build_object('reaction', new.reaction)
   where recipient_id = dueno and actor_id = new.user_id and kind = 'reaction' and checkin_id = new.checkin_id;
  if not found and tg_op = 'INSERT' then
    perform public.together_notify(dueno, new.user_id, 'reaction', reto, new.checkin_id,
      jsonb_build_object('reaction', new.reaction));
  end if;
  return new;
end $$;

create trigger checkin_reactions_notify
  after insert or update of reaction on public.checkin_reactions
  for each row execute function public.together_notify_reaction();

-- ── Empujoncitos ─────────────────────────────────────────────────────────────────────────────────

create table public.challenge_nudges (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  phrase text not null check (phrase in ('tu_puedes', 'movimiento', 'racha')),
  created_at timestamptz not null default now()
);

create index idx_challenge_nudges_sender on public.challenge_nudges (sender_id, challenge_id, created_at desc);

alter table public.challenge_nudges enable row level security;

-- Cada quien ve lo que mandó (para saber cuántos le quedan hoy); lo recibido llega como aviso.
create policy "challenge_nudges_select_own" on public.challenge_nudges
  for select to authenticated using (sender_id = auth.uid());
create policy "challenge_nudges_insert_own" on public.challenge_nudges
  for insert to authenticated
  with check (sender_id = auth.uid() and public.can_nudge(challenge_id, recipient_id));
-- Sin políticas de cambio ni de borrado: lo enviado se queda.

/** La zona horaria de una persona para contar "hoy"; sin ajustes, o con una zona que no existe, la de omisión. */
create or replace function public.together_time_zone(p_user uuid)
returns text language plpgsql security definer stable set search_path = public as $$
declare zona text;
begin
  select time_zone into zona from public.together_settings where user_id = p_user;
  zona := coalesce(zona, 'America/Mexico_City');
  begin
    perform now() at time zone zona;
  exception when others then
    zona := 'America/Mexico_City';
  end;
  return zona;
end $$;

revoke all on function public.together_time_zone(uuid) from public, anon, authenticated;

/** Máximo 3 al día por persona y reto (RF-TG24). La hora la pone la base, no el teléfono. */
create or replace function public.challenge_nudge_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  zona text := public.together_time_zone(new.sender_id);
  hoy date;
begin
  new.created_at := now();
  hoy := (now() at time zone zona)::date;
  -- Dos empujoncitos al mismo tiempo no se cuelan los dos por el último lugar.
  perform pg_advisory_xact_lock(hashtext('nudge:' || new.sender_id::text || ':' || new.challenge_id::text));
  if (
    select count(*) from public.challenge_nudges
    where sender_id = new.sender_id and challenge_id = new.challenge_id
      and (created_at at time zone zona)::date = hoy
  ) >= 3 then
    raise exception 'together_nudge_limit' using errcode = 'P0001', hint = 'together_nudge_limit';
  end if;
  return new;
end $$;

create trigger challenge_nudges_limit
  before insert on public.challenge_nudges
  for each row execute function public.challenge_nudge_limit();

create or replace function public.together_notify_nudge()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.together_notify(new.recipient_id, new.sender_id, 'nudge', new.challenge_id, null,
    jsonb_build_object('phrase', new.phrase));
  return new;
end $$;

create trigger challenge_nudges_notify
  after insert on public.challenge_nudges
  for each row execute function public.together_notify_nudge();

-- `together_notify` de T420, ahora también con "Empujoncitos" apagado (RF-TG28).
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
     and (coalesce(p_actor = any(ajustes.muted_pals), false) or p_challenge = any(ajustes.muted_challenges)
          or (p_kind = 'nudge' and not ajustes.nudges)) then
    return;
  end if;
  insert into public.notifications (recipient_id, actor_id, kind, challenge_id, checkin_id, payload)
  values (p_recipient, p_actor, p_kind, p_challenge, p_checkin, coalesce(p_payload, '{}'::jsonb));
end $$;

revoke all on function public.together_notify(uuid, uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'challenge_nudges'
  ) then
    alter publication supabase_realtime add table public.challenge_nudges;
  end if;
end
$$;
