import { DIMENSIONS, type Dimension } from '@/constants/dimensions';
import {
  CLARIDAD_MAXIMA,
  elegirPaleta,
  INTENSIDADES_DE_VISION,
  type IntensidadDeVision,
  type Paleta,
  SEVERIDAD,
  TIPOS_DE_VISION,
  type TipoDeVision,
} from '@/lib/color-vision-sim';

/**
 * El ajuste de daltonismo de una persona (spec 05, RF-T12 – RF-T17; T387), guardado en su cuenta: si está encendido,
 * su tipo e intensidad, cuánto separar por claridad, si quiere texturas, los pares que marcó como parecidos en la prueba
 * rápida y los colores que eligió a mano. Sin React.
 */
export type AjusteDeVision = {
  activo: boolean;
  tipo: TipoDeVision;
  intensidad: IntensidadDeVision;
  /** 0 a 2 (RF-T16). */
  claridad: number;
  texturas: boolean;
  parecidos: [string, string][];
  propios: Partial<Record<Dimension, string>>;
};

export const AJUSTE_POR_OMISION: AjusteDeVision = { activo: false, tipo: 'unknown', intensidad: 'moderate', claridad: 0, texturas: false, parecidos: [], propios: {} };

const HEX = /^#[0-9A-F]{6}$/i;
const MAX_PARECIDOS = 21;

export function ajusteValido(valor: unknown): AjusteDeVision {
  const v = (valor ?? {}) as Partial<AjusteDeVision>;
  const claridad = typeof v.claridad === 'number' && Number.isFinite(v.claridad) ? Math.min(CLARIDAD_MAXIMA, Math.max(0, Math.round(v.claridad))) : 0;
  const parecidos = (Array.isArray(v.parecidos) ? v.parecidos : [])
    .filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && HEX.test(String(p[0])) && HEX.test(String(p[1])))
    .map(([a, b]) => [a.toUpperCase(), b.toUpperCase()] as [string, string])
    .slice(-MAX_PARECIDOS);
  const propios = Object.fromEntries(
    DIMENSIONS.flatMap((d) => {
      const c = (v.propios as Record<string, unknown> | undefined)?.[d.key];
      return typeof c === 'string' && HEX.test(c) ? [[d.key, c.toUpperCase()]] : [];
    }),
  ) as Partial<Record<Dimension, string>>;
  return {
    activo: v.activo === true,
    tipo: TIPOS_DE_VISION.includes(v.tipo as TipoDeVision) ? (v.tipo as TipoDeVision) : 'unknown',
    intensidad: INTENSIDADES_DE_VISION.includes(v.intensidad as IntensidadDeVision) ? (v.intensidad as IntensidadDeVision) : 'moderate',
    claridad,
    texturas: v.texturas === true,
    parecidos,
    propios,
  };
}

/** La intensidad de Machado que corresponde (la monocromía va completa; "No sé" no simula). */
export const severidadDe = (a: Pick<AjusteDeVision, 'tipo' | 'intensidad'>) => (a.tipo === 'mono' ? 1 : a.tipo === 'unknown' ? 0 : SEVERIDAD[a.intensidad]);

/** La paleta de la persona: la que mejor se separa para su visión, con los colores que eligió a mano encima. */
export function paletaDe(a: AjusteDeVision): Paleta | null {
  if (!a.activo) return null;
  const elegida = elegirPaleta({ tipo: a.tipo, severidad: severidadDe(a), claridad: a.claridad, parecidos: a.parecidos });
  return { ...elegida, ...a.propios };
}
