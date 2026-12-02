/** Exportar lo anotado (spec 13g, RF-BX9; T325). */
import { es } from '@/i18n/es';
import { exportarAnotaciones, seccionDeCfi } from '@/lib/library/export-notes';
import type { LibraryAnnotation } from '@/types/domain';

const T = es.library.annotations.exportFile;
const a = (id: string, kind: LibraryAnnotation['kind'], locator: LibraryAnnotation['locator'], content: Record<string, unknown> = {}): LibraryAnnotation => ({
  id,
  item_id: 'l1',
  owner_id: 'u1',
  kind,
  locator,
  content,
  z: 1,
  removed: false,
  locked: false,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
});

it('la sección de un CFI', () => {
  expect(seccionDeCfi('epubcfi(/6/8!/4/2)')).toBe(3);
  expect(seccionDeCfi(undefined)).toBeNull();
});

it('PDF en Markdown: en el orden del libro, por capítulo, con página, estilo y nota; lo demás no va', () => {
  const md = exportarAnotaciones({
    titulo: 'Rayuela',
    autores: ['Julio Cortázar'],
    indice: [
      { label: 'Del lado de allá', page: 1, depth: 0 },
      { label: 'Del lado de acá', page: 10, depth: 0 },
    ],
    anotaciones: [
      a('2', 'highlight', { page: 12, y: 0.2 }, { text: 'Andábamos sin buscarnos', style: 'underline' }),
      a('1', 'highlight', { page: 3, y: 0.5 }, { text: '¿Encontraría a la Maga?', note: 'Empieza así' }),
      a('3', 'postit', { page: 12, y: 0.6 }, { text: 'Releer' }),
      a('4', 'sticker', { page: 4 }, {}),
      { ...a('5', 'highlight', { page: 5 }, { text: 'quitado' }), removed: true },
    ],
    formato: 'md',
    textos: T,
  });
  expect(md).toBe(
    [
      '# Rayuela',
      '*de Julio Cortázar*',
      '',
      '## Del lado de allá',
      '',
      '> ¿Encontraría a la Maga?',
      '*p. 3 · resaltado*',
      '**Nota:** Empieza así',
      '',
      '## Del lado de acá',
      '',
      '> Andábamos sin buscarnos',
      '*p. 12 · subrayado*',
      '',
      'Releer',
      '*p. 12 · post-it*',
      '',
    ].join('\n'),
  );
});

it('EPUB en texto: capítulo por sección del CFI y porcentaje; sin nada, lo dice', () => {
  const txt = exportarAnotaciones({
    titulo: 'Ficciones',
    autores: [],
    indice: [
      { label: 'Tlön', href: 'a.xhtml', section: 1, depth: 0 },
      { label: 'Pierre Menard', href: 'b.xhtml', section: 3, depth: 0 },
    ],
    anotaciones: [a('1', 'highlight', { cfi: 'epubcfi(/6/8!/4/2,/1:0,/1:9)', fraction: 0.42 }, { text: 'El Quijote' })],
    formato: 'txt',
    textos: T,
  });
  expect(txt).toBe(['Ficciones', '', '— Pierre Menard —', '', '«El Quijote»', '(42 % · resaltado)', ''].join('\n'));
  expect(exportarAnotaciones({ titulo: 'X', autores: [], indice: [], anotaciones: [], formato: 'md', textos: T })).toContain(T.empty);
});
