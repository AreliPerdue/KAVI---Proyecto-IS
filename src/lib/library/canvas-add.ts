import { ASSETS_DE_LIENZO } from '@/constants/canvas-assets';
import { VARIANTES_DE_POLAROID, type VarianteDePolaroid } from '@/lib/library/canvas';
import { FORMAS_DE_LIENZO, type FormaDeLienzo } from '@/lib/library/reader-protocol';

/**
 * El panel "Agregar" del lienzo (spec 13h, RF-CC26 – RF-CC28; T391): qué piezas hay, en qué categoría, cómo se buscan
 * por nombre y qué se recuerda como reciente. Sin React.
 */
export type PiezaBase =
  | 'text'
  | 'image'
  | 'shape'
  | 'sticker'
  | 'assets'
  | 'polaroid'
  | 'swatch'
  | 'quote'
  | 'rating'
  | 'book'
  | 'fragment'
  | 'stat'
  | 'checklist'
  | 'mood'
  | 'song'
  | 'date'
  | 'timeline';

/** Una pieza del panel: la base o una variante ya elegida (una polaroid, una forma o un papel básico). */
export type PiezaDeAgregar = PiezaBase | `polaroid:${VarianteDePolaroid}` | `shape:${FormaDeLienzo}` | `asset:${string}`;

export type CategoriaDeAgregar = 'basics' | 'decor' | 'reading' | 'more';

export const CATEGORIAS_DE_AGREGAR: readonly { clave: CategoriaDeAgregar; piezas: readonly PiezaBase[] }[] = [
  { clave: 'basics', piezas: ['text', 'image', 'shape'] },
  { clave: 'decor', piezas: ['sticker', 'assets', 'polaroid', 'swatch'] },
  { clave: 'reading', piezas: ['quote', 'rating', 'book', 'fragment', 'stat'] },
  { clave: 'more', piezas: ['checklist', 'mood', 'song', 'date', 'timeline'] },
];

const BASES: readonly string[] = CATEGORIAS_DE_AGREGAR.flatMap((c) => c.piezas);

/** Las que se ponen sin pedir nada antes: se pueden arrastrar a la página (RF-CC29). */
export const PONIBLES_DIRECTO: readonly PiezaBase[] = ['text', 'rating', 'swatch'];
export const sePoneDirecto = (p: PiezaDeAgregar) => PONIBLES_DIRECTO.includes(p as PiezaBase) || p.startsWith('polaroid:') || p.startsWith('shape:') || p.startsWith('asset:');

export function piezaValida(v: unknown): v is PiezaDeAgregar {
  if (typeof v !== 'string') return false;
  if (BASES.includes(v)) return true;
  const [tipo, cual] = v.split(':');
  if (tipo === 'polaroid') return (VARIANTES_DE_POLAROID as readonly string[]).includes(cual);
  if (tipo === 'shape') return (FORMAS_DE_LIENZO as readonly string[]).includes(cual);
  if (tipo === 'asset') return ASSETS_DE_LIENZO.some((a) => a.id === v.slice('asset:'.length));
  return false;
}

/** Cuántas piezas recientes se muestran (RF-CC26). */
export const MAX_PIEZAS_RECIENTES = 6;

/** Válidas, sin repetir y hasta `MAX_PIEZAS_RECIENTES`, la más nueva primero. */
export function recientesValidas(valor: unknown): PiezaDeAgregar[] {
  if (!Array.isArray(valor)) return [];
  return [...new Set(valor.filter(piezaValida))].slice(0, MAX_PIEZAS_RECIENTES);
}

export const conReciente = (lista: readonly PiezaDeAgregar[], p: PiezaDeAgregar) => [p, ...lista.filter((x) => x !== p)].slice(0, MAX_PIEZAS_RECIENTES);

/** Sin acentos ni mayúsculas, para buscar. */
const llano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * Buscar por nombre (RF-CC26): piezas, variantes de polaroid, formas y papeles básicos. `nombre` da el nombre de cada
 * una en el idioma de la app. Primero las que empiezan con lo buscado.
 */
export function buscarPiezas(texto: string, nombre: (p: PiezaDeAgregar) => string, maximo = 12): PiezaDeAgregar[] {
  const q = llano(texto);
  if (!q) return [];
  const todas: PiezaDeAgregar[] = [
    ...(BASES as PiezaBase[]),
    ...VARIANTES_DE_POLAROID.map((v) => `polaroid:${v}` as const),
    ...FORMAS_DE_LIENZO.map((f) => `shape:${f}` as const),
    ...ASSETS_DE_LIENZO.map((a) => `asset:${a.id}` as const),
  ];
  const conNombre = todas.map((p) => ({ p, n: llano(nombre(p)) })).filter((x) => x.n.includes(q));
  return conNombre
    .sort((a, b) => Number(!a.n.startsWith(q)) - Number(!b.n.startsWith(q)) || Number(!a.n.split(/\W+/).some((w) => w.startsWith(q))) - Number(!b.n.split(/\W+/).some((w) => w.startsWith(q))))
    .slice(0, maximo)
    .map((x) => x.p);
}
