-- T430b (spec 14 RF-TG9a, decisión P-3): los entrenos de otras apps que llegan por Health Connect cuentan solos
-- en los retos. Su check-in lleva `source = 'health'` y un `source_id` derivado del id de la sesión, así que leerla
-- otra vez nunca la cuenta doble (la unicidad (challenge_id, source_id) de RF-TG12 sigue mandando).
alter table public.challenge_checkins drop constraint if exists challenge_checkins_source_check;
alter table public.challenge_checkins
  add constraint challenge_checkins_source_check check (source in ('kavi', 'manual', 'route', 'health'));
