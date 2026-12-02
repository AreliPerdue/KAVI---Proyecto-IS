import { strFromU8, strToU8, zipSync } from 'fflate';

/**
 * TXT como libro que se reacomoda (spec 13g, RF-BX3; T320): con el texto se arma en el dispositivo un EPUB mínimo, un
 * capítulo por cada línea que parezca título ("Capítulo 1", "CAPÍTULO IV", "Chapter 2", "I."). Después se lee como
 * cualquier EPUB: cambia de letra, se subraya y su índice muestra esos capítulos.
 */

/** Si unos bytes parecen texto: sin bytes nulos y casi todo imprimible (en los primeros 8 KB). */
export function pareceTexto(bytes: Uint8Array): boolean {
  if (!bytes.length) return false;
  const muestra = bytes.subarray(0, 8192);
  let raros = 0;
  for (const b of muestra) {
    if (b === 0) return false;
    if (b < 9 || (b > 13 && b < 32)) raros++;
  }
  return raros / muestra.length < 0.02;
}

/** Si los bytes son UTF-8 bien formado (si no, se leen como Latin-1, la otra codificación común). */
export function esUtf8(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    const largo = b < 0x80 ? 1 : b >> 5 === 0b110 ? 2 : b >> 4 === 0b1110 ? 3 : b >> 3 === 0b11110 ? 4 : 0;
    if (!largo) return false;
    for (let k = 1; k < largo; k++) if (i + k >= bytes.length || bytes[i + k] >> 6 !== 0b10) return false;
    i += largo;
  }
  return true;
}

/** Una línea que parece título de capítulo (corta, con la palabra o el número del capítulo). */
const ORDINALES =
  'primero|primer|segundo|tercero|tercer|cuarto|quinto|sexto|s[eé]ptimo|octavo|noveno|d[eé]cimo|[uú]nico|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third';
const TITULO = new RegExp(
  `^(?:(?:cap[ií]tulo|chapter|parte|part|libro|book|secci[oó]n)\\s+(?:\\d{1,4}|[ivxlcdm]{1,8}|${ORDINALES})\\b[.:\\-–—]?.{0,60}|pr[oó]logo|prologue|ep[ií]logo|epilogue|introducci[oó]n|introduction|[ivxlcdm]{1,8}\\.?|\\d{1,3}\\.?)$`,
  'i',
);

/** Hasta cuántos caracteres va un capítulo sin títulos antes de partirlo (un libro de un solo capítulo enorme pesa). */
const PEDAZO = 60_000;

export type CapituloDeTexto = { titulo: string | null; parrafos: string[] };

/** Los capítulos de un texto: por sus títulos; sin títulos, en partes. */
export function capitulosDeTexto(texto: string): CapituloDeTexto[] {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  // Con renglones en blanco entre párrafos, cada bloque es un párrafo; si no, cada línea.
  const enBlanco = lineas.filter((l) => !l.trim()).length;
  const porBloques = enBlanco > lineas.length / 10;
  const capitulos: CapituloDeTexto[] = [{ titulo: null, parrafos: [] }];
  let bloque: string[] = [];
  const cerrar = () => {
    const p = bloque.join(' ').replace(/\s+/g, ' ').trim();
    if (p) capitulos[capitulos.length - 1].parrafos.push(p);
    bloque = [];
  };
  lineas.forEach((linea, i) => {
    const limpia = linea.trim();
    const anterior = lineas[i - 1]?.trim() ?? '';
    // Un título va solo en su línea, con un renglón en blanco antes (o al principio).
    if (limpia && limpia.length <= 80 && TITULO.test(limpia) && (!anterior || !porBloques)) {
      cerrar();
      capitulos.push({ titulo: limpia, parrafos: [] });
      return;
    }
    if (!limpia) return cerrar();
    if (porBloques) bloque.push(limpia);
    else {
      bloque.push(limpia);
      cerrar();
    }
  });
  cerrar();
  const conTexto = capitulos.filter((c, i) => c.parrafos.length || (c.titulo && i > 0));
  if (conTexto.some((c) => c.titulo)) return conTexto.length ? conTexto : [{ titulo: null, parrafos: [] }];
  // Sin títulos: partes de tamaño parejo, cortando entre párrafos.
  const partes: CapituloDeTexto[] = [];
  let actual: string[] = [];
  let largo = 0;
  for (const p of conTexto.flatMap((c) => c.parrafos)) {
    actual.push(p);
    largo += p.length;
    if (largo >= PEDAZO) {
      partes.push({ titulo: null, parrafos: actual });
      actual = [];
      largo = 0;
    }
  }
  if (actual.length || !partes.length) partes.push({ titulo: null, parrafos: actual });
  return partes;
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** El EPUB mínimo de un texto: un XHTML por capítulo, su índice (nav) y el paquete. */
export function epubDeTexto(bytes: Uint8Array, { titulo, idioma = 'es', id }: { titulo: string; idioma?: string; id: string }): Uint8Array {
  const texto = (esUtf8(bytes) ? strFromU8(bytes) : strFromU8(bytes, true)).replace(/^﻿/, '');
  const capitulos = capitulosDeTexto(texto);
  const nombre = (c: CapituloDeTexto, i: number) => c.titulo ?? (capitulos.length > 1 ? `${i + 1}` : titulo);
  const archivos: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    // El `mimetype` va primero y sin comprimir, como pide EPUB.
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
  };
  capitulos.forEach((c, i) => {
    archivos[`OEBPS/cap${i + 1}.xhtml`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${idioma}"><head><title>${xml(nombre(c, i))}</title></head><body>` +
        (c.titulo ? `<h2>${xml(c.titulo)}</h2>` : '') +
        c.parrafos.map((p) => `<p>${xml(p)}</p>`).join('') +
        '</body></html>',
    );
  });
  archivos['OEBPS/nav.xhtml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${xml(titulo)}</title></head><body><nav epub:type="toc"><ol>` +
      capitulos.map((c, i) => `<li><a href="cap${i + 1}.xhtml">${xml(nombre(c, i))}</a></li>`).join('') +
      '</ol></nav></body></html>',
  );
  archivos['OEBPS/content.opf'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${xml(id)}</dc:identifier><dc:title>${xml(titulo)}</dc:title><dc:language>${xml(idioma)}</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>` +
      capitulos.map((_, i) => `<item id="c${i + 1}" href="cap${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('') +
      '</manifest><spine>' +
      capitulos.map((_, i) => `<itemref idref="c${i + 1}"/>`).join('') +
      '</spine></package>',
  );
  return zipSync(archivos);
}
