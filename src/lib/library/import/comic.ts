import { strFromU8, unzipSync } from 'fflate';

import { entidades } from './epub';
import type { DatosLibro } from './types';

import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';

/**
 * Cómic (spec 13g, RF-BX2; T319): un CBZ es un zip de imágenes, una por página, en el orden de sus nombres. A veces
 * trae `ComicInfo.xml` con el título, la serie y quién lo escribió. Se lee como páginas fijas (foliate,
 * `comic-book.js`).
 */

const IMAGEN = /\.(jpe?g|png|gif|webp|avif)$/i;
/** Lo que no es página: carpetas de macOS y archivos ocultos. */
const IGNORAR = /(^|\/)(__MACOSX|\.)/;
const porNombre = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/** Los nombres de las páginas de un zip, en orden; vacío si no es un cómic. */
export function paginasDeComic(nombres: readonly string[]): string[] {
  return nombres.filter((n) => IMAGEN.test(n) && !IGNORAR.test(n)).sort(porNombre);
}

const etiqueta = (xml: string, nombre: string) => {
  const m = new RegExp(`<${nombre}\\b[^>]*>([\\s\\S]*?)</${nombre}>`, 'i').exec(xml)?.[1];
  return m ? entidades(m).replace(/\s+/g, ' ').trim() : '';
};

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif' };

/** La ficha de un cómic: de su `ComicInfo.xml` si lo trae; la portada es la primera página. */
export function leerComic(bytes: Uint8Array): DatosLibro {
  const nombres: string[] = [];
  let info: Uint8Array | undefined;
  try {
    // Una pasada para los nombres (sin descomprimir) y el ComicInfo, que es chico.
    const fichas = unzipSync(bytes, {
      filter: (f) => {
        nombres.push(f.name);
        return /(^|\/)ComicInfo\.xml$/i.test(f.name);
      },
    });
    info = Object.values(fichas)[0];
  } catch (e) {
    throw new AuthUiError(t().errors.libraryDamaged, e);
  }
  const paginas = paginasDeComic(nombres);
  if (!paginas.length) throw new AuthUiError(t().errors.libraryDamaged);
  const xml = info ? strFromU8(info) : '';
  const serie = etiqueta(xml, 'Series');
  const numero = Number.parseFloat(etiqueta(xml, 'Number'));
  const titulo = etiqueta(xml, 'Title') || serie;
  const portada = unzipSync(bytes, { filter: (f) => f.name === paginas[0] })[paginas[0]];
  const ext = (/\.([a-z]+)$/i.exec(paginas[0])?.[1] ?? 'jpg').toLowerCase();
  return {
    title: titulo || undefined,
    authors: etiqueta(xml, 'Writer')
      .split(/\s*,\s*/)
      .filter(Boolean),
    genres: etiqueta(xml, 'Genre')
      .split(/\s*,\s*/)
      .filter(Boolean),
    pageCount: paginas.length,
    cover: portada ? { bytes: portada, mime: MIME[ext] ?? 'image/jpeg', ext: ext === 'jpeg' ? 'jpg' : ext } : null,
    serie: serie ? { nombre: serie, numero: Number.isFinite(numero) ? numero : null } : null,
    ...(etiqueta(xml, 'Publisher') ? { editorial: etiqueta(xml, 'Publisher') } : {}),
    ...(etiqueta(xml, 'Summary') ? { sinopsis: etiqueta(xml, 'Summary') } : {}),
  };
}
