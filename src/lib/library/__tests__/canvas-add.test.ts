/** El panel "Agregar" del lienzo (spec 13h, RF-CC26; T391): piezas válidas, recientes y buscar por nombre. */
import { buscarPiezas, conReciente, MAX_PIEZAS_RECIENTES, piezaValida, recientesValidas, sePoneDirecto } from '@/lib/library/canvas-add';

const NOMBRES: Record<string, string> = {
  text: 'Texto',
  quote: 'Cita',
  'polaroid:tape': 'Polaroid · Con cinta',
  'asset:basicos/cinta-lisa': 'Cinta lisa',
  'shape:heart': 'Corazón',
};
const nombre = (p: string) => NOMBRES[p] ?? '';

it('valida bases, variantes de polaroid, formas y papeles básicos; lo demás no', () => {
  for (const p of ['text', 'timeline', 'polaroid:film', 'shape:blob', 'asset:basicos/papel-rasgado']) expect(piezaValida(p)).toBe(true);
  for (const p of ['nada', 'polaroid:xl', 'shape:cubo', 'asset:tienda/x', 3, null]) expect(piezaValida(p)).toBe(false);
});

it('recientes: la más nueva primero, sin repetir, hasta seis y sin las inválidas', () => {
  let lista = recientesValidas(['text', 'text', 'raro', 'quote']);
  expect(lista).toEqual(['text', 'quote']);
  lista = conReciente(lista, 'quote');
  expect(lista).toEqual(['quote', 'text']);
  for (const p of ['rating', 'swatch', 'book', 'mood', 'song', 'date'] as const) lista = conReciente(lista, p);
  expect(lista).toHaveLength(MAX_PIEZAS_RECIENTES);
  expect(lista[0]).toBe('date');
});

it('buscar no distingue acentos ni mayúsculas y pone primero lo que empieza igual', () => {
  expect(buscarPiezas('CORAZON', nombre)).toEqual(['shape:heart']);
  expect(buscarPiezas('cinta', nombre)).toEqual(['asset:basicos/cinta-lisa', 'polaroid:tape']);
  expect(buscarPiezas('  ', nombre)).toEqual([]);
});

it('se arrastran las que no piden nada antes', () => {
  expect(sePoneDirecto('text')).toBe(true);
  expect(sePoneDirecto('polaroid:mini')).toBe(true);
  expect(sePoneDirecto('quote')).toBe(false);
  expect(sePoneDirecto('sticker')).toBe(false);
});
