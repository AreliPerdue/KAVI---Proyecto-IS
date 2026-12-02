-- Daltonismo por tipo e intensidad (spec 05, RF-T12 – RF-T18; T387).
--
-- El ajuste de colores de cada persona (tipo, intensidad, claridad, texturas, los pares que marcó como parecidos y los
-- colores que eligió a mano) se guarda en su cuenta, así la sigue en el teléfono y en la web (decisión de Areli del
-- 2 dic 2026). Va en su propia tabla y no en `profiles`: el perfil lo ven los contactos y esto es un dato de salud que
-- solo ve su dueño.

create table if not exists public.user_color_vision (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 8192),
  updated_at timestamptz not null default now()
);

alter table public.user_color_vision enable row level security;

drop policy if exists "user_color_vision_select_own" on public.user_color_vision;
create policy "user_color_vision_select_own" on public.user_color_vision
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "user_color_vision_insert_own" on public.user_color_vision;
create policy "user_color_vision_insert_own" on public.user_color_vision
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "user_color_vision_update_own" on public.user_color_vision;
create policy "user_color_vision_update_own" on public.user_color_vision
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "user_color_vision_delete_own" on public.user_color_vision;
create policy "user_color_vision_delete_own" on public.user_color_vision
  for delete to authenticated using (owner_id = auth.uid());

drop trigger if exists user_color_vision_set_updated_at on public.user_color_vision;
create trigger user_color_vision_set_updated_at before update on public.user_color_vision
  for each row execute function public.set_updated_at();
