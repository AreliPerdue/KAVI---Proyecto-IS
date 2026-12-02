/** Más formatos al importar (spec 13g, RF-BX1 – RF-BX2; T319): Kindle sin candado, FB2 y cómic. */
import { strToU8, zipSync } from 'fflate';

import { pngDeColor } from './epub-fixture';

import { es } from '@/i18n/es';
import { bytesToBase64 } from '@/lib/library/base64';
import { extensionDe, nombreParaElMotor, seLeeConFoliate } from '@/lib/library/formats';
import { formatoDe, leerLibro } from '@/lib/library/import';

jest.mock('@/lib/library/import/cover-color', () => ({ colorDeImagen: jest.fn(async () => '#1E2761') }));

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const latin1 = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

/** Un libro de Kindle mínimo: cabecera de Palm, registro 0 (PalmDOC + MOBI + EXTH + nombre) y la portada. */
function kindle({ version = 6, cifrado = 0, titulo = 'Pedro Páramo', autor = 'Juan Rulfo' } = {}): Uint8Array {
  const enc = (s: string) => strToU8(s);
  const exth = [
    [100, enc(autor)],
    [503, enc(titulo)],
    [101, enc('RM')],
    [201, new Uint8Array([0, 0, 0, 0])],
  ] as const;
  const cuerpoExth = exth.reduce((t, [, d]) => t + 8 + d.length, 0);
  const largoMobi = 232;
  const nombre = enc('nombre de respaldo');
  const r0Largo = 16 + largoMobi + 12 + cuerpoExth + nombre.length;
  const r0 = new Uint8Array(r0Largo);
  const v = new DataView(r0.buffer);
  v.setUint16(12, cifrado);
  r0.set(enc('MOBI'), 16);
  v.setUint32(20, largoMobi);
  v.setUint32(28, 65001);
  v.setUint32(36, version);
  v.setUint32(108, 1); // primera imagen: el registro 1
  v.setUint32(128, 0x40); // trae EXTH
  let i = 16 + largoMobi;
  r0.set(enc('EXTH'), i);
  v.setUint32(i + 4, 12 + cuerpoExth);
  v.setUint32(i + 8, exth.length);
  i += 12;
  for (const [tipo, dato] of exth) {
    v.setUint32(i, tipo);
    v.setUint32(i + 4, 8 + dato.length);
    r0.set(dato, i + 8);
    i += 8 + dato.length;
  }
  v.setUint32(84, i);
  v.setUint32(88, nombre.length);
  r0.set(nombre, i);
  const cabecera = new Uint8Array(78 + 2 * 8);
  const h = new DataView(cabecera.buffer);
  cabecera.set(enc('BOOKMOBI'), 60);
  h.setUint16(76, 2);
  h.setUint32(78, cabecera.length);
  h.setUint32(86, cabecera.length + r0.length);
  const todo = new Uint8Array(cabecera.length + r0.length + JPEG.length);
  todo.set(cabecera);
  todo.set(r0, cabecera.length);
  todo.set(JPEG, cabecera.length + r0.length);
  return todo;
}

const fb2 = (cuerpo = '', codificacion = 'utf-8') => `<?xml version="1.0" encoding="${codificacion}"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
<description><title-info><genre>prose</genre>
<author><first-name>Elena</first-name><last-name>Garro</last-name></author>
<book-title>Los recuerdos del porvenir</book-title>
<annotation><p>Un pueblo &amp; su memoria.</p></annotation>
<sequence name="Novelas" number="2"/>
<coverpage><image l:href="#portada.jpg"/></coverpage>${cuerpo}
</title-info><publish-info><publisher>Joaquín Mortiz</publisher></publish-info></description>
<body><section><p>Aquí estoy.</p></section></body>
<binary id="portada.jpg" content-type="image/jpeg">${bytesToBase64(JPEG)}</binary>
</FictionBook>`;

