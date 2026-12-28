-- T163 · Editar una actividad y quién ve las fechas de una serie (RF-C14). Reporte del 28 dic 2026.
--
-- 1. La lista de quién ve el detalle se sustituye con `set_activity_viewers`. Las políticas de
--    `activity_viewers` solo dejan leer a la persona nombrada (para cortar el ciclo de RLS de
--    20260923220000), así que la dueña no puede ver ni borrar las filas de otras personas: un
--    "borra y vuelve a escribir" desde el cliente no borraba nada y chocaba con la llave primaria.
--    La función es security definer y revisa que quien llama sea la dueña.
-- 2. Cada fecha de una serie se ve igual que su madre. La app no copiaba la visibilidad al
--    generar las fechas, así que una serie privada dejaba ver el título de cada fecha. Como los APK
--    ya instalados siguen generándolas así, lo hace la base al insertar: copia la visibilidad y,
--    con "algunas personas", la lista de la madre.
-- 3. Corrige las fechas que ya existen con una visibilidad distinta a la de su madre.

-- ── 1. Sustituir la lista de quién ve el detalle ──
create or replace function public.set_activity_viewers(p_activity uuid, p_viewers uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_visibility text;
begin
  select a.visibility into v_visibility
    from public.activities a
   where a.id = p_activity and a.owner_id = auth.uid();
  if not found then
    raise exception 'No puedes cambiar quién ve esta actividad' using errcode = '42501';
  end if;

  delete from public.activity_viewers where activity_id = p_activity;
  if v_visibility = 'selected' and coalesce(cardinality(p_viewers), 0) > 0 then
    insert into public.activity_viewers (activity_id, user_id)
    select p_activity, v from unnest(p_viewers) as v
    on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.set_activity_viewers(uuid, uuid[]) from public, anon;
grant execute on function public.set_activity_viewers(uuid, uuid[]) to authenticated;

-- ── 2. Las fechas nuevas de una serie heredan la visibilidad de la madre ──
create or replace function public.activities_inherit_visibility()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_visibility text;
begin
  if new.recurrence_parent_id is null then
    return new;
  end if;
  select a.visibility into v_visibility
    from public.activities a
   where a.id = new.recurrence_parent_id and a.owner_id = new.owner_id;
  if found then
    new.visibility := v_visibility;
  end if;
  return new;
end;
$$;

drop trigger if exists activities_inherit_visibility on public.activities;
create trigger activities_inherit_visibility
  before insert on public.activities
  for each row execute function public.activities_inherit_visibility();

-- Con "algunas personas", la fecha nueva la ven las mismas que la madre. Security definer porque
-- la dueña no puede leer la lista de la madre (ver 1); solo copia dentro de su propia serie.
create or replace function public.activities_copy_viewers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.recurrence_parent_id is null or new.visibility <> 'selected' then
    return null;
  end if;
  insert into public.activity_viewers (activity_id, user_id)
  select new.id, v.user_id
    from public.activity_viewers v
    join public.activities m on m.id = v.activity_id
   where v.activity_id = new.recurrence_parent_id and m.owner_id = new.owner_id
  on conflict do nothing;
  return null;
end;
$$;

revoke all on function public.activities_copy_viewers() from public, anon, authenticated;

drop trigger if exists activities_copy_viewers on public.activities;
create trigger activities_copy_viewers
  after insert on public.activities
  for each row execute function public.activities_copy_viewers();

-- ── 3. Las fechas que ya existen ──
update public.activities i
   set visibility = m.visibility
  from public.activities m
 where i.recurrence_parent_id = m.id
   and i.owner_id = m.owner_id
   and i.visibility is distinct from m.visibility;

insert into public.activity_viewers (activity_id, user_id)
select i.id, v.user_id
  from public.activities i
  join public.activities m on m.id = i.recurrence_parent_id and m.owner_id = i.owner_id
  join public.activity_viewers v on v.activity_id = m.id
 where i.visibility = 'selected'
on conflict do nothing;
