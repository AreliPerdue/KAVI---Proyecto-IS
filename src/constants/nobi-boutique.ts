import type { ColorScheme } from './theme';

/**
 * La boutique de "Personalizar a Nobi" (spec 03 RF-A15; T410): sus colores por esquema y su geometría en un lienzo de
 * 1600 × 900. De día es blanca con luces durazno; de noche, gris oscuro casi negro con luces cálidas (Areli pidió que
 * ninguna de las dos fuera lila).
 */
export type ColoresBoutique = {
  pared1: string; pared2: string; techo: string;
  gelatina: string; gelatinaOpacidad: number;
  columnaLuz: string; columnaBorde: string;
  nicho1: string; nicho2: string; nichoBrillo: string; nichoBrilloOpacidad: number; repisa: string;
  piso1: string; piso2: string;
  pedestal1: string; pedestal2: string; pedestalLado: string;
  luz: string; halo: string; haloOpacidad: number;
  bolsa1: string; bolsa2: string; bolsaLado: string; pliegue: string; asa: string; papel: string; liston: string;
  sombra: string;
  // Interfaz encima de la escena
  tinta: string; tinta2: string; contorno: string; vidrio: string; vidrioBorde: string; vidrio2: string;
  panel: string; muestra: string; seleccion: string; sobreSeleccion: string;
};

export const COLORES_BOUTIQUE: Readonly<Record<ColorScheme, ColoresBoutique>> = {
  light: {
    pared1: '#FAF8F7', pared2: '#EAE5E3', techo: '#F4F0EE',
    gelatina: '#E8CFC4', gelatinaOpacidad: 0.32,
    columnaLuz: '#FFFFFF', columnaBorde: '#DCD4D1',
    nicho1: '#E3DBD8', nicho2: '#F2EEEC', nichoBrillo: '#FFDCC4', nichoBrilloOpacidad: 0.9, repisa: '#FFFFFF',
    piso1: '#F4F0EE', piso2: '#E2DBD8',
    pedestal1: '#FFFFFF', pedestal2: '#EFEAE8', pedestalLado: '#E3DCD9',
    luz: '#FFF8F2', halo: '#FFA884', haloOpacidad: 0.9,
    bolsa1: '#FFFFFF', bolsa2: '#F1E6E1', bolsaLado: '#E4D6CF', pliegue: '#C7A99C', asa: '#D8BFB3', papel: '#FFFDFB', liston: '#F3C9B8',
    sombra: '#281E19',
    tinta: '#131313', tinta2: '#565656', contorno: '#131313', vidrio: 'rgba(255, 255, 255, 0.55)',
    vidrioBorde: 'rgba(255, 255, 255, 0.9)', vidrio2: 'rgba(255, 255, 255, 0.55)', panel: 'rgba(255, 255, 255, 0.28)',
    muestra: 'rgba(255, 255, 255, 0.6)', seleccion: '#131313', sobreSeleccion: '#F2F2F2',
  },
  dark: {
    pared1: '#1A1A1A', pared2: '#0E0E0E', techo: '#151515',
    gelatina: '#EDE7E2', gelatinaOpacidad: 0.06,
    columnaLuz: '#353535', columnaBorde: '#151515',
    nicho1: '#0B0B0B', nicho2: '#161616', nichoBrillo: '#FFC8A0', nichoBrilloOpacidad: 0.28, repisa: '#2C2C2C',
    piso1: '#171717', piso2: '#090909',
    pedestal1: '#323232', pedestal2: '#161616', pedestalLado: '#0F0F0F',
    luz: '#FFF4E8', halo: '#FFBA8C', haloOpacidad: 0.7,
    bolsa1: '#4A4A4E', bolsa2: '#333336', bolsaLado: '#27272A', pliegue: '#5C5C61', asa: '#8E8E94', papel: '#5A5A5F', liston: '#6E6A68',
    sombra: '#000000',
    tinta: '#F2F2F2', tinta2: '#ABABAB', contorno: '#F2F2F2', vidrio: 'rgba(40, 40, 40, 0.5)',
    vidrioBorde: 'rgba(255, 255, 255, 0.14)', vidrio2: 'rgba(255, 255, 255, 0.08)', panel: 'rgba(20, 20, 20, 0.38)',
    muestra: 'rgba(255, 255, 255, 0.08)', seleccion: '#F2F2F2', sobreSeleccion: '#131313',
  },
};

