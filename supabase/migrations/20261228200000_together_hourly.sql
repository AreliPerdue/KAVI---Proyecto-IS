-- T423 · Avisos de Together que dependen de la hora (spec 14, RF-TG29; decisión P-2).
--
-- Cada hora `pg_cron` llama (con `pg_net`) a la Edge Function `together-hourly`, que con la llave de servicio revisa
-- los retos activos: termina los que ya pasaron su fecha, avisa "quedan 3 días" y celebra la racha juntos (cada semana
-- que sigue, con hitos de semanas y de días juntos). Calcula la racha con el mismo núcleo que la app
-- (`supabase/functions/_shared/together-streak.ts`). A quien está en horas de silencio no se le crea el aviso todavía:
-- llega en la primera hora fuera de silencio.
--
-- `together_notices_sent` recuerda qué ya se avisó (un hito, una semana, "quedan 3 días") para no repetirlo aunque la
-- persona borre el aviso de su lista. Nadie la lee ni la escribe desde la app: solo la función, con su llave.

create table public.together_notices_sent (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id, key)
);

alter table public.together_notices_sent enable row level security;
-- Sin políticas: la app no tiene nada que hacer aquí.
revoke all on public.together_notices_sent from anon, authenticated;

-- La función crea los avisos con la misma regla que todo lo demás (silencios, quién sigue en el reto).
grant execute on function public.together_notify(uuid, uuid, text, uuid, uuid, jsonb) to service_role;

-- Un reto que se termina solo (pasó su fecha) avisa a los dos, sin "Ana terminó": nadie lo terminó.
create or replace function public.together_notify_ended()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  otro record;
  quien uuid := auth.uid();
begin
  if old.status = 'active' and new.status = 'ended' then
    for otro in select user_id from public.challenge_participants where challenge_id = new.id loop
      perform public.together_notify(otro.user_id, quien, 'ended', new.id, null,
        case when quien is null then jsonb_build_object('auto', true) else '{}'::jsonb end);
    end loop;
  end if;
  return new;
end $$;

-- ── El reloj de cada hora ────────────────────────────────────────────────────────────────────────

-- `pg_cron` y `pg_net` existen en Supabase; en otros Postgres (las pruebas con PGlite) no hay reloj.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'together-hourly',
    '7 * * * *',
    $cron$
      select net.http_post(
        url := 'https://evoroilcnsaciusotnqh.supabase.co/functions/v1/together-hourly',
        body := '{}'::jsonb,
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 30000
      );
    $cron$
  );
exception when others then
  raise notice 'pg_cron no está disponible: los avisos de cada hora no correrán';
end
$$;
