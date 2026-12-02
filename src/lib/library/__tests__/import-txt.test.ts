/** TXT como libro que se reacomoda (spec 13g, RF-BX3; T320): se arma un EPUB mínimo con sus capítulos. */
import { strFromU8, strToU8, unzipSync } from 'fflate';

import { es } from '@/i18n/es';
import { formatoDe, leerLibro } from '@/lib/library/import';
import { capitulosDeTexto, epubDeTexto, esUtf8, pareceTexto } from '@/lib/library/import/txt';

jest.mock('@/lib/library/import/cover-color', () => ({ colorDeImagen: jest.fn(async () => null) }));

const latin1 = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

it('reconoce texto (sin nulos, imprimible) y si es UTF-8 o Latin-1', () => {
  expect(pareceTexto(strToU8('Hola, mundo.\nOtra línea.'))).toBe(true);
  expect(pareceTexto(new Uint8Array([0x48, 0, 0x49]))).toBe(false);
  expect(esUtf8(strToU8('canción'))).toBe(true);
  expect(esUtf8(latin1('canci\xf3n'))).toBe(false);
});

it('los capítulos salen de las líneas que parecen título, con renglón en blanco antes', () => {
  const texto = 'Prólogo\n\nAntes de todo.\n\nCapítulo 1\n\nEra una vez\nun pueblo.\n\nOtro párrafo.\n\nCAPÍTULO II: El viaje\n\nSe fueron.\n\nParte de la mañana fue tranquila.';
  expect(capitulosDeTexto(texto)).toEqual([
    { titulo: 'Prólogo', parrafos: ['Antes de todo.'] },
    { titulo: 'Capítulo 1', parrafos: ['Era una vez un pueblo.', 'Otro párrafo.'] },
    // "Parte de la mañana…" es un párrafo, no un capítulo.
    { titulo: 'CAPÍTULO II: El viaje', parrafos: ['Se fueron.', 'Parte de la mañana fue tranquila.'] },
  ]);
});

it('sin renglones en blanco, cada línea es un párrafo; sin títulos, un libro largo se parte en pedazos', () => {
  expect(capitulosDeTexto('Uno.\nDos.\nTres.')).toEqual([{ titulo: null, parrafos: ['Uno.', 'Dos.', 'Tres.'] }]);
  const largo = Array.from({ length: 300 }, (_, i) => `Párrafo ${i} ${'x'.repeat(400)}`).join('\n\n');
  expect(capitulosDeTexto(largo).length).toBeGreaterThan(1);
});

it('el EPUB armado trae mimetype primero, un capítulo por título y su índice; en Latin-1 se lee bien', () => {
  const epub = epubDeTexto(latin1('Cap\xedtulo 1\n\nLa canci\xf3n.\n\nCap\xedtulo 2\n\nOtra <cosa> & m\xe1s.'), { titulo: 'Mi texto', id: 'abc' });
  expect(formatoDe(epub)).toBe('epub');
  const dentro = unzipSync(epub);
  expect(Object.keys(dentro)[0]).toBe('mimetype');
  expect(strFromU8(dentro['OEBPS/nav.xhtml'])).toContain('<a href="cap2.xhtml">Capítulo 2</a>');
  expect(strFromU8(dentro['OEBPS/cap1.xhtml'])).toContain('<p>La canción.</p>');
  expect(strFromU8(dentro['OEBPS/cap2.xhtml'])).toContain('Otra &lt;cosa&gt; &amp; más.');
});

it('al traer un TXT queda como EPUB, con el título de su nombre, y se ve que venía de un TXT', async () => {
  const libro = await leerLibro({ name: 'mi_cuento.txt', mime: 'text/plain', bytes: strToU8('Capítulo 1\n\nHabía una vez.') });
  expect(libro).toMatchObject({ formato: 'epub', origen: 'txt', archivo: { name: 'mi_cuento.epub' }, datos: { title: 'mi cuento' } });
  await expect(leerLibro({ name: 'x.bin', mime: '', bytes: new Uint8Array([1, 0, 2, 0]) })).rejects.toThrow(es.errors.libraryFormat);
});
