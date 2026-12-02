import { estiloDe, notaDe, textoDe } from '@/lib/library/annotations';
import type { EntradaDeIndice } from '@/lib/library/reader-protocol';
import type { LibraryAnnotation } from '@/types/domain';

/**
 * Exportar lo anotado de un libro (spec 13g, RF-BX9; T325): subrayados (con su nota) y lo escrito en post-its,
 * cuadros de texto y notas, en el orden del libro, agrupado por capítulo y con la página (PDF) o el porcentaje (EPUB)
 * de cada uno. En Markdown o en texto. Sin React.
 */
export type FormatoDeExportacion = 'md' | 'txt';

export type TextosDeExportacion = {
  by: (autores: string) => string;
  page: (n: number) => string;
  percent: (n: number) => string;
  styles: Record<'highlight' | 'underline' | 'strike', string>;
  note: string;
  kinds: Record<'postit' | 'textbox' | 'note', string>;
  noChapter: string;
  empty: string;
};

const EXPORTABLES = ['highlight', 'postit', 'textbox', 'note'] as const;
type Exportable = (typeof EXPORTABLES)[number];

/** En un EPUB, la sección del CFI (`epubcfi(/6/8!…)` es la sección 3). */
export function seccionDeCfi(cfi: string | undefined): number | null {
  const m = cfi ? /^epubcfi\(\/6\/(\d+)/.exec(cfi) : null;
  return m ? Number(m[1]) / 2 - 1 : null;
}

/** El capítulo de una anotación: el último del índice que empieza antes (por página en PDF, por sección en EPUB). */
function capituloDe(a: LibraryAnnotation, indice: readonly EntradaDeIndice[]): string | null {
  const pagina = a.locator.page;
  const seccion = seccionDeCfi(a.locator.cfi);
  let mejor: EntradaDeIndice | null = null;
  for (const x of indice) {
    const antes = pagina && x.page ? x.page <= pagina : seccion !== null && x.section !== undefined ? x.section <= seccion : false;
    if (antes) mejor = x;
  }
  return mejor?.label ?? null;
}

/** Para ordenar en el orden del libro: página y altura en PDF; sección y avance en EPUB. */
function lugar(a: LibraryAnnotation): [number, number] {
  if (a.locator.page) return [a.locator.page, a.locator.y ?? 0];
  return [seccionDeCfi(a.locator.cfi) ?? 0, a.locator.fraction ?? 0];
}

export function exportarAnotaciones({
  titulo,
  autores,
  anotaciones,
  indice,
  formato,
  textos,
}: {
  titulo: string;
  autores: readonly string[];
  anotaciones: readonly LibraryAnnotation[];
  indice: readonly EntradaDeIndice[];
  formato: FormatoDeExportacion;
  textos: TextosDeExportacion;
}): string {
  const md = formato === 'md';
  const lista = anotaciones
    .filter((a) => !a.removed && (EXPORTABLES as readonly string[]).includes(a.kind) && textoDe(a).trim())
    .sort((a, b) => {
      const [x1, y1] = lugar(a);
      const [x2, y2] = lugar(b);
      return x1 - x2 || y1 - y2;
    });
  const lineas: string[] = [md ? `# ${titulo}` : titulo];
  if (autores.length) lineas.push(md ? `*${textos.by(autores.join(', '))}*` : textos.by(autores.join(', ')));
  lineas.push('');
  if (!lista.length) return [...lineas, textos.empty, ''].join('\n');
  let capituloActual: string | null | undefined;
  for (const a of lista) {
    const capitulo = capituloDe(a, indice);
    if (capitulo !== capituloActual && (indice.length || capituloActual === undefined)) {
      if (indice.length) lineas.push(md ? `## ${capitulo ?? textos.noChapter}` : `— ${capitulo ?? textos.noChapter} —`, '');
      capituloActual = capitulo;
    }
    const donde = a.locator.page ? textos.page(a.locator.page) : typeof a.locator.fraction === 'number' ? textos.percent(Math.round(a.locator.fraction * 100)) : null;
    const texto = textoDe(a).trim();
    const tipo = a.kind === 'highlight' ? textos.styles[estiloDe(a)] : textos.kinds[a.kind as Exclude<Exportable, 'highlight'>];
    const detalle = [donde, tipo].filter(Boolean).join(' · ');
    if (a.kind === 'highlight') {
      lineas.push(md ? texto.split('\n').map((l) => `> ${l}`).join('\n') : `«${texto}»`);
    } else {
      lineas.push(texto);
    }
    lineas.push(md ? `*${detalle}*` : `(${detalle})`);
    const nota = a.kind === 'highlight' ? notaDe(a).trim() : '';
    if (nota) lineas.push(md ? `**${textos.note}:** ${nota}` : `${textos.note}: ${nota}`);
    lineas.push('');
  }
  return lineas.join('\n');
}
