import { DIMENSIONS, type Dimension } from '@/constants/dimensions';
import { MATRICES_MACHADO } from '@/lib/color-vision-matrices';

/**
 * Daltonismo por tipo e intensidad (spec 05, RF-T12 – RF-T16; T386), sin React.
 *
 * - **Simular:** cómo ve un color alguien con ese tipo e intensidad. Protán, deután y tritán con las matrices de
 *   Machado (2009) sobre RGB lineal; la monocromía, por la luminancia (todo en grises).
 * - **Elegir la paleta:** de unos colores seguros conocidos (Paul Tol, Okabe-Ito), los 7 que más se separan *vistos
 *   con esa visión* (distancia en OKLab de los colores simulados), dejando a cada dimensión el más parecido a su tono
 *   de siempre. "Separar por claridad" pesa más la diferencia entre claro y oscuro. Los pares que la persona marcó
 *   como parecidos en la prueba rápida cuentan como iguales, así que se separan.
 */
export type TipoDeVision = 'unknown' | 'protan' | 'deutan' | 'tritan' | 'mono';
export const TIPOS_DE_VISION: readonly TipoDeVision[] = ['unknown', 'protan', 'deutan', 'tritan', 'mono'];
export type IntensidadDeVision = 'mild' | 'moderate' | 'strong';
export const INTENSIDADES_DE_VISION: readonly IntensidadDeVision[] = ['mild', 'moderate', 'strong'];
/** Leve, moderada y fuerte en la escala de Machado (0 – 1; 1 es la "-anopía"). */
export const SEVERIDAD: Record<IntensidadDeVision, number> = { mild: 0.4, moderate: 0.7, strong: 1 };
/** Cuánto pesa la claridad al separar colores (RF-T16): 0 = normal, 2 = el doble. */
export const CLARIDAD_MAXIMA = 2;

// ─── Color ───────────────────────────────────────────────────────────────────

type Rgb = [number, number, number];

export function hexARgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
}

export function rgbAHex([r, g, b]: Rgb): string {
  const c = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

const aLineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const aSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** OKLab (Ottosson 2020): una distancia en él se parece a la que percibimos. */
export function oklab(hex: string): Rgb {
  const [r, g, b] = hexARgb(hex).map(aLineal);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Cómo ve un color alguien con ese tipo e intensidad (0 – 1). */
export function simular(hex: string, tipo: TipoDeVision, severidad: number): string {
  if (tipo === 'unknown' || severidad <= 0) return hex.toUpperCase();
  const lineal = hexARgb(hex).map(aLineal) as Rgb;
  if (tipo === 'mono') {
    const y = 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2];
    return rgbAHex([y, y, y].map(aSrgb) as Rgb);
  }
  // Entre las dos matrices precalculadas más cercanas (pasos de 0.1).
  const pasos = MATRICES_MACHADO[tipo];
  const x = Math.min(1, Math.max(0, severidad)) * 10;
  const a = pasos[Math.floor(x)];
  const b = pasos[Math.min(10, Math.ceil(x))];
  const t = x - Math.floor(x);
  const fila = (i: number) => lineal.reduce((suma, v, j) => suma + v * (a[i][j] * (1 - t) + b[i][j] * t), 0);
  return rgbAHex([fila(0), fila(1), fila(2)].map((v) => aSrgb(Math.min(1, Math.max(0, v)))) as Rgb);
}

/** La distancia entre dos colores vistos con esa visión, pesando más la claridad si se pide. */
export function distancia(a: string, b: string, tipo: TipoDeVision, severidad: number, claridad = 0): number {
  const [l1, a1, b1] = oklab(simular(a, tipo, severidad));
  const [l2, a2, b2] = oklab(simular(b, tipo, severidad));
  const peso = 1 + claridad;
  return Math.hypot((l1 - l2) * peso, a1 - a2, b1 - b2);
}

// ─── Paleta ──────────────────────────────────────────────────────────────────

/**
 * Colores de donde se elige: las paletas "bright", "vibrant", "muted" y "high contrast" de Paul Tol y la de Okabe-Ito,
 * pensadas para daltonismo, más unos claros y oscuros para separar por claridad.
 */
export const CANDIDATOS: readonly string[] = [
  // Paul Tol bright
  '#4477AA', '#66CCEE', '#228833', '#CCBB44', '#EE6677', '#AA3377', '#BBBBBB',
  // Paul Tol vibrant
  '#0077BB', '#33BBEE', '#009988', '#EE7733', '#CC3311', '#EE3377',
  // Paul Tol muted
  '#332288', '#88CCEE', '#44AA99', '#117733', '#999933', '#DDCC77', '#CC6677', '#882255', '#AA4499',
  // Paul Tol high contrast
  '#004488', '#DDAA33', '#BB5566',
  // Okabe-Ito
  '#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7',
  // Claros y oscuros
  '#222255', '#225555', '#663333', '#555555', '#FFEE99', '#BBCCEE', '#CCEEFF', '#EEBBDD',
];

export type Paleta = Record<Dimension, string>;
/** La paleta segura de siempre (RF-T8): de ella se parte. */
export const PALETA_SEGURA: Paleta = Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.colorblind])) as Paleta;

