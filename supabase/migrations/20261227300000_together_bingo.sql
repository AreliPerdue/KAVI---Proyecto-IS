-- T419 · Bingo de Fitness Together (spec 14, RF-TG17 – RF-TG19).
--
-- La configuración (tamaño, condición para ganar, tablero compartido o de cada quien) es parte de las reglas del
-- reto: se elige al crearlo y no cambia después. Cada tablero tiene sus casillas; una casilla se marca con un
-- check-in de quien la marca, y quién ganó se calcula en el teléfono con las horas de las marcas (no se guarda).

alter table public.challenges
  add column bingo_size smallint check (bingo_size in (3, 4, 5)),
  add column bingo_win text check (bingo_win in ('line', 'diagonal', 'corners', 'full')),
  add column bingo_shared boolean;

alter table public.challenges add constraint challenges_bingo_config check (
  (game = 'bingo') = (bingo_size is not null and bingo_win is not null and bingo_shared is not null)
);

/** Las reglas del reto, ahora con las del Bingo, no cambian después de crearlo. */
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
     or new.vs <> old.vs or new.game <> old.game or new.created_by <> old.created_by
     or new.bingo_size is distinct from old.bingo_size or new.bingo_win is distinct from old.bingo_win
     or new.bingo_shared is distinct from old.bingo_shared then
    raise exception 'together_rules' using errcode = 'P0001', hint = 'together_rules';
  end if;
  return new;
end $$;

create table public.bingo_boards (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  -- `null` = el tablero compartido del reto; si no, el tablero de esa persona (RF-TG18).
  owner_id uuid references public.profiles(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  -- Se fija con la primera marca: desde ahí las casillas ya no se cambian (RF-TG17).
  started_at timestamptz,
  created_at timestamptz not null default now()
);

-- Un tablero por persona, o uno solo compartido.
create unique index bingo_boards_one_per_owner
  on public.bingo_boards (challenge_id, coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.bingo_squares (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.bingo_boards(id) on delete cascade,
  position smallint not null check (position between 0 and 24),
  -- `null` = la casilla libre del centro en tableros impares; cuenta como marcada.
  activity_id text check (char_length(activity_id) between 1 and 40),
  checkin_id uuid references public.challenge_checkins(id) on delete set null,
  marked_by uuid references public.profiles(id) on delete set null,
  marked_at timestamptz,
  unique (board_id, position),
  -- Un mismo check-in respalda una sola casilla del tablero.
  unique (board_id, checkin_id)
);

create index idx_bingo_boards_challenge on public.bingo_boards (challenge_id);
create index idx_bingo_squares_checkin on public.bingo_squares (checkin_id);

alter table public.bingo_boards enable row level security;
alter table public.bingo_squares enable row level security;

/** ¿Juego activo en este Bingo? Activa en un reto activo que juega Bingo. */
create or replace function public.bingo_can_play(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.challenges c
    join public.challenge_participants p on p.challenge_id = c.id and p.user_id = auth.uid()
    where c.id = cid and c.status = 'active' and c.game = 'bingo' and p.status = 'active'
  );
$$;

create or replace function public.bingo_is_shared(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select bingo_shared from public.challenges where id = cid), false);
$$;

create or replace function public.bingo_board_challenge(bid uuid)
returns uuid language sql security definer stable set search_path = public as $$
  select challenge_id from public.bingo_boards where id = bid;
$$;

/** ¿Puedo mover este tablero? El mío, o el compartido, mientras juego. */
create or replace function public.bingo_board_writable(bid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.bingo_boards b
    where b.id = bid and (b.owner_id is null or b.owner_id = auth.uid()) and public.bingo_can_play(b.challenge_id)
  );
$$;

create or replace function public.bingo_board_started(bid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.bingo_boards where id = bid and started_at is not null);
$$;

revoke all on function public.bingo_can_play(uuid) from public;
revoke all on function public.bingo_is_shared(uuid) from public;
revoke all on function public.bingo_board_challenge(uuid) from public;
revoke all on function public.bingo_board_writable(uuid) from public;
revoke all on function public.bingo_board_started(uuid) from public;
grant execute on function public.bingo_can_play(uuid) to authenticated;
grant execute on function public.bingo_is_shared(uuid) to authenticated;
grant execute on function public.bingo_board_challenge(uuid) to authenticated;
grant execute on function public.bingo_board_writable(uuid) to authenticated;
grant execute on function public.bingo_board_started(uuid) to authenticated;

create policy "bingo_boards_select_member" on public.bingo_boards
  for select to authenticated
  using (public.is_challenge_member(challenge_id));

-- El compartido lo arma cualquiera de los dos; el de cada quien, solo su dueña.
create policy "bingo_boards_insert_player" on public.bingo_boards
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and started_at is null
    and public.bingo_can_play(challenge_id)
    and (
      (owner_id is null and public.bingo_is_shared(challenge_id))
      or (owner_id = auth.uid() and not public.bingo_is_shared(challenge_id))
    )
  );

