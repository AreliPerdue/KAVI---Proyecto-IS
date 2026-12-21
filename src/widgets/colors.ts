/**
 * Los colores de los widgets salen de los tokens de la app (kavi-design): el widget se pinta en claro y en oscuro según
 * el teléfono. Solo hex: el widget no entiende otra cosa.
 */
import { Colors } from '@/constants/theme';

export type Esquema = 'light' | 'dark';

export function coloresDe(esquema: Esquema) {
  const c = Colors[esquema];
  return {
    fondo: c.background as `#${string}`,
    superficie: c.surface as `#${string}`,
    borde: c.border as `#${string}`,
    texto: c.text as `#${string}`,
    texto2: c.textSecondary as `#${string}`,
    texto3: c.textTertiary as `#${string}`,
    tinta: c.ink as `#${string}`,
    sobreTinta: c.onInk as `#${string}`,
    neutro: c.neutralActivity as `#${string}`,
  };
}

/** Un color guardado (de una actividad, lista o portada) si es hex; si no, el que se pide. */
export function hexO(color: string | null | undefined, otro: `#${string}`): `#${string}` {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? (color as `#${string}`) : otro;
}
