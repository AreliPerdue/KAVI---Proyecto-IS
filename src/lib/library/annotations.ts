import { PEOPLE_COLORS_DISPLAY } from '@/constants/people-colors';
import type { LibraryAnnotation, LibraryAnnotationInput, LibraryAnnotationKind, LibraryLocator, LibraryTextRect } from '@/types/domain';

/**
 * La capa de anotaciones de KAVI Library (spec 13c, RF-BH16 – RF-BH18; T286). Lo que no depende de React ni
 * del motor: el orden de capa, qué se pinta, los filtros y el orden del panel.
 */

/** Los colores de lo anotado: los de los Nobi, en el orden de los menús (13c, RF-BH7, RF-BH14). */
export const COLORES_DE_ANOTACION = PEOPLE_COLORS_DISPLAY;
export const COLOR_DE_POSTIT = PEOPLE_COLORS_DISPLAY.find((c) => c.id === 'yellow')?.hex ?? '#F1D35D';

/** Lo que va pegado encima de la página: se mueve, tiene capa y se bloquea (RF-BH16). */
export const PEGADOS: readonly LibraryAnnotationKind[] = ['postit', 'sticker', 'textbox', 'image'];
/** Lo que el motor ya sabe pintar. Cada tarea de L3 agrega el suyo (T289 cuadros, T290 stickers…). */
export const SE_PINTAN: readonly LibraryAnnotationKind[] = ['postit', 'highlight', 'textbox', 'image', 'sticker', 'bookmark', 'ink'];

/** Cuánto se escribe en cada uno (T289). */
export const TEXTO_MAXIMO: Partial<Record<LibraryAnnotationKind, number>> = { postit: 280, textbox: 1000 };
/** El tamaño de letra de un cuadro de texto: 1 es normal (RF-BH10). */
export const ESCALA_DE_TEXTO = { min: 0.5, max: 3, paso: 0.25 } as const;

export function escalaDe(a: Pick<LibraryAnnotation, 'content'>): number {
  const e = a.content.size;
  return typeof e === 'number' && Number.isFinite(e) ? Math.min(ESCALA_DE_TEXTO.max, Math.max(ESCALA_DE_TEXTO.min, e)) : 1;
}

export function giroDe(a: Pick<LibraryAnnotation, 'content'>): number {
  const g = a.content.rot;
  return typeof g === 'number' && Number.isFinite(g) ? ((Math.round(g) % 360) + 360) % 360 : 0;
}

// ─── Separadores (RF-BH15, T290) ─────────────────────────────────────────────

export type BordeDeSeparador = 'top' | 'right' | 'bottom' | 'left';
export const BORDES_DE_SEPARADOR: readonly BordeDeSeparador[] = ['top', 'right', 'bottom', 'left'];
/** Una palabra corta en la pestaña. */
export const PALABRA_MAXIMA = 12;

/** Borde, altura (0 – 1 a lo largo del borde) y palabra de un separador, con valores de omisión. */
export function separadorDe(a: Pick<LibraryAnnotation, 'content'>): { edge: BordeDeSeparador; pos: number; label: string } {
  const c = a.content;
  const edge = BORDES_DE_SEPARADOR.includes(c.edge as BordeDeSeparador) ? (c.edge as BordeDeSeparador) : 'right';
  const pos = typeof c.pos === 'number' && Number.isFinite(c.pos) ? Math.min(1, Math.max(0, c.pos)) : 0.1;
  const label = typeof c.label === 'string' ? c.label.slice(0, PALABRA_MAXIMA) : '';
  return { edge, pos, label };
}

/**
 * Dónde va la pestaña de un separador nuevo: a la derecha, un poco más abajo que los que ya hay en esa página
 * para que no se encimen.
 */
export function separadorNuevo(lista: readonly LibraryAnnotation[], enMismaPagina: (a: LibraryAnnotation) => boolean): { edge: BordeDeSeparador; pos: number } {
  const ocupadas = new Set(lista.filter((a) => a.kind === 'bookmark' && !a.removed && enMismaPagina(a)).map((a) => Math.round(separadorDe(a).pos * 10)));
  for (let i = 1; i <= 9; i++) if (!ocupadas.has(i)) return { edge: 'right', pos: i / 10 };
  return { edge: 'right', pos: 0.5 };
}