describe('Kindle sin candado (RF-BX1)', () => {
  it('reconoce MOBI y AZW3 por su cabecera y saca título, autor, editorial y portada', async () => {
    expect(formatoDe(kindle())).toBe('mobi');
    expect(formatoDe(kindle({ version: 8 }))).toBe('azw3');
    const libro = await leerLibro({ name: 'x.bin', mime: '', bytes: kindle({ version: 8 }) });
    expect(libro.formato).toBe('azw3');
    expect(libro.datos).toMatchObject({ title: 'Pedro Páramo', authors: ['Juan Rulfo'], editorial: 'RM', pageCount: null });
    expect(libro.datos.cover).toEqual({ bytes: JPEG, mime: 'image/jpeg', ext: 'jpg' });
  });

  it('con candado (DRM) se rechaza con su motivo', async () => {
    await expect(leerLibro({ name: 'x.azw', mime: '', bytes: kindle({ cifrado: 2 }) })).rejects.toThrow(es.errors.libraryDrm);
  });
});

describe('FB2 y FBZ (RF-BX2)', () => {
  it('saca título, autora, saga, editorial, sinopsis y portada de un FB2 en UTF-8', async () => {
    const bytes = strToU8(fb2());
    expect(formatoDe(bytes)).toBe('fb2');
    const { datos } = await leerLibro({ name: 'libro.txt', mime: '', bytes });
    expect(datos).toMatchObject({
      title: 'Los recuerdos del porvenir',
      authors: ['Elena Garro'],
      serie: { nombre: 'Novelas', numero: 2 },
      editorial: 'Joaquín Mortiz',
      sinopsis: 'Un pueblo & su memoria.',
    });
    expect(datos.cover?.bytes).toEqual(JPEG);
  });

  it('en Windows-1251 se lee el cirílico; en un zip (FBZ) también se reconoce', async () => {
    const cirilico = latin1(fb2().replace('Los recuerdos del porvenir', '\xcc\xe0\xf1\xf2\xe5\xf0').replace('utf-8', 'windows-1251'));
    expect((await leerLibro({ name: 'x.fb2', mime: '', bytes: cirilico })).datos.title).toBe('Мастер');
    const fbz = zipSync({ 'libro.fb2': strToU8(fb2()) });
    expect(formatoDe(fbz)).toBe('fb2');
    expect(extensionDe('fb2', fbz)).toBe('fbz');
    expect(extensionDe('fb2', strToU8(fb2()))).toBe('fb2');
    expect((await leerLibro({ name: 'x.zip', mime: '', bytes: fbz })).datos.title).toBe('Los recuerdos del porvenir');
  });
});

describe('cómic CBZ (RF-BX2)', () => {
  it('un zip de imágenes es un cómic: páginas en orden natural, la primera es la portada y ComicInfo da los datos', async () => {
    const p = (n: number) => pngDeColor(1, 1, [n, n, n]);
    const cbz = zipSync({
      'pag10.png': p(10),
      'pag2.png': p(2),
      'pag1.png': p(1),
      '__MACOSX/._pag1.png': p(9),
      'ComicInfo.xml': strToU8('<ComicInfo><Series>Mafalda</Series><Number>3</Number><Writer>Quino</Writer></ComicInfo>'),
    });
    expect(formatoDe(cbz)).toBe('cbz');
    const { datos } = await leerLibro({ name: 'mafalda.cbz', mime: '', bytes: cbz });
    expect(datos).toMatchObject({ title: 'Mafalda', authors: ['Quino'], pageCount: 3, serie: { nombre: 'Mafalda', numero: 3 } });
    expect(datos.cover?.bytes).toEqual(p(1));
  });

  it('un zip sin imágenes ni libro adentro no es un libro', () => {
    expect(formatoDe(zipSync({ 'notas.txt': strToU8('hola') }))).toBeNull();
  });
});

it('todos menos el PDF se leen con foliate, y el motor recibe el nombre del archivo', () => {
  expect(['epub', 'mobi', 'azw3', 'fb2', 'cbz'].every((k) => seLeeConFoliate(k as never))).toBe(true);
  expect(seLeeConFoliate('pdf')).toBe(false);
  expect(nombreParaElMotor('u1/l1/Mafalda-3.cbz')).toBe('Mafalda-3.cbz');
  expect(nombreParaElMotor(null)).toBe('libro.epub');
});
