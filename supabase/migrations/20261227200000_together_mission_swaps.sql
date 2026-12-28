-- T418 · Misión del día (spec 14, RF-TG21). La misión de cada día sale de una fórmula fija (reto + día), así que
-- los dos ven la misma sin guardarla. Lo único que se guarda es si alguien la cambió ese día: una sola vez por reto
-- y día, y el cambio vale para los dos.

create table public.challenge_mission_swaps (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  day date not null,
  swapped_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  -- RF-TG21: un cambio al día.
  primary key (challenge_id, day)
);

alter table public.challenge_mission_swaps enable row level security;

/** ¿El reto juega la Misión del día? */
create or replace function public.challenge_plays_mission(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.challenges where id = cid and game = 'mission');
$$;
revoke all on function public.challenge_plays_mission(uuid) from public;
grant execute on function public.challenge_plays_mission(uuid) to authenticated;

create policy "challenge_mission_swaps_select_member" on public.challenge_mission_swaps
  for select to authenticated
  using (public.is_challenge_member(challenge_id));

-- Cambia quien juega activo ese día (mismas reglas que un check-in) y solo en retos con Misión del día. Sin update
-- ni delete: el cambio del día no se deshace.
create policy "challenge_mission_swaps_insert_own" on public.challenge_mission_swaps
  for insert to authenticated
  with check (
    swapped_by = auth.uid()
    and public.challenge_plays_mission(challenge_id)
    and public.can_check_in(challenge_id, day)
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'challenge_mission_swaps'
  ) then
    alter publication supabase_realtime add table public.challenge_mission_swaps;
  end if;
end
$$;
