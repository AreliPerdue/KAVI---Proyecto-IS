/** PDF con texto que se reacomoda (spec 13g, RF-BX12; T327): párrafos del texto de una página y si el PDF trae texto. */
import { parrafosDe, tieneTexto } from '../../../../public/reader/reflow.js';

/** Un pedazo de texto de pdf.js: lo que dice, su altura (y) y el tamaño de su letra. */
const t = (str: string, y: number, extra: Record<string, unknown> = {}) => ({ str, transform: [12, 0, 0, 12, 72, y], ...extra });

it('junta renglones en párrafos por el hueco entre ellos y vuelve a unir las palabras partidas con guion', () => {
  const items = [
    t('Era una vez un pue-', 700, { hasEOL: true }),
    t('blo muy lejano', 686, { hasEOL: true }),
    t('donde nadie llegaba.', 672, { hasEOL: true }),
    // Un hueco el doble de grande: otro párrafo.
    t('Otro día ', 644),
    t('llegó alguien.', 644, { hasEOL: true }),
  ];
  expect(parrafosDe(items)).toEqual(['Era una vez un pueblo muy lejano donde nadie llegaba.', 'Otro día llegó alguien.']);
  expect(parrafosDe([])).toEqual([]);
});

it('un PDF con texto se puede reacomodar; un escaneo (sin texto) no', async () => {
  const doc = (textos: string[]) => ({ numPages: textos.length, getPage: async (n: number) => ({ getTextContent: async () => ({ items: [{ str: textos[n - 1] }] }) }) });
  expect(await tieneTexto(doc(['Un capítulo con bastante texto para leer y reacomodar en pantalla.']))).toBe(true);
  expect(await tieneTexto(doc(['', ' ', '']))).toBe(false);
});
