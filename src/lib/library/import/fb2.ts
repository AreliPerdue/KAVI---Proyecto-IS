import { strFromU8, unzipSync } from 'fflate';

import { entidades } from './epub';
import type { DatosLibro } from './types';

import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';
import { base64ToBytes } from '@/lib/library/base64';

/**
 * FictionBook (spec 13g, RF-BX2; T319): un XML con la ficha en `<title-info>` y las imágenes en `<binary>` (base64).
 * El FBZ es el mismo XML dentro de un zip. Se lee con expresiones regulares, como el OPF de un EPUB (Hermes no trae
 * `DOMParser`). El texto lo abre foliate en el motor (`fb2.js`).
 */

/** Windows-1251 (cirílico), común en FB2: de 0x80 a 0xFF. */
const CP1251 =
  'ЂЃ‚ѓ„…†‡€‰Љ‹ЊЌЋЏђ‘’“”•–—�™љ›њќћџ ЎўЈ¤Ґ¦§Ё©Є«¬­®Ї°±Ііґµ¶·ё№є»јЅѕїАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя';

/** El XML como texto, con la codificación que declara: UTF-8 (lo normal), Windows-1251 o Latin-1. */
export function textoFb2(bytes: Uint8Array): string {
  const prologo = strFromU8(bytes.subarray(0, 200), true);
  const codificacion = /encoding=["']([^"']+)["']/i.exec(prologo)?.[1]?.toLowerCase() ?? 'utf-8';
  if (codificacion === 'windows-1251' || codificacion === 'cp1251') {
    let s = '';
    for (const c of bytes) s += c < 0x80 ? String.fromCharCode(c) : CP1251[c - 0x80];
    return s;
  }
  if (/^(windows-1252|iso-8859-1|latin-?1|cp1252)$/.test(codificacion)) return strFromU8(bytes, true);
  return strFromU8(bytes).replace(/^﻿/, '');
}

/** Si los bytes son un FB2 suelto: un XML cuya raíz es `<FictionBook>`. */
export const esFb2 = (bytes: Uint8Array) => /<FictionBook[\s>]/.test(strFromU8(bytes.subarray(0, 2048), true));

/** Dentro de un zip (FBZ), el `.fb2`. */
export function fb2DeZip(bytes: Uint8Array): Uint8Array {
  let dentro: Record<string, Uint8Array>;
  try {
    dentro = unzipSync(bytes, { filter: (f) => /\.fb2$/i.test(f.name) });
  } catch (e) {
    throw new AuthUiError(t().errors.libraryDamaged, e);
  }
  const xml = Object.values(dentro)[0];
  if (!xml) throw new AuthUiError(t().errors.libraryDamaged);
  return xml;
}

const limpio = (s: string) => entidades(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const etiqueta = (xml: string, nombre: string) => new RegExp(`<${nombre}\\b[^>]*>([\\s\\S]*?)</${nombre}>`).exec(xml)?.[1];

/** La ficha de un FB2: título, autores, saga, editorial, sinopsis y portada. */
export function leerFb2(bytes: Uint8Array): DatosLibro {
  const xml = textoFb2(bytes);
  const info = etiqueta(xml, 'title-info');
  if (!info) throw new AuthUiError(t().errors.libraryDamaged);
  const autores = [...info.matchAll(/<author\b[^>]*>([\s\S]*?)<\/author>/g)]
    .map(({ 1: a }) => {
      const partes = ['first-name', 'middle-name', 'last-name'].map((p) => limpio(etiqueta(a, p) ?? '')).filter(Boolean);
      return partes.length ? partes.join(' ') : limpio(etiqueta(a, 'nickname') ?? '');
    })
    .filter(Boolean);
  const secuencia = /<sequence\b[^>]*>/.exec(info)?.[0] ?? '';
  const atributo = (nombre: string) => new RegExp(`\\b${nombre}=["']([^"']*)["']`).exec(secuencia)?.[1];
  const nombreDeSaga = atributo('name')?.trim();
  const numero = Number.parseFloat(atributo('number') ?? '');
  const sinopsis = etiqueta(info, 'annotation');
  const editorial = etiqueta(etiqueta(xml, 'publish-info') ?? '', 'publisher');
  return {
    title: limpio(etiqueta(info, 'book-title') ?? '') || undefined,
    authors: autores,
    genres: [],
    pageCount: null,
    cover: portada(xml, info),
    serie: nombreDeSaga ? { nombre: entidades(nombreDeSaga), numero: Number.isFinite(numero) ? numero : null } : null,
    ...(editorial && limpio(editorial) ? { editorial: limpio(editorial) } : {}),
    ...(sinopsis && limpio(sinopsis) ? { sinopsis: limpio(sinopsis) } : {}),
  };
}

/** La portada: la imagen de `<coverpage>`, que apunta a un `<binary>` por su id. */
function portada(xml: string, info: string): DatosLibro['cover'] {
  const pagina = etiqueta(info, 'coverpage');
  const id = pagina && /\bhref=["']#([^"']+)["']/.exec(pagina)?.[1];
  if (!id) return null;
  const binario = new RegExp(`<binary\\b[^>]*\\bid=["']${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>([\\s\\S]*?)</binary>`).exec(xml);
  if (!binario) return null;
  const tipo = /content-type=["']([^"']+)["']/.exec(binario[0])?.[1] ?? 'image/jpeg';
  try {
    const bytes = base64ToBytes(binario[1].replace(/\s+/g, ''));
    return { bytes, mime: tipo, ext: tipo.includes('png') ? 'png' : 'jpg' };
  } catch {
    return null;
  }
}
