/**
 * La vista de un PDF (spec 13g, RF-BX10 – RF-BX11; T326), por libro y en el dispositivo: el recorte de los márgenes
 * (sin recorte, automático o a mano; a mano, el mismo en todas o distinto en impares y pares) y si se parten las
 * dobles páginas de un escaneo. Los recortes son fracciones de la página (o de la mitad, si se parte). Sin React.
 */
export type Recorte = { t: number; r: number; b: number; l: number };
export type ModoDeRecorte = 'none' | 'auto' | 'manual';
export const MODOS_DE_RECORTE: readonly ModoDeRecorte[] = ['none', 'auto', 'manual'];

export type VistaPdf = {
  modo: ModoDeRecorte;
  /** Las impares (o todas, si `separado` es falso). */
  impar: Recorte;
  par: Recorte;
  /** Si las pares llevan su propio recorte. */
  separado: boolean;
  partir: boolean;
  /** Leer el texto del PDF reacomodado, como un EPUB (T327); entonces no se parte ni se recorta. */
  reacomodar: boolean;
};

export const SIN_RECORTE: Recorte = { t: 0, r: 0, b: 0, l: 0 };
export const VISTA_POR_OMISION: VistaPdf = { modo: 'none', impar: SIN_RECORTE, par: SIN_RECORTE, separado: false, partir: false, reacomodar: false };
/** Cuánto se mueve un lado a mano, por toque. */
export const PASO_DE_RECORTE = 0.02;
export const RECORTE_MAXIMO = 0.4;

const lado = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(RECORTE_MAXIMO, Math.max(0, v)) * 1000) / 1000 : 0);

export function recorteValido(r: unknown): Recorte {
  const v = (r ?? {}) as Partial<Recorte>;
  return { t: lado(v.t), r: lado(v.r), b: lado(v.b), l: lado(v.l) };
}

export function vistaValida(valor: unknown): VistaPdf {
  const v = (valor ?? {}) as Partial<VistaPdf>;
  return {
    modo: MODOS_DE_RECORTE.includes(v.modo as ModoDeRecorte) ? (v.modo as ModoDeRecorte) : 'none',
    impar: recorteValido(v.impar),
    par: recorteValido(v.par),
    separado: v.separado === true,
    partir: v.partir === true,
    reacomodar: v.reacomodar === true,
  };
}

/** Lo que se le manda al motor: los recortes que valen ahora (sin recorte, ninguno) y si se parte. */
export function vistaParaElMotor(v: VistaPdf): { odd: Recorte; even: Recorte; split: boolean; reflow: boolean } {
  if (v.reacomodar) return { odd: SIN_RECORTE, even: SIN_RECORTE, split: false, reflow: true };
  if (v.modo === 'none') return { odd: SIN_RECORTE, even: SIN_RECORTE, split: v.partir, reflow: false };
  return { odd: v.impar, even: v.separado ? v.par : v.impar, split: v.partir, reflow: false };
}

/** Mover un lado del recorte un paso, sin pasarse ni dejar menos del 20 % de la página. */
export function moverLado(r: Recorte, cual: keyof Recorte, paso: 1 | -1): Recorte {
  const nuevo = { ...r, [cual]: lado(r[cual] + paso * PASO_DE_RECORTE) };
  const opuesto = ({ t: 'b', b: 't', l: 'r', r: 'l' } as const)[cual];
  if (nuevo[cual] + nuevo[opuesto] > 0.8) return r;
  return nuevo;
}