-- Antes de empezar se puede tirar el tablero para armar otro.
create policy "bingo_boards_delete_unstarted" on public.bingo_boards
  for delete to authenticated
  using (started_at is null and public.bingo_board_writable(id));

create policy "bingo_squares_select_member" on public.bingo_squares
  for select to authenticated
  using (public.is_challenge_member(public.bingo_board_challenge(board_id)));

create policy "bingo_squares_insert_player" on public.bingo_squares
  for insert to authenticated
  with check (
    public.bingo_board_writable(board_id)
    and not public.bingo_board_started(board_id)
    and checkin_id is null and marked_by is null and marked_at is null
  );

create policy "bingo_squares_update_player" on public.bingo_squares
  for update to authenticated
  using (public.bingo_board_writable(board_id))
  with check (public.bingo_board_writable(board_id));

/**
 * Reglas de una casilla. Cambiar la actividad solo antes de empezar y nunca en la libre. Marcar pide un check-in
 * propio del mismo reto; la hora y quién marcó los pone la base. Solo quien marcó desmarca, y nadie pisa la marca
 * del otro. La primera marca empieza el tablero.
 */
create or replace function public.bingo_square_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.board_id <> old.board_id or new.position <> old.position then
    raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
  end if;

  if new.activity_id is distinct from old.activity_id then
    if old.activity_id is null or new.activity_id is null then
      raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
    end if;
    if public.bingo_board_started(new.board_id) then
      raise exception 'bingo_started' using errcode = 'P0001', hint = 'bingo_started';
    end if;
  end if;

  if new.checkin_id is distinct from old.checkin_id then
    if new.checkin_id is null then
      -- Si el check-in se borró (o se borró la cuenta), la marca se cae sola.
      if exists (select 1 from public.challenge_checkins where id = old.checkin_id)
         and old.marked_by is distinct from auth.uid() then
        raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
      end if;
      new.marked_by := null;
      new.marked_at := null;
    else
      if old.activity_id is null then
        raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
      end if;
      if old.checkin_id is not null and old.marked_by is distinct from auth.uid() then
        raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
      end if;
      if not exists (
        select 1 from public.challenge_checkins c
        join public.bingo_boards b on b.id = new.board_id
        where c.id = new.checkin_id and c.challenge_id = b.challenge_id and c.user_id = auth.uid()
      ) then
        raise exception 'bingo_checkin' using errcode = 'P0001', hint = 'bingo_checkin';
      end if;
      new.marked_by := auth.uid();
      new.marked_at := now();
      update public.bingo_boards set started_at = coalesce(started_at, now()) where id = new.board_id;
    end if;
  elsif new.marked_by is not null and new.marked_by is distinct from old.marked_by
        or new.marked_at is distinct from old.marked_at and new.marked_by is not null then
    raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
  end if;
  return new;
end $$;

create trigger bingo_squares_rules
  before update on public.bingo_squares
  for each row execute function public.bingo_square_rules();

/** Las casillas caben en el tablero del reto, y la libre solo va en el centro de uno impar. */
create or replace function public.bingo_square_fits()
returns trigger language plpgsql security definer set search_path = public as $$
declare lado smallint;
begin
  select c.bingo_size into lado
  from public.bingo_boards b join public.challenges c on c.id = b.challenge_id
  where b.id = new.board_id;
  if lado is null or new.position >= lado * lado
     or (new.activity_id is null and (lado % 2 = 0 or new.position <> (lado * lado) / 2)) then
    raise exception 'bingo_rules' using errcode = 'P0001', hint = 'bingo_rules';
  end if;
  return new;
end $$;

create trigger bingo_squares_fit
  before insert on public.bingo_squares
  for each row execute function public.bingo_square_fits();

do $$
declare t text;
begin
  foreach t in array array['bingo_boards', 'bingo_squares']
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
