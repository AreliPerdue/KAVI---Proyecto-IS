-- KAVI Library · Club de lectura: quien lo crea también lee en una copia (spec 13f, RF-BC1b; T384).
--
-- Antes, el anfitrión leía el club en su propio libro: lo que anotaban los demás caía sobre su original. Ahora su
-- libro se queda intacto (sin `club_id`) y, como cualquier miembro, recibe una copia del club: la app la hace justo
-- después de crear el club, con la misma función de archivos que al aceptar (`clubCopy`), y la pone en su fila
-- (`item_id`). Mientras tanto el anfitrión es miembro aceptado sin copia; si la copia falla, la app borra el club.
--
-- Los clubes que ya existían no cambian: su anfitrión sigue leyendo en el libro que ya estaba en el club.

create or replace function public.library_clubs_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.library_club_members (club_id, person_id, status, item_id, invited_by, joined_at)
  values (new.id, new.host_id, 'accepted', null, new.host_id, now());
  return new;
end;
$$;
