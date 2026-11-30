/** "Aquí va Ana" en la página, como en Canva (spec 13f, RF-BC9b; T380). */
import type { Autor } from '@/lib/library/club-annotations';
import { avisoAlAlcanzar, nombreCorto, presenciaEnPagina } from '@/lib/library/club-presence';
import type { LibraryClubProgress, PresenteEnVivo } from '@/types/domain';

const autores = new Map<string, Autor>([
  ['yo', { id: 'yo', nombre: 'Areli', color: '#4CAF50', inicial: 'A' }],
  ['ana', { id: 'ana', nombre: 'Ana Torres', color: '#E91E63', inicial: 'A' }],
  ['luis', { id: 'luis', nombre: 'Luis', color: '#3F51B5', inicial: 'L' }],
]);
const textos = { here: (n: string) => `${n} va aquí`, caughtUp: (n: string) => `Alcanzaste a ${n}`, readingHere: (n: string) => `${n} está leyendo esta página` };
const presente = (id: string, pos?: PresenteEnVivo['pos']): PresenteEnVivo => ({ id, nombre: id, desde: 1, enSesion: false, dirige: false, turno: 0, ...(pos ? { pos } : {}) });
const avance = (person_id: string, page: number | null, cfi: string | null = null): LibraryClubProgress => ({ person_id, progress: 0.5, page, cfi, updated_at: '2026-11-30T00:00:00Z' });
const miembros = [
  { person_id: 'yo', shows_progress: true },
  { person_id: 'ana', shows_progress: true },
  { person_id: 'luis', shows_progress: true },
];
const base = { yo: 'yo', esEpub: false, miembros, autores, textos };

it('en vivo si tiene el libro abierto (etiqueta llena con su nombre); si no, donde se quedó ("va aquí")', () => {
  const items = presenciaEnPagina({ ...base, presentes: [presente('ana', { page: 12 })], avance: [avance('ana', 3), avance('luis', 7)] });
  expect(items).toEqual([
    { id: 'ana', color: '#E91E63', ink: '#131313', initial: 'A', label: 'Ana', live: true, page: 12 },
    { id: 'luis', color: '#3F51B5', ink: '#F2F2F2', initial: 'L', label: 'Luis va aquí', live: false, page: 7 },
  ]);
});

it('ni yo, ni quien apagó "Que vean por dónde voy" (tampoco en vivo), ni quien no tiene lugar', () => {
  const items = presenciaEnPagina({
    ...base,
    presentes: [presente('yo', { page: 4 }), presente('ana', { page: 12 }), presente('luis')],
    avance: [avance('yo', 4), avance('luis', null)],
    miembros: [...miembros.filter((m) => m.person_id !== 'ana'), { person_id: 'ana', shows_progress: false }],
  });
  expect(items).toEqual([]);
});

it('en EPUB cuenta el CFI', () => {
  const items = presenciaEnPagina({ ...base, esEpub: true, presentes: [presente('ana', { cfi: 'epubcfi(/6/8)', page: 3 })], avance: [avance('luis', 7)] });
  expect(items.map((x) => [x.id, x.cfi, x.page])).toEqual([['ana', 'epubcfi(/6/8)', undefined]]);
});

it('"Alcanzaste a Ana" la primera vez que se ve; "está leyendo esta página" si la tiene abierta; no se repite', () => {
  const items = presenciaEnPagina({ ...base, presentes: [presente('luis', { page: 2 })], avance: [avance('ana', 3)] });
  let r = avisoAlAlcanzar(['ana'], new Set(), items, autores, textos);
  expect(r.mensaje).toBe('Alcanzaste a Ana');
  r = avisoAlAlcanzar(['ana'], r.saludados, items, autores, textos);
  expect(r.mensaje).toBeNull();
  r = avisoAlAlcanzar(['ana', 'luis'], r.saludados, items, autores, textos);
  expect(r.mensaje).toBe('Luis está leyendo esta página');
  expect(nombreCorto('  Ana  Torres ')).toBe('Ana');
});