/** Un medidor de distancias para una visión: cada color se simula una sola vez (elegir la paleta lo pide miles). */
function medidor(tipo: TipoDeVision, severidad: number, claridad: number) {
  const vistos = new Map<string, Rgb>();
  const lab = (hex: string) => {
    let v = vistos.get(hex);
    if (!v) {
      v = oklab(simular(hex, tipo, severidad));
      vistos.set(hex, v);
    }
    return v;
  };
  const peso = 1 + claridad;
  return (a: string, b: string) => {
    const [l1, a1, b1] = lab(a);
    const [l2, a2, b2] = lab(b);
    return Math.hypot((l1 - l2) * peso, a1 - a2, b1 - b2);
  };
}

/** La menor distancia entre dos colores de la paleta, vistos con esa visión (lo que hay que hacer grande). */
export function menorDistancia(
  colores: readonly string[],
  tipo: TipoDeVision,
  severidad: number,
  claridad = 0,
  parecidos: readonly (readonly [string, string])[] = [],
  medir = medidor(tipo, severidad, claridad),
): number {
  const confusos = new Set(parecidos.map(([a, b]) => clave(a, b)));
  let menor = Infinity;
  for (let i = 0; i < colores.length; i++) {
    for (let j = i + 1; j < colores.length; j++) {
      const d = confusos.has(clave(colores[i], colores[j])) ? 0 : medir(colores[i], colores[j]);
      if (d < menor) menor = d;
    }
  }
  return menor;
}

const clave = (a: string, b: string) => [a.toUpperCase(), b.toUpperCase()].sort().join('|');

/**
 * Los 7 colores que más se separan para esa visión: se parte de la paleta segura y se cambia un color a la vez por el
 * candidato que más agranda la menor distancia, hasta que ya no mejora. Después se le da a cada dimensión el que más se
 * parece a su tono de siempre (de las 5040 formas de repartirlos, la de menor diferencia total).
 */
export function elegirPaleta({
  tipo,
  severidad,
  claridad = 0,
  parecidos = [],
}: {
  tipo: TipoDeVision;
  severidad: number;
  claridad?: number;
  parecidos?: readonly (readonly [string, string])[];
}): Paleta {
  if (tipo === 'unknown' && !claridad && !parecidos.length) return { ...PALETA_SEGURA };
  return repartir(separar(DIMENSIONS.map((d) => d.colorblind), tipo, severidad, claridad, parecidos));
}

/**
 * Colores para personas (RF-T18; T390): `n` colores que se separan para esa visión, partiendo de los de siempre para
 * personas con daltonismo (`inicial`).
 */
