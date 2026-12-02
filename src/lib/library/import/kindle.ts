import { strFromU8 } from 'fflate';

import type { DatosLibro } from './types';

import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';

/**
 * Kindle sin candado (spec 13g, RF-BX1; T319): MOBI y AZW3. Los dos son una base de datos de Palm ("BOOKMOBI"):
 * una lista de registros, el primero con la cabecera del libro (MOBI) y sus datos extra (EXTH: título, autores,
 * portada…). Aquí solo se lee la ficha y la portada; el texto lo abre foliate en el motor (`mobi.js`).
 */

const u16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

/** Si los bytes son un libro de Kindle (MOBI o AZW3). */
export const esKindle = (b: Uint8Array) => b.length > 78 && strFromU8(b.subarray(60, 68), true) === 'BOOKMOBI';

type Cabecera = { registros: number[]; r0: number; version: number; cifrado: number; utf8: boolean; exth: Map<number, Uint8Array[]>; primeraImagen: number; nombre: string };

function cabecera(b: Uint8Array): Cabecera {
  const cuantos = u16(b, 76);
  const registros = Array.from({ length: cuantos }, (_, i) => u32(b, 78 + i * 8));
  const r0 = registros[0];
  if (!cuantos || r0 + 132 > b.length || strFromU8(b.subarray(r0 + 16, r0 + 20), true) !== 'MOBI') throw new AuthUiError(t().errors.libraryDamaged);
  const largoMobi = u32(b, r0 + 20);
  const utf8 = u32(b, r0 + 28) === 65001;
  const texto = (bytes: Uint8Array) => (utf8 ? strFromU8(bytes) : strFromU8(bytes, true));
  const exth = new Map<number, Uint8Array[]>();
  if (u32(b, r0 + 128) & 0x40) {
    const inicio = r0 + 16 + largoMobi;
    if (strFromU8(b.subarray(inicio, inicio + 4), true) === 'EXTH') {
      let i = inicio + 12;
      for (let n = u32(b, inicio + 8); n > 0 && i + 8 <= b.length; n--) {
        const tipo = u32(b, i);
        const largo = u32(b, i + 4);
        if (largo < 8) break;
        exth.set(tipo, [...(exth.get(tipo) ?? []), b.subarray(i + 8, i + largo)]);
        i += largo;
      }
    }
  }
  const desde = r0 + u32(b, r0 + 84);
  return {
    registros,
    r0,
    version: u32(b, r0 + 36),
    cifrado: u16(b, r0 + 12),
    utf8,
    exth,
    primeraImagen: u32(b, r0 + 108),
    nombre: texto(b.subarray(desde, desde + u32(b, r0 + 88))),
  };
}

/** MOBI o AZW3: AZW3 es el formato nuevo (KF8, versión 8). Un MOBI con KF8 adentro también se lee bien. */
export function formatoKindle(b: Uint8Array): 'mobi' | 'azw3' {
  try {
    return cabecera(b).version >= 8 ? 'azw3' : 'mobi';
  } catch {
    return 'mobi';
  }
}

const MIME_DE_IMAGEN = (b: Uint8Array): { mime: string; ext: string } | null =>
  b[0] === 0xff && b[1] === 0xd8
    ? { mime: 'image/jpeg', ext: 'jpg' }
    : b[0] === 0x89 && b[1] === 0x50
      ? { mime: 'image/png', ext: 'png' }
      : b[0] === 0x47 && b[1] === 0x49
        ? { mime: 'image/gif', ext: 'gif' }
        : null;

/** La ficha de un libro de Kindle: título, autores, temas, editorial, sinopsis y portada. Con candado, se rechaza. */
export function leerKindle(b: Uint8Array): DatosLibro {
  const c = cabecera(b);
  // RF-BX1: con DRM (cifrado 1 o 2) solo se abre en la app de Kindle.
  if (c.cifrado !== 0) throw new AuthUiError(t().errors.libraryDrm);
  const texto = (bytes: Uint8Array) => (c.utf8 ? strFromU8(bytes) : strFromU8(bytes, true)).replace(/\0+$/, '').trim();
  const todos = (tipo: number) => (c.exth.get(tipo) ?? []).map(texto).filter(Boolean);
  const titulo = todos(503)[0] || c.nombre.trim() || undefined;
  const sinopsis = todos(103)[0]
    ?.replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    title: titulo,
    authors: todos(100).flatMap((a) => a.split(/\s*&\s*|\s*;\s*/)).filter(Boolean),
    genres: todos(105),
    pageCount: null,
    cover: portada(b, c),
    ...(todos(101)[0] ? { editorial: todos(101)[0] } : {}),
    ...(sinopsis ? { sinopsis } : {}),
  };
}

/** La portada: el registro de imagen que dice el EXTH 201 (o la miniatura del 202), contado desde la primera imagen. */
function portada(b: Uint8Array, c: Cabecera): DatosLibro['cover'] {
  for (const tipo of [201, 202]) {
    const dato = c.exth.get(tipo)?.[0];
    if (!dato || dato.length < 4) continue;
    const n = c.primeraImagen + u32(dato, 0);
    if (n <= 0 || n >= c.registros.length) continue;
    const bytes = b.slice(c.registros[n], c.registros[n + 1] ?? b.length);
    const tipoImagen = MIME_DE_IMAGEN(bytes);
    if (tipoImagen) return { bytes, ...tipoImagen };
  }
  return null;
}