/**
 * Dónde está un separador en el libro, de 0 a 1, para su pestaña en el canto (la página en un PDF, el avance
 * guardado en un EPUB).
 */
export function lugarEnElLibro(a: Pick<LibraryAnnotation, 'locator'>, totalPaginas: number | null): number | null {
  const l = a.locator;
  if (typeof l.page === 'number' && totalPaginas && totalPaginas > 1) return Math.min(1, Math.max(0, (l.page - 1) / (totalPaginas - 1)));
  if (typeof l.fraction === 'number') return Math.min(1, Math.max(0, l.fraction));
  return null;
}

/** Qué sticker incluido es (`<paquete>/<nombre>`, RF-BH13; T290). */
export function stickerDe(a: Pick<LibraryAnnotation, 'content'>): string | null {
  return typeof a.content.sticker === 'string' ? a.content.sticker : null;
}

/** Los stickers quitados de un libro (la charola "Quitados"), el último quitado primero. */
export function quitados(lista: readonly LibraryAnnotation[]): LibraryAnnotation[] {
  return lista.filter((a) => a.kind === 'sticker' && a.removed).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** Ruta de la imagen de una anotación (la misma que arma el servicio al subirla). */
export function rutaDeImagen(a: Pick<LibraryAnnotation, 'content'>): string | null {
  return typeof a.content.path === 'string' ? a.content.path : null;
}

// ─── Subrayados (RF-BH7) ─────────────────────────────────────────────────────

/** Cómo se marca el texto: resaltado (marcatextos), subrayado o tachado. */
export type EstiloDeSubrayado = 'highlight' | 'underline' | 'strike';
export const ESTILOS_DE_SUBRAYADO: readonly EstiloDeSubrayado[] = ['highlight', 'underline', 'strike'];
/** Los colores a la mano al seleccionar; el último que se usó va primero. */
const RAPIDOS = ['yellow', 'lime_green', 'baby_blue', 'pink'];
export const COLORES_RAPIDOS = RAPIDOS.map((id) => PEOPLE_COLORS_DISPLAY.find((c) => c.id === id)?.hex ?? '#F1D35D');
export const TEXTO_MAXIMO_DE_SUBRAYADO = 2000;
export const NOTA_MAXIMA = 1000;

export function estiloDe(a: Pick<LibraryAnnotation, 'content'>): EstiloDeSubrayado {
  const e = a.content.style;
  return e === 'underline' || e === 'strike' ? e : 'highlight';
}

export function notaDe(a: Pick<LibraryAnnotation, 'content'>): string {
  return typeof a.content.note === 'string' ? a.content.note : '';
}

/** Los colores rápidos con el último usado al frente, sin repetir. */
export function coloresRapidos(ultimo: string | null): string[] {
  if (!ultimo) return [...COLORES_RAPIDOS];
  const u = ultimo.toUpperCase();
  return [u, ...COLORES_RAPIDOS.filter((c) => c.toUpperCase() !== u)].slice(0, COLORES_RAPIDOS.length);
}

/** Lo seleccionado es una palabra que se puede definir (RF-BH8): sin espacios y no muy larga. */
export function palabraParaDefinir(texto: string): string | null {
  const limpia = texto.trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return limpia && limpia.length <= 40 && !/\s/.test(limpia) && /^[\p{L}'’-]+$/u.test(limpia) ? limpia : null;
}

/** El ancho de un post-it nuevo, relativo al de la página. */
export const ANCHO_DE_POSTIT = 0.24;
export const TEXTO_MAXIMO_DE_POSTIT = 280;

export const esPegado = (a: Pick<LibraryAnnotation, 'kind'>) => PEGADOS.includes(a.kind);

export function colorDe(a: Pick<LibraryAnnotation, 'content'>): string | null {
  const c = a.content.color;
  return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c.toUpperCase() : null;
}

export function textoDe(a: Pick<LibraryAnnotation, 'content'>): string {
  return typeof a.content.text === 'string' ? a.content.text : '';
}

/** Lo que se manda a guardar de una anotación: la fila completa, para que el último cambio gane entero. */
export function aEntrada(a: LibraryAnnotation): LibraryAnnotationInput {
  return {
    id: a.id,
    item_id: a.item_id,
    kind: a.kind,
    locator: a.locator,
    content: a.content,
    z: a.z,
    removed: a.removed,
    locked: a.locked,
    // Del club de lectura o solo mía (13f, T307); sin el dato, como estaba.
    ...(a.club_id !== undefined ? { club_id: a.club_id } : {}),
  };
}

// ─── Capas (RF-BH16) ─────────────────────────────────────────────────────────

/** La capa de algo recién pegado: encima de todo. */
export function zNueva(lista: readonly Pick<LibraryAnnotation, 'z'>[]): number {
  return lista.reduce((max, a) => Math.max(max, a.z), 0) + 1;
}

/** Traer al frente: encima de lo demás. Si ya lo está, no cambia (no se guarda nada). */
export function zAlFrente(lista: readonly Pick<LibraryAnnotation, 'id' | 'z'>[], id: string): number | null {
  const propia = lista.find((a) => a.id === id);
  if (!propia) return null;
  const otras = lista.filter((a) => a.id !== id);
  if (otras.every((a) => a.z < propia.z)) return null;
  return Math.max(...otras.map((a) => a.z)) + 1;
}

/** Mandar atrás: debajo de lo demás. */
export function zAlFondo(lista: readonly Pick<LibraryAnnotation, 'id' | 'z'>[], id: string): number | null {
  const propia = lista.find((a) => a.id === id);
  if (!propia) return null;
  const otras = lista.filter((a) => a.id !== id);
  if (otras.every((a) => a.z > propia.z)) return null;
  return Math.min(...otras.map((a) => a.z)) - 1;
}

// ─── Panel (RF-BH17) ─────────────────────────────────────────────────────────

export type FiltroDeAnotaciones = { tipo: LibraryAnnotationKind | null; color: string | null };

/** Lo que sale en el panel: lo que está en la página (lo quitado vive en su charola), con el filtro. */
export function filtrarAnotaciones(lista: readonly LibraryAnnotation[], filtro: FiltroDeAnotaciones): LibraryAnnotation[] {
  return lista.filter((a) => !a.removed && (!filtro.tipo || a.kind === filtro.tipo) && (!filtro.color || colorDe(a) === filtro.color));
}

/**
 * Dos CFI en el orden del libro. Se comparan sus pasos como números (`/6/4!/4/2:10` → 6, 4, 4, 2, 10): basta
 * para ordenar puntos del mismo libro, sin el parser completo de foliate.
 */
export function compararCfi(a: string, b: string): number {
  const pasos = (cfi: string) => (cfi.match(/\d+/g) ?? []).map(Number);
  const x = pasos(a);
  const y = pasos(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
}

/**
 * En el orden del libro: página y altura en PDF; en EPUB, el avance y, si empata (el mismo capítulo a la
 * vista), el CFI. Empates, la más vieja primero.
 */
export function ordenarAnotaciones(lista: readonly LibraryAnnotation[]): LibraryAnnotation[] {
  const clave = (l: LibraryLocator) => (l.page != null ? l.page + (l.y ?? 0) : (l.fraction ?? 0));
  return [...lista].sort(
    (a, b) =>
      clave(a.locator) - clave(b.locator) ||
      (a.locator.cfi && b.locator.cfi ? compararCfi(a.locator.cfi, b.locator.cfi) : 0) ||
      a.created_at.localeCompare(b.created_at),
  );
}

/** Los tipos y colores que hay, para ofrecer solo filtros que encuentran algo. */
export function opcionesDeFiltro(lista: readonly LibraryAnnotation[]): { tipos: LibraryAnnotationKind[]; colores: string[] } {
  const visibles = lista.filter((a) => !a.removed);
  const tipos = [...new Set(visibles.map((a) => a.kind))];
  const hay = new Set(visibles.map(colorDe).filter((c): c is string => !!c));
  // En el orden de la paleta; un color que ya no está en ella, al final.
  const enPaleta = COLORES_DE_ANOTACION.map((c) => c.hex.toUpperCase()).filter((h) => hay.has(h));
  return { tipos, colores: [...enPaleta, ...[...hay].filter((h) => !enPaleta.includes(h))] };
}

/** Para ir a una anotación desde el panel: su página en PDF, su CFI en EPUB. */
export function destinoDe(l: LibraryLocator): { page: number } | { cfi: string } | { fraction: number } | null {
  if (l.page != null) return { page: l.page };
  if (l.cfi) return { cfi: l.cfi };
  if (l.fraction != null) return { fraction: l.fraction };
  return null;
}

// ─── Posición (spec 13 §5) ───────────────────────────────────────────────────

const fraccion = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

/**
 * Dónde está un texto seleccionado (RF-BH7), revisado: en PDF, sus rectángulos por renglón y la página donde
 * empieza; en EPUB, su CFI de rango y el avance. Llega del motor por mensajes.
 */
export function localizadorDeTexto(crudo: unknown): LibraryLocator | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const l = crudo as Record<string, unknown>;
  if (typeof l.cfi === 'string' && l.cfi.startsWith('epubcfi(')) return { cfi: l.cfi, ...(fraccion(l.fraction) ? { fraction: l.fraction } : {}) };
  if (!Array.isArray(l.rects) || l.rects.length === 0 || l.rects.length > 400) return null;
  const rects: LibraryTextRect[] = [];
  for (const r of l.rects as Record<string, unknown>[]) {
    if (!r || typeof r.page !== 'number' || !Number.isInteger(r.page) || r.page < 1) return null;
    if (![r.x, r.y, r.w, r.h].every(fraccion)) return null;
    rects.push({ page: r.page, x: r.x as number, y: r.y as number, w: r.w as number, h: r.h as number });
  }
  const page = Math.min(...rects.map((r) => r.page));
  const y = Math.min(...rects.filter((r) => r.page === page).map((r) => r.y));
  const anchor = anclaValida(l.anchor);
  return { page, y, rects, ...(anchor ? { anchor } : {}) };
}

/** El ancla de un subrayado sobre algo pegado (T385): su id y sus renglones, en fracciones del ancho de la pieza. */
function anclaValida(crudo: unknown): LibraryLocator['anchor'] | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const a = crudo as Record<string, unknown>;
  if (typeof a.id !== 'string' || !a.id || a.id.length > 64 || !Array.isArray(a.rects) || !a.rects.length || a.rects.length > 100) return null;
  // En fracciones del ancho de la pieza: arriba y alto pueden pasar de 1 en una pieza más alta que ancha.
  const enAncho = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 20;
  const rects = (a.rects as Record<string, unknown>[])
    .filter((r) => r && fraccion(r.x) && fraccion(r.w) && enAncho(r.y) && enAncho(r.h))
    .map((r) => ({ x: r.x as number, y: r.y as number, w: r.w as number, h: r.h as number }));
  return rects.length ? { id: a.id, rects } : null;
}

/**
 * Una posición de algo pegado, revisada: en PDF página y esquina (0–1) con su ancho; en EPUB, CFI con la
 * x (0–1) y el ancho. Lo que no tenga esa forma no se acepta (llega del motor por mensajes).
 */
export function localizadorPegado(crudo: unknown): LibraryLocator | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const l = crudo as Record<string, unknown>;
  if (!fraccion(l.x) || !fraccion(l.w) || l.w === 0) return null;
  // La proporción (alto entre ancho) de algo estirado; fuera de rango, cuadrado. El motor ya la limita a lo de cada
  // cosa (lo de un libro, de ¼ a 4); en un lienzo, una cinta o un texto de lomo llegan a 0.05 – 20 (T343b, T366).
  const ar = typeof l.ar === 'number' && Number.isFinite(l.ar) && l.ar >= 0.05 && l.ar <= 20 ? { ar: l.ar } : {};
  if (typeof l.page === 'number' && Number.isInteger(l.page) && l.page >= 1) {
    return fraccion(l.y) ? { page: l.page, x: l.x, y: l.y, w: l.w, ...ar } : null;
  }
  if (typeof l.cfi === 'string' && l.cfi.startsWith('epubcfi(')) {
    const dy = typeof l.dy === 'number' && Number.isFinite(l.dy) && Math.abs(l.dy) <= 200 ? { dy: l.dy } : {};
    return { cfi: l.cfi, x: l.x, w: l.w, ...(fraccion(l.fraction) ? { fraction: l.fraction } : {}), ...ar, ...dy };
  }
  return null;
}
