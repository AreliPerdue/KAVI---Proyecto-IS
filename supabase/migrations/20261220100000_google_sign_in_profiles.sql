-- Continuar con Google (spec 03, RF-A14; T399).
--
-- Quien entra con Google por primera vez no pasa por el alta por pasos: no trae `username` ni `display_name` en los
-- metadatos, sino lo que manda Google (`full_name`, `name`, `email`). Antes quedaba como `user_1a2b3c4d` y sin nombre.
-- Ahora el perfil toma el nombre de Google y el primer usuario libre derivado del correo, con las mismas reglas que la
-- app (`lib/username.ts`): minúsculas, sin acentos, solo `[a-z0-9_]`, 3 – 30, y sufijos 2, 3… si ya está tomado.
-- El alta por pasos sigue igual: si los metadatos traen `username`, se usa ese.

create or replace function public.username_from_email(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_base text;
  v_candidato text;
  v_sufijo text;
begin
  v_base := lower(split_part(coalesce(p_email, ''), '@', 1));
  v_base := translate(v_base, 'áàâäãéèêëíìîïóòôöõúùûüñç', 'aaaaaeeeeiiiiooooouuuunc');
  v_base := regexp_replace(v_base, '[^a-z0-9_]', '_', 'g');
  v_base := regexp_replace(v_base, '_{2,}', '_', 'g');
  v_base := regexp_replace(regexp_replace(v_base, '^_', ''), '_$', '');
  v_base := left(v_base, 30);
  if char_length(v_base) < 3 then
    v_base := left(v_base || 'usuario', 30);
  end if;
  if v_base !~ '^[a-z0-9_]{3,30}$' then
    v_base := 'usuario';
  end if;

  if not exists (select 1 from public.profiles where lower(username) = v_base) then
    return v_base;
  end if;
  for i in 2..20 loop
    v_sufijo := i::text;
    v_candidato := left(v_base, 30 - char_length(v_sufijo)) || v_sufijo;
    if not exists (select 1 from public.profiles where lower(username) = v_candidato) then
      return v_candidato;
    end if;
  end loop;
  return null;
end;
$$;

-- Solo la usa el trigger: nadie la llama desde la app.
revoke all on function public.username_from_email(text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nombre text;
begin
  v_nombre := coalesce(
    nullif(btrim(v_meta ->> 'display_name'), ''),
    nullif(btrim(v_meta ->> 'full_name'), ''),
    nullif(btrim(v_meta ->> 'name'), '')
  );
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(
      nullif(lower(v_meta ->> 'username'), ''),
      public.username_from_email(new.email),
      'user_' || left(replace(new.id::text, '-', ''), 8)
    ),
    left(v_nombre, 60)
  );
  return new;
end;
$$;
