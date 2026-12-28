-- T430a · Totales diarios de Health Connect en tu cuenta (spec 11, RF-H10, decisión S8 del 28 dic 2026).
--
-- Con Health Connect conectado, el teléfono guarda aquí el total de cada día de pasos, distancia y calorías activas
-- (los últimos 7 días), para verlos en la web y en otros dispositivos. Solo esos tres números: el detalle de las
-- sesiones no sale del teléfono. Nadie más los ve: la RLS es solo de la dueña. "Desconectar" los borra (RF-H8) y
-- eliminar la cuenta también (cascada desde `profiles`).

create table public.health_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  steps int check (steps between 0 and 300000),
  distance_m int check (distance_m between 0 and 1000000),
  active_kcal int check (active_kcal between 0 and 30000),
  source text not null default 'health_connect' check (source in ('health_connect', 'healthkit')),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.health_daily enable row level security;

create policy "health_daily_select_own" on public.health_daily
  for select to authenticated using (user_id = auth.uid());
create policy "health_daily_insert_own" on public.health_daily
  for insert to authenticated with check (user_id = auth.uid());
create policy "health_daily_update_own" on public.health_daily
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "health_daily_delete_own" on public.health_daily
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.health_daily from anon;

-- Cada guardado pone su propia hora: "actualizado hace…" en la web no depende del reloj del teléfono.
create or replace function public.health_daily_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger health_daily_touch
  before insert or update on public.health_daily
  for each row execute function public.health_daily_touch();