export function elegirColores(inicial: readonly string[], tipo: TipoDeVision, severidad: number, claridad = 0): string[] {
  if (tipo === 'unknown' && !claridad) return [...inicial];
  return separar(inicial, tipo, severidad, claridad, []);
}

/** Cambia un color a la vez por el candidato que más agranda la menor distancia, hasta que ya no mejora. */
function separar(inicial: readonly string[], tipo: TipoDeVision, severidad: number, claridad: number, parecidos: readonly (readonly [string, string])[]): string[] {
  const usados = [...inicial];
  const distancias = medidor(tipo, severidad, claridad);
  const medir = (lista: string[]) => menorDistancia(lista, tipo, severidad, claridad, parecidos, distancias);
  let mejor = medir(usados);
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    let cambio: { i: number; c: string; d: number } | null = null;
    for (let i = 0; i < usados.length; i++) {
      for (const c of CANDIDATOS) {
        if (usados.includes(c)) continue;
        const prueba = usados.map((x, k) => (k === i ? c : x));
        const d = medir(prueba);
        if (d > mejor + 1e-4 && (!cambio || d > cambio.d)) cambio = { i, c, d };
      }
    }
    if (!cambio) break;
    usados[cambio.i] = cambio.c;
    mejor = cambio.d;
  }
  return usados;
}

/** A cada dimensión, el color más parecido a su tono de siempre (sin simular): menor diferencia total. */
function repartir(colores: readonly string[]): Paleta {
  const originales = DIMENSIONS.map((d) => oklab(d.color));
  const propios = colores.map(oklab);
  const costo = originales.map((o) => propios.map((p) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2])));
  let mejor: { orden: number[]; total: number } | null = null;
  const probar = (orden: number[], restantes: number[], total: number) => {
    if (mejor && total >= mejor.total) return;
    if (!restantes.length) {
      mejor = { orden, total };
      return;
    }
    const i = orden.length;
    for (const j of restantes) probar([...orden, j], restantes.filter((x) => x !== j), total + costo[i][j]);
  };
  probar([], colores.map((_, j) => j), 0);
  const orden = (mejor as { orden: number[] } | null)?.orden ?? colores.map((_, j) => j);
  return Object.fromEntries(DIMENSIONS.map((d, i) => [d.key, colores[orden[i]]])) as Paleta;
}

/** Para "¿Los distingues?" (RF-T14): los pares de dimensiones, del más parecido al más distinto para esa visión. */
export function paresMasParecidos(paleta: Paleta, tipo: TipoDeVision, severidad: number, claridad = 0): [Dimension, Dimension][] {
  const claves = DIMENSIONS.map((d) => d.key);
  const pares: { par: [Dimension, Dimension]; d: number }[] = [];
  for (let i = 0; i < claves.length; i++) {
    for (let j = i + 1; j < claves.length; j++) pares.push({ par: [claves[i], claves[j]], d: distancia(paleta[claves[i]], paleta[claves[j]], tipo, severidad, claridad) });
  }
  return pares.sort((a, b) => a.d - b.d).map((x) => x.par);
}

/**
 * Para elegir el color de una dimensión a mano (RF-T15): los candidatos, del que mejor se distingue de los otros colores
 * de la paleta (vistos con esa visión) al que peor. `bien` dice cuántos se separan lo suficiente.
 */
export function porDistincion(otros: readonly string[], tipo: TipoDeVision, severidad: number, claridad = 0): { colores: string[]; bien: number } {
  const medir = medidor(tipo, severidad, claridad);
  const lista = CANDIDATOS.filter((c) => !otros.includes(c)).map((c) => ({ c, d: Math.min(...otros.map((o) => medir(c, o))) }));
  lista.sort((a, b) => b.d - a.d);
  return { colores: lista.map((x) => x.c), bien: lista.filter((x) => x.d >= SE_DISTINGUE).length };
}

/** Desde qué distancia (OKLab, simulada) dos colores se distinguen bien en una mirada rápida. */
export const SE_DISTINGUE = 0.1;
