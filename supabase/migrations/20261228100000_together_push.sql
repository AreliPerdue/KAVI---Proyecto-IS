-- T422 · Avisos de Together como notificación del teléfono (spec 14, RF-TG26, RF-TG28).
--
-- Todo vive en Supabase (decisión del 27 dic 2026): cuando la base crea un aviso, `pg_net` llama a la Edge Function
-- `together-push`, que lo manda por el servicio de push de Expo. La función trae su propia llave de servicio, así que
-- esa llave no sale de Supabase. Las horas de silencio las revisa la función: en silencio el aviso se queda en la
-- lista, pero no suena.
--
-- `push_tokens`: un renglón por teléfono. Se registra con `register_push_token` (el mismo teléfono puede cambiar de
-- cuenta: el token pasa a la cuenta nueva). Cada quien ve y borra los suyos; nadie escribe tokens ajenos.

create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 200),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  -- El idioma del teléfono al registrarlo: en ese idioma llega el texto del push.
  locale text not null default 'es' check (locale in ('es', 'en')),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

create policy "push_tokens_select_own" on public.push_tokens
  for select to authenticated using (user_id = auth.uid());
create policy "push_tokens_delete_own" on public.push_tokens
  for delete to authenticated using (user_id = auth.uid());
-- Sin políticas de alta ni de cambio: solo por `register_push_token`.

/**
 * Registra el token de este teléfono para la persona en sesión. Si el teléfono estaba con otra cuenta, el token pasa
 * a esta (los avisos de la cuenta anterior ya no llegan aquí). Se guardan a lo más 10 teléfonos por persona.
 */
create or replace function public.register_push_token(p_token text, p_platform text, p_locale text default 'es')
returns void language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then
    raise exception 'push_no_session' using errcode = '42501';
  end if;
  insert into public.push_tokens (token, user_id, platform, locale)
  values (p_token, yo, p_platform, case when p_locale = 'en' then 'en' else 'es' end)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, locale = excluded.locale, last_seen_at = now();
  delete from public.push_tokens
   where user_id = yo
     and token not in (select token from public.push_tokens where user_id = yo order by last_seen_at desc limit 10);
end $$;

revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- ── Mandar el push cuando nace un aviso ──────────────────────────────────────────────────────────

-- `pg_net` existe en Supabase; en otros Postgres (las pruebas con PGlite) se sigue sin él y no se manda nada.
do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net no está disponible: los avisos no saldrán como push';
end
$$;

/**
 * Pide a la Edge Function que mande el aviso. `pg_net` encola la llamada y la hace después de confirmar la
 * transacción, así que un aviso que se deshace no suena. Solo se llama si la persona tiene algún teléfono registrado,
 * y nunca impide crear el aviso: si algo falla, el aviso se queda en la lista.
 */
create or replace function public.together_push_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net')
     and exists (select 1 from public.push_tokens where user_id = new.recipient_id) then
    perform net.http_post(
      url := 'https://evoroilcnsaciusotnqh.supabase.co/functions/v1/together-push',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  end if;
  return new;
exception when others then
  return new;
end $$;

revoke all on function public.together_push_notify() from public, anon, authenticated;

create trigger notifications_push
  after insert on public.notifications
  for each row execute function public.together_push_notify();
