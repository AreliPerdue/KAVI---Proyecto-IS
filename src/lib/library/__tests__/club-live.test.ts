/** Sesión en vivo de un club (spec 13f, RF-BC10 – RF-BC14; T309): quién dirige y a dónde se sigue. */
import { enLaSesion, mismoLugar, posicionParaSeguir, quienDirige, turnoMayor } from '@/lib/library/club-live';
import type { PresenteEnVivo } from '@/types/domain';

const p = (id: string, desde: number, extra: Partial<PresenteEnVivo> = {}): PresenteEnVivo => ({ id, nombre: id, desde, enSesion: true, dirige: false, turno: 0, ...extra });

it('en la sesión, del que llegó primero al último; quien solo tiene abierto el libro no cuenta', () => {
  expect(enLaSesion([p('b', 20), p('a', 10), p('c', 5, { enSesion: false })]).map((x) => x.id)).toEqual(['a', 'b']);
});

it('dirige quien lo dice; si se fue, quien lleva más tiempo dentro (RF-BC14); sin nadie, no hay sesión', () => {
  expect(quienDirige([p('a', 10), p('b', 20, { dirige: true })])?.id).toBe('b');
  expect(quienDirige([p('a', 10), p('b', 20)])?.id).toBe('a');
  // Si dos dicen dirigir a la vez, el que llegó primero.
  expect(quienDirige([p('b', 20, { dirige: true }), p('a', 10, { dirige: true })])?.id).toBe('a');
  expect(quienDirige([p('a', 10, { enSesion: false })])).toBeNull();
});

it('pasar el mando: gana quien lo recibe aunque el "ya no dirijo" de quien lo pasó llegue tarde o no llegue', () => {
  // Areli le pasa el mando a Ana: Ana ya lo dice con el turno siguiente y a Areli todavía se le ve dirigiendo.
  expect(quienDirige([p('areli', 10, { dirige: true, turno: 1 }), p('ana', 20, { dirige: true, turno: 2 })])?.id).toBe('ana');
  // Llegó el "ya no dirijo" de Areli pero Ana aún no lo toma: ya es de Ana, no vuelve a quien llegó primero.
  expect(quienDirige([p('areli', 10, { turno: 2, cede: 'ana' }), p('ana', 20)])?.id).toBe('ana');
  // Si Ana se fue de la sesión antes de tomarlo, el mando vuelve a quien lleva más tiempo.
  expect(quienDirige([p('areli', 10, { turno: 2, cede: 'ana' }), p('ana', 20, { enSesion: false }), p('luis', 30)])?.id).toBe('areli');
  // Ana se lo regresa: cuenta la cesión más nueva, no la vieja de Areli.
  expect(quienDirige([p('areli', 10, { turno: 2, cede: 'ana' }), p('ana', 20, { turno: 3, cede: 'areli' })])?.id).toBe('areli');
  expect(turnoMayor([p('areli', 10, { turno: 2 }), p('ana', 20, { turno: 5, enSesion: false })])).toBe(2);
});

it('en EPUB se sigue por CFI (cada quien puede tener otra letra); en PDF, por página', () => {
  expect(posicionParaSeguir({ page: 4, cfi: 'epubcfi(/6/8)', fraction: 0.2 }, true)).toEqual({ cfi: 'epubcfi(/6/8)' });
  expect(posicionParaSeguir({ fraction: 0.2 }, true)).toEqual({ fraction: 0.2 });
  expect(posicionParaSeguir({ page: 40, fraction: 0.3 }, false)).toEqual({ page: 40 });
  expect(posicionParaSeguir({}, false)).toBeNull();
  expect(mismoLugar({ page: 40 }, { page: 40 })).toBe(true);
  expect(mismoLugar({ page: 40 }, { page: 41 })).toBe(false);
});