export const LIENZO_BOUTIQUE = { ancho: 1600, alto: 900 } as const;
export const PEDESTAL = { cx: 1115, cy: 778, rx: 390, ry: 58, alto: 34 } as const;
/** Ancho del Nobi sobre el pedestal, en unidades del lienzo. */
export const ANCHO_NOBI_BOUTIQUE = 470;

export const TECHO = 'M-200 -200 H1800 V300 C1500 360, 1200 372, 1000 372 C760 372, 300 350, -200 290 Z';
export const ORILLA_TECHO = 'M-200 290 C300 350, 760 372, 1000 372 C1200 372, 1500 360, 1800 300';
export const ORILLA_TECHO_2 = 'M-200 248 C300 306, 760 326, 1000 326 C1200 326, 1500 316, 1800 258';
export const PISO = 'M-200 712 C300 704, 900 700, 1800 712 V1700 H-200 Z';
export const ORILLA_PISO = 'M-200 712 C300 704, 900 700, 1800 712';

/** Gelatinas (las capas del Nobi en grande): dónde, de qué tamaño y con qué giro. */
export const GELATINAS_TECHO = [
  { x: 1040, y: 40, escala: 1.15, giro: 0, tenue: false },
  { x: 240, y: -40, escala: 0.75, giro: -20, tenue: true },
] as const;
export const GELATINAS_PISO = [
  { x: 160, y: 980, escala: 0.9, giro: 30, tenue: false },
  { x: 1520, y: 1010, escala: 1, giro: -15, tenue: false },
] as const;

export const COLUMNAS = [{ x: 585, w: 62 }, { x: 815, w: 72 }, { x: 1330, w: 72 }, { x: 1540, w: 62 }] as const;

/** Nichos en arco con dos repisas; en cada repisa, una bolsa grande ('b') y a veces una cajita ('c'). */
export type CosaDeRepisa = { tipo: 'b' | 'c'; x: number; w: number; h: number; papel?: boolean };
export const ARCO = { arriba: 392, abajo: 650, repisas: [520, 640] } as const;
export const NICHOS: readonly { cx: number; w: number; repisas: readonly (readonly CosaDeRepisa[])[] }[] = [
  { cx: 470, w: 150, repisas: [[{ tipo: 'b', x: 26, w: 86, h: 56, papel: true }, { tipo: 'c', x: 98, w: 34, h: 24 }], [{ tipo: 'b', x: 30, w: 90, h: 60 }]] },
  { cx: 700, w: 150, repisas: [[{ tipo: 'b', x: 22, w: 84, h: 54, papel: true }, { tipo: 'b', x: 92, w: 34, h: 30 }], [{ tipo: 'b', x: 26, w: 96, h: 62 }]] },
  { cx: 1440, w: 140, repisas: [[{ tipo: 'b', x: 30, w: 80, h: 52, papel: true }, { tipo: 'c', x: 12, w: 48, h: 26 }], [{ tipo: 'b', x: 28, w: 84, h: 58 }]] },
  { cx: 1640, w: 140, repisas: [[{ tipo: 'b', x: 34, w: 80, h: 56 }], [{ tipo: 'b', x: 42, w: 76, h: 52 }, { tipo: 'c', x: 22, w: 52, h: 26 }]] },
];

/**
 * El encuadre del lienzo según la pantalla: en ancha, la sala completa con el pedestal a la derecha (el panel va a la
 * izquierda); apilado (teléfono o tablet en vertical), el pedestal al centro y más arriba, porque la hoja de opciones
 * tapa la mitad de abajo. Devuelve el `viewBox` y la escala (pixeles por unidad del lienzo).
 */
export function encuadreBoutique(
  W: number,
  H: number,
  apilado = W <= 760,
): { x: number; y: number; w: number; h: number; escala: number } {
  const a = W / H;
  let x: number;
  let y: number;
  let w: number;
  let h: number;
  if (apilado) {
    h = 1500;
    w = h * a;
    x = PEDESTAL.cx - w / 2;
    y = PEDESTAL.cy - 0.46 * h;
  } else {
    // Al lado del panel siempre cabe la sala completa a lo ancho; en pantallas menos apaisadas (una tablet
    // acostada) se ve más techo y más piso en vez de agrandar el Nobi hasta cortar el pedestal.
    w = 1600;
    h = w / a;
    x = 0;
    y = (900 - h) * 0.35;
  }
  return { x, y, w, h, escala: W / w };
}
