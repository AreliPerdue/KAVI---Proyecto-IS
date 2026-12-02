import type { EntradaDeIndice } from '@/lib/library/reader-protocol';

/**
 * Cuánto falta (spec 13g, RF-BX8; T324): del capítulo y del libro. Sin React.
 *
 * - **Capítulo:** en PDF, las páginas hasta la siguiente entrada del índice (o hasta el final); en un libro que se
 *   reacomoda, los minutos que estima foliate por la cantidad de texto que queda en el capítulo.
 * - **Libro:** con tu ritmo cuando ya hay con qué medirlo (10 minutos leídos y al menos 3 % avanzado: lo leído entre lo
 *   avanzado, por lo que falta); si no, en EPUB el estimado de foliate. En PDF, sin ritmo, no se estima.
 */
export type FaltaDelCapitulo = { paginas: number } | { minutos: number } | null;

const MIN_SEGUNDOS = 600;
const MIN_AVANCE = 0.03;

export function faltaDelCapitulo({
  pagina,
  total,
  indice,
  minutosDelCapitulo,
}: {
  pagina?: number;
  total?: number;
  indice: readonly EntradaDeIndice[];
  /** De foliate, en un libro que se reacomoda. */
  minutosDelCapitulo?: number;
}): FaltaDelCapitulo {
  if (typeof minutosDelCapitulo === 'number' && Number.isFinite(minutosDelCapitulo)) return { minutos: Math.max(0, Math.ceil(minutosDelCapitulo)) };
  if (!pagina || !total) return null;
  const paginas = indice.flatMap((x) => (x.page ? [x.page] : []));
  if (!paginas.length) return null;
  // Contando la página donde vas: en la 5, con el siguiente capítulo en la 8, faltan la 5, la 6 y la 7.
  const siguiente = paginas.filter((n) => n > pagina).sort((a, b) => a - b)[0] ?? total + 1;
  return { paginas: siguiente - pagina };
}

/** Segundos que faltan del libro, o `null` si no hay con qué estimarlo. */
export function faltaDelLibro({ fraccion, segundosLeidos, minutosDelLibro }: { fraccion: number; segundosLeidos: number; minutosDelLibro?: number }): number | null {
  if (fraccion >= 0.999) return null;
  if (segundosLeidos >= MIN_SEGUNDOS && fraccion >= MIN_AVANCE) return Math.round((segundosLeidos / fraccion) * (1 - fraccion));
  if (typeof minutosDelLibro === 'number' && Number.isFinite(minutosDelLibro) && minutosDelLibro > 0) return Math.round(minutosDelLibro * 60);
  return null;
}
