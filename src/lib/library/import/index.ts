import { strFromU8, unzipSync } from 'fflate';

import { leerComic, paginasDeComic } from './comic';
import { colorDeImagen } from './cover-color';
import { leerEpub } from './epub';
import { esFb2, fb2DeZip, leerFb2 } from './fb2';
import { esKindle, formatoKindle, leerKindle } from './kindle';
import { leerPdf } from './pdf';
import type { ArchivoElegido, DatosLibro, FormatoLibro } from './types';

import { LIBRARY_LIMITS } from '@/constants/library';
import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';

export type { ArchivoElegido, DatosLibro, FormatoLibro } from './types';
export { elegirLibro } from './pick';

/**
 * El formato por el contenido y no por el nombre (RF-BL14): un PDF empieza con `%PDF-` (se busca en
 * el primer KB, como hacen los lectores); un EPUB es un zip cuyo primer archivo, `mimetype`, dice
 * `application/epub+zip`. T319: un Kindle dice "BOOKMOBI" en su cabecera; un FB2 es un XML `<FictionBook>`; y entre
 * los zips, el que trae un `.fb2` es un FBZ y el que es puras imágenes, un cómic.
 */
export function formatoDe(bytes: Uint8Array): FormatoLibro | null {
  const inicio = strFromU8(bytes.subarray(0, 1024), true);
  if (inicio.includes('%PDF-')) return 'pdf';
  if (esKindle(bytes)) return formatoKindle(bytes);
  if (esFb2(bytes)) return 'fb2';
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null;
  if (inicio.slice(30, 58).startsWith('mimetypeapplication/epub+zip')) return 'epub';
  const nombres = nombresDeZip(bytes);
  // Algunos EPUB no ponen `mimetype` primero; con su `META-INF/container.xml`, también lo son.
  if (nombres.includes('META-INF/container.xml') || inicio.includes('META-INF/')) return 'epub';
  if (nombres.some((n) => /\.fb2$/i.test(n))) return 'fb2';
  if (paginasDeComic(nombres).length) return 'cbz';
  return null;
}

/** Los nombres de lo que trae un zip, sin descomprimir nada. */
function nombresDeZip(bytes: Uint8Array): string[] {
  const nombres: string[] = [];
  try {
    unzipSync(bytes, {
      filter: (f) => {
        nombres.push(f.name);
        return false;
      },
    });
  } catch {
    return [];
  }
  return nombres;
}


/** El título a partir del nombre del archivo, cuando el archivo no trae uno: "mi_libro-final.pdf" → "mi libro final". */
export function tituloDeNombre(nombre: string): string {
  const base = nombre.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base || nombre;
}

export type LibroLeido = {
  formato: FormatoLibro;
  archivo: ArchivoElegido;
  datos: DatosLibro & { title: string };
  /** Color dominante de la portada (RF-BL13); `null` si no hay imagen. */
  color: string | null;
};

/** Reconoce el formato, revisa candados y saca los datos y el color de portada (RF-BL12 – RF-BL14). */
export async function leerLibro(archivo: ArchivoElegido): Promise<LibroLeido> {
  if (archivo.bytes.length > LIBRARY_LIMITS.fileBytes) throw new AuthUiError(t().errors.libraryFileTooBig);
  const formato = formatoDe(archivo.bytes);
  if (!formato) throw new AuthUiError(t().errors.libraryFormat);
  const datos =
    formato === 'pdf'
      ? await leerPdf(archivo.bytes)
      : formato === 'mobi' || formato === 'azw3'
        ? leerKindle(archivo.bytes)
        : formato === 'fb2'
          ? leerFb2(archivo.bytes[0] === 0x50 ? fb2DeZip(archivo.bytes) : archivo.bytes)
          : formato === 'cbz'
            ? leerComic(archivo.bytes)
            : leerEpub(archivo.bytes);
  const color = datos.cover ? await colorDeImagen(datos.cover.bytes, datos.cover.mime) : null;
  return { formato, archivo, datos: { ...datos, title: datos.title ?? tituloDeNombre(archivo.name) }, color };
}
