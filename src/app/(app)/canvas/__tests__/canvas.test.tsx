/**
 * El lienzo creativo (spec 13h, RF-CC4 – RF-CC10, RF-CC14; T351): abre una página en blanco 1 : √2 en el motor del
 * lector, pega texto, formas, stickers e imágenes, y lo elegido se duplica, cambia de capa, se bloquea, se agrupa y
 * se quita; un grupo se mueve y se deshace en un solo paso; todo se guarda solo en la cola.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import type { AnotacionEnMotor, MensajeAlMotor, MensajeDelMotor } from '@/lib/library/reader-protocol';
import { usePreferencesStore } from '@/store/preferences-store';
import { proporcionDeCara } from '@/lib/library/journal';

const mockEnviados: MensajeAlMotor[] = [];
let mockResponder: (m: MensajeDelMotor) => void = () => undefined;
jest.mock('@/components/library/reader-engine', () => {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports -- dentro de la fábrica del mock */
  const React = require('react') as typeof import('react');
  const Motor = React.forwardRef(function Motor({ onMessage }: { onMessage: (m: MensajeDelMotor) => void }, ref) {
    mockResponder = onMessage;
    React.useImperativeHandle(ref, () => ({ send: (m: MensajeAlMotor) => mockEnviados.push(m) }));
    return null;
  });
  Motor.displayName = 'MotorDeLectura';
  return { ReaderEngine: Motor };
});

let mockLienzo: Record<string, unknown> | undefined;
jest.mock('@/hooks/use-canvases', () => ({
  ...jest.requireActual('@/hooks/use-canvases'),
  useCanvas: () => ({ data: mockLienzo, isError: !mockLienzo, refetch: jest.fn() }),
}));
const mockEncolar = jest.fn(async () => undefined);
jest.mock('@/lib/library/offline/outbox', () => ({ ...jest.requireActual('@/lib/library/offline/outbox'), encolar: (...a: unknown[]) => mockEncolar(...(a as [])) }));
jest.mock('@/hooks/use-library-sync', () => ({ subirPendientes: jest.fn() }));
const mockAvisar = jest.fn();
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'u1' }), useSnackbar: () => mockAvisar }));
// "Mis colores" (T342): una paleta guardada.
const mockGuardarColores = jest.fn();
jest.mock('@/hooks/use-saved-colors', () => ({ useSavedColors: () => ({ data: ['#F2C14E'] }), useSaveColors: () => ({ mutate: mockGuardarColores }) }));
const mockGuardarPlantilla = jest.fn();
jest.mock('@/hooks/use-canvas-templates', () => ({ useSaveCanvasTemplate: () => ({ mutate: mockGuardarPlantilla, isPending: false }) }));
const mockCompartir = jest.fn(async () => 'shared');
jest.mock('@/lib/share', () => ({ shareImage: (...a: unknown[]) => mockCompartir(...(a as [])) }));
jest.mock('@/lib/library/canvas-export', () => ({ ...jest.requireActual('@/lib/library/canvas-export'), archivoDeExportacion: (_d: string, nombre: string) => `file:///cache/${nombre}` }));
const mockSubir = jest.fn(async () => undefined);
// Como los de verdad, el mismo mapa en cada render.
const mockVacio = new Map<string, string>();
const mockSinPacks = { data: undefined };
const mockSinStickers = { data: [] };
// Con `mockUrlDeR2`, cada imagen ya tiene su dirección de R2 (aunque su subida no haya terminado).
let mockUrlDeR2 = false;
jest.mock('@/hooks/use-annotations', () => ({
  useLibraryImageUrls: (rutas: (string | null | undefined)[]) =>
    mockUrlDeR2 ? new Map(rutas.filter((r): r is string => !!r).map((r) => [r, `https://r2/${r}`])) : mockVacio,
  useUploadAnnotationImage: () => mockSubir,
}));
const mockMisPacks = { data: [] as string[] };
jest.mock('@/hooks/use-sticker-packs', () => ({
  useStickerPacks: () => mockSinPacks,
  useStickerSources: () => mockVacio,
  useMyStickerPacks: () => mockMisPacks,
  useStickerPackActions: () => ({ descargar: { mutate: jest.fn(), isPending: false }, quitar: { mutate: jest.fn(), isPending: false } }),
}));
jest.mock('@/hooks/use-user-stickers', () => ({
  useUserStickers: () => mockSinStickers,
  useUserStickerImages: () => mockVacio,
  useUserStickerSources: () => mockVacio,
}));
jest.mock('@/components/library/sticker-sheet', () => ({ StickerSheet: () => null }));
// La Biblioteca, para el módulo libro (T343): Rayuela, sin portada.
const mockPiezas = {
  data: [{ id: 'l2', title: 'Rayuela', authors: ['Julio Cortázar'], kind: 'pdf', family: 'book', cover_path: null, cover_color: '#2E7D32' }],
  isPending: false,
  isError: false,
  refetch: jest.fn(),
};
// Un Journal, para decorar sus tapas (T346).
const mockJournal = {
  id: 'j1',
  title: 'Mi año',
  kind: 'journal',
  family: 'creation',
  page_count: 240,
  journal: { orientation: 'portrait', binding: 'spiral', material: 'wood', color: '#6B3E26', back: { material: 'linen', color: '#112233' }, edges: '#F7F5EF', accent: '#B9B9B9' },
};
jest.mock('@/hooks/use-library', () => ({
  ...jest.requireActual('@/hooks/use-library'),
  useLibraryItems: () => mockPiezas,
  useLibraryItem: (id: string) => ({ data: id === 'j1' ? mockJournal : undefined }),
}));
jest.mock('@/components/library/book-cover', () => ({ BookCover: () => null }));
// Sesiones de lectura y fragmentos (T349).
const mockSesiones = { data: [] };
jest.mock('@/hooks/use-reading-sessions', () => ({ useReadingSessions: () => mockSesiones }));
const mockFragmentos = {
  data: [
    { id: 'f1', owner_id: 'u1', item_id: 'l1', book_title: 'Rayuela', kind: 'text', text: 'Andábamos sin buscarnos', locator: { page: 12 }, path: null, ar: null, note: null, created_at: 'c', updated_at: 'u' },
    { id: 'f2', owner_id: 'u1', item_id: 'l9', book_title: 'Otro', kind: 'image', text: null, locator: { page: 3 }, path: 'u1/clips/f2.jpg', ar: 0.75, note: null, created_at: 'c', updated_at: 'u' },
  ],
  isPending: false,
  isError: false,
  refetch: jest.fn(),
};
const mockImagenesDeFragmentos = new Map([['f2', 'https://r2.test/f2.jpg']]);
jest.mock('@/hooks/use-clips', () => ({ useClips: () => mockFragmentos, useClipImages: () => mockImagenesDeFragmentos }));
// Elegir una foto de la galería (T343): siempre la misma, ya lista para subir.
jest.mock('@/lib/library/cover/sources', () => ({ PUEDE_TOMAR_FOTO: true, desdeGaleria: async () => 'file:///foto.jpg', desdeCamara: async () => null }));
jest.mock('@/lib/library/cover/prepare', () => ({ prepararImagenPegada: async () => ({ jpeg: new Uint8Array([1]), ancho: 100, alto: 100, vistaPrevia: 'data:image/jpeg;base64,FOTO' }) }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const Pantalla = require('@/app/(app)/canvas/[id]').default as () => React.ReactElement;

const C = es.library.canvas;
const A = es.library.annotations;
const responder = async (m: MensajeDelMotor) => {
  await act(async () => mockResponder(m));
};
const ultimas = () => (mockEnviados.filter((m) => m.type === 'annotations').at(-1) as { items: AnotacionEnMotor[] } | undefined)?.items ?? [];
/** La herramienta que se puso y que después se pidió al centro de la página (RF-CC28; T391). */
const herramientaPuesta = () => {
  expect(mockEnviados.at(-1)).toEqual({ type: 'placeAt' });
  return mockEnviados.at(-2);
};
const ultimoSelect = () => mockEnviados.filter((m) => m.type === 'select').at(-1);

async function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } } });
  await render(
    <QueryClientProvider client={cliente}>
      <Pantalla />
    </QueryClientProvider>,
  );
  await responder({ type: 'opened', total: 1 });
}

/** "+ Agregar" y la pieza (RF-CC19). */
async function agregar(nombre: string) {
  await fireEvent.press(screen.getByRole('button', { name: C.add }));
  await fireEvent.press(screen.getByRole('button', { name: nombre }));
}

/** Pega con la herramienta puesta donde "se tocó" la página. */
const tocarPagina = (x = 0.2, y = 0.2) => responder({ type: 'place', locator: { page: 1, x, y, w: 0.24, ar: 1 } });

beforeEach(() => {
  usePreferencesStore.setState({ recentCanvasPieces: [] });
  mockUrlDeR2 = false;
  globalThis.setParametrosDeRuta({ id: 'r1', item: 'l1' });
  mockEnviados.length = 0;
  mockEncolar.mockClear();
  mockAvisar.mockReset();
  mockCompartir.mockClear();
  mockLienzo = {
    id: 'r1',
    owner_id: 'u1',
    context: 'book',
    item_id: 'l1',
    title: '',
    orientation: 'landscape',
    doc: { pages: 1, elements: [] },
    version: 3,
    thumb_path: null,
    created_at: 'c',
    updated_at: 'u',
  };
});

it('abre una página en blanco con la forma del recorte, entera a la vista', async () => {
  await montar();
  expect(mockEnviados[0]).toEqual({ type: 'openCanvas', orientation: 'landscape', pages: 1, mode: 'paged' });
  expect(screen.getByText(C.untitled)).toBeTruthy();
});

it('sin el recorte, lo dice y deja reintentar', async () => {
  mockLienzo = undefined;
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })}>
      <Pantalla />
    </QueryClientProvider>,
  );
  expect(screen.getByText(C.notFound)).toBeTruthy();
});

it('texto: se pega donde se toca, se escribe ahí mismo y, si queda vacío, se quita', async () => {
  await montar();
  await agregar(C.text);
  expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'textbox' });
  expect(screen.getByText(A.textboxOn)).toBeTruthy();
  await tocarPagina();
  const [texto] = ultimas();
  expect(texto).toMatchObject({ kind: 'textbox', locator: { page: 1, x: 0.2, y: 0.2 } });
  expect(mockEnviados).toContainEqual({ type: 'write', id: texto.id });
  await responder({ type: 'text', id: texto.id, text: 'Mi personaje' });
  expect(ultimas()[0].content.text).toBe('Mi personaje');
  await responder({ type: 'text', id: texto.id, text: '  ' });
  expect(ultimas()).toEqual([]);
});

it('forma: se elige en su hoja y se pega en gris neutro, sin paleta de KAVI', async () => {
  await montar();
  await agregar(C.shape);
  await fireEvent.press(screen.getByRole('button', { name: C.shapes.heart }));
  expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'shape', ar: 1 });
  await tocarPagina(0.4, 0.5);
  const [forma] = ultimas();
  expect(forma).toMatchObject({ kind: 'shape', content: { shape: 'heart' } });
  expect(forma.content.color).toBeUndefined();
});

it('lo elegido se duplica, se manda atrás, se bloquea y se quita; deshacer regresa', async () => {
  await montar();
  await agregar(C.shape);
  await fireEvent.press(screen.getByRole('button', { name: C.shapes.star }));
  await tocarPagina();
  await fireEvent.press(screen.getByRole('button', { name: C.duplicate }));
  expect(ultimas()).toHaveLength(2);
  const copia = ultimas()[1];
  expect(ultimoSelect()).toEqual({ type: 'select', id: copia.id, also: [] });
  await fireEvent.press(screen.getByRole('button', { name: A.toBack }));
  expect(ultimas()[0].id).toBe(copia.id);
  await fireEvent.press(screen.getByRole('button', { name: A.lock }));
  expect(ultimas().find((x) => x.id === copia.id)?.locked).toBe(true);
  expect(screen.getByText(A.lockedHint)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: A.remove }));
  expect(ultimas()).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: A.undo }));
  expect(ultimas()).toHaveLength(2);
});

it('elegir varios y agrupar; el grupo se mueve en un paso y se deshace junto', async () => {
  await montar();
  for (const [x, y] of [
    [0.1, 0.1],
    [0.5, 0.5],
  ]) {
    await agregar(C.shape);
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.rect }));
    await tocarPagina(x, y);
    await fireEvent.press(screen.getByRole('button', { name: A.done }));
  }
  const [a, b] = ultimas();
  await responder({ type: 'select', id: a.id });
  await fireEvent.press(screen.getByRole('button', { name: C.selectMany }));
  await responder({ type: 'select', id: b.id });
  expect(ultimoSelect()).toEqual({ type: 'select', id: a.id, also: [b.id] });
  expect(screen.getByText(new RegExp(C.chosen(2)))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: C.group }));
  const grupo = ultimas()[0].content.group;
  expect(grupo).toBeTruthy();
  expect(ultimas()[1].content.group).toBe(grupo);
  expect(screen.getByText(C.grouped)).toBeTruthy();

  await responder({
    type: 'moves',
    items: [
      { id: a.id, locator: { page: 1, x: 0.3, y: 0.3, w: 0.24, ar: 0.7 } },
      { id: b.id, locator: { page: 1, x: 0.7, y: 0.7, w: 0.24, ar: 0.7 } },
    ],
  });
  expect(ultimas().map((x) => x.locator.x)).toEqual([0.3, 0.7]);
  await fireEvent.press(screen.getByRole('button', { name: A.undo }));
  expect(ultimas().map((x) => x.locator.x)).toEqual([0.1, 0.5]);

  await fireEvent.press(screen.getByRole('button', { name: C.ungroup }));
  expect(ultimas().every((x) => !x.content.group)).toBe(true);
});

it('se guarda solo en la cola con la versión siguiente, sin red incluida', async () => {
  await montar();
  await agregar(C.shape);
  await fireEvent.press(screen.getByRole('button', { name: C.shapes.blob }));
  await tocarPagina();
  await waitFor(() => expect(mockEncolar).toHaveBeenCalled(), { timeout: 2000 });
  expect(mockEncolar).toHaveBeenCalledWith(
    expect.objectContaining({
      op: 'canvas',
      itemId: 'l1',
      canvas: expect.objectContaining({ id: 'r1', version: 4, orientation: 'landscape', doc: expect.objectContaining({ elements: [expect.objectContaining({ type: 'shape' })] }) }),
    }),
  );
});

it('Supr en el motor quita lo elegido', async () => {
  await montar();
  await agregar(C.text);
  await tocarPagina();
  await responder({ type: 'text', id: ultimas()[0].id, text: 'Hola' });
  await responder({ type: 'remove', id: ultimas()[0].id });
  expect(ultimas()).toEqual([]);
});

describe('C2: color, estilo, nombre y exportar (T342)', () => {
  const S = C.style;
  const K = C.color;
  const ultimoFondo = () => mockEnviados.filter((m) => m.type === 'canvasBackground').at(-1);

  it('el fondo se elige en HEX y se puede volver al papel blanco; el color queda en recientes', async () => {
    await montar();
    expect(ultimoFondo()).toEqual({ type: 'canvasBackground', color: null });
    await fireEvent.press(screen.getByRole('button', { name: C.background }));
    await fireEvent.changeText(screen.getByLabelText(K.hex), '#7a1e3a');
    await fireEvent.press(screen.getByRole('button', { name: K.use }));
    expect(ultimoFondo()).toEqual({ type: 'canvasBackground', color: '#7A1E3A' });
    expect(usePreferencesStore.getState().recentColors[0]).toBe('#7A1E3A');
    await fireEvent.press(screen.getByRole('button', { name: C.background }));
    await fireEvent.press(screen.getByRole('button', { name: C.paper }));
    expect(ultimoFondo()).toEqual({ type: 'canvasBackground', color: null });
  });

  it('un HEX que no es color se dice; "Mis colores" se usa con un toque y guarda el de ahora', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: C.background }));
    await fireEvent.changeText(screen.getByLabelText(K.hex), 'rojo');
    await fireEvent(screen.getByLabelText(K.hex), 'blur');
    expect(screen.getByText(K.hexInvalid)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '#F2C14E' }));
    await fireEvent.press(screen.getByRole('button', { name: K.use }));
    expect(ultimoFondo()).toEqual({ type: 'canvasBackground', color: '#F2C14E' });
    await fireEvent.press(screen.getByRole('button', { name: C.background }));
    await fireEvent.changeText(screen.getByLabelText(K.hex), '#112233');
    await fireEvent.press(screen.getByRole('button', { name: K.save('#112233') }));
    expect(mockGuardarColores).toHaveBeenCalledWith(['#F2C14E', '#112233']);
  });

  it('estilo de lo elegido: color, opacidad, borde y sombra, y se deshace', async () => {
    await montar();
    await agregar(C.shape);
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.star }));
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: S.open }));
    await fireEvent.press(screen.getByRole('tab', { name: '50 %' }));
    expect(ultimas()[0].content.opacity).toBe(0.5);
    await fireEvent.press(screen.getByRole('tab', { name: S.borderThick }));
    expect(ultimas()[0].content.border).toEqual({ width: 0.012, color: expect.stringMatching(/^#/) });
    await fireEvent.press(screen.getByRole('switch', { name: S.shadow }));
    expect(ultimas()[0].content.shadow).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: S.color }));
    await fireEvent.changeText(screen.getByLabelText(K.hex), '#2E7D32');
    await fireEvent.press(screen.getByRole('button', { name: K.use }));
    expect(ultimas()[0].content.color).toBe('#2E7D32');
    await fireEvent.press(screen.getByRole('button', { name: A.undo }));
    expect(ultimas()[0].content.color).toBeUndefined();
  });

  it('cambiar el nombre se guarda con el recorte', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(C.rename) }));
    await fireEvent.changeText(screen.getByLabelText(C.renameLabel), '  Personajes ');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(screen.getByText('Personajes')).toBeTruthy();
    expect(mockEncolar).toHaveBeenCalledWith(expect.objectContaining({ op: 'canvas', canvas: expect.objectContaining({ title: 'Personajes' }) }));
  });

  it('exportar pide la imagen al motor y la comparte con el nombre del recorte; si falla, lo dice', async () => {
    mockLienzo = { ...mockLienzo, title: 'Mis quotes' };
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: C.export }));
    expect(mockEnviados.at(-1)).toEqual({ type: 'export', width: 1600 });
    expect(screen.getByText(C.exporting)).toBeTruthy();
    await responder({ type: 'exported', dataUrl: 'data:image/png;base64,AAAA' });
    expect(mockCompartir).toHaveBeenCalledWith('file:///cache/Mis-quotes.png', 'Mis-quotes.png');
    await fireEvent.press(screen.getByRole('button', { name: C.export }));
    await responder({ type: 'exported', error: true });
    expect(mockAvisar).toHaveBeenCalledWith({ message: C.exportFailed });
  });

  it('quitar una imagen deja su archivo para borrarse en una hora, revisando el recorte', async () => {
    mockLienzo = {
      ...mockLienzo,
      doc: { pages: 1, elements: [{ id: 'img1', type: 'image', page: 1, x: 0.1, y: 0.1, w: 0.3, ar: 1, rot: 0, z: 1, locked: false, group: null, style: {}, content: { path: 'u1/l1/anotaciones/img1.jpg' } }] },
    };
    await montar();
    await responder({ type: 'remove', id: 'img1' });
    expect(ultimas()).toEqual([]);
    expect(mockEncolar).toHaveBeenCalledWith(expect.objectContaining({ op: 'imageCleanup', itemId: 'l1', id: 'img1', canvasId: 'r1', due: expect.any(Number) }));
  });
});

describe('C3: polaroid, cita, calificación y libro (T343)', () => {
  const elegirFoto = async () => {
    await fireEvent.press(screen.getByRole('button', { name: A.imageGallery }));
    await act(async () => undefined);
  };

  it('polaroid doble: se pega con su forma, cada hueco recibe su foto, lleva pie y al cambiarla suelta la foto que sobra', async () => {
    await montar();
    await agregar(C.polaroid);
    await fireEvent.press(screen.getByRole('button', { name: C.variants.double }));
    expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'polaroid', ar: 0.62 });
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'polaroid', locator: { ar: 0.62 }, content: { variant: 'double', srcs: ['', ''] } });

    await fireEvent.press(screen.getByRole('button', { name: C.photo }));
    await fireEvent.press(screen.getByRole('button', { name: C.photoN(2) }));
    await elegirFoto();
    expect(ultimas()[0].content.srcs).toEqual(['', 'data:image/jpeg;base64,FOTO']);
    expect(mockSubir).toHaveBeenCalledWith('l1', expect.any(String), expect.any(Uint8Array));

    await fireEvent.press(screen.getByRole('button', { name: C.captionAction }));
    await fireEvent.changeText(screen.getByPlaceholderText(C.captionPlaceholder), ' Buenos Aires ');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(ultimas()[0].content.text).toBe('Buenos Aires');

    mockEncolar.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: C.changePolaroid }));
    await fireEvent.press(screen.getByRole('button', { name: C.variants.classic }));
    expect(ultimas()[0]).toMatchObject({ locator: { ar: 1.19 }, content: { variant: 'classic', srcs: [''] } });
    expect(mockEncolar).toHaveBeenCalledWith(expect.objectContaining({ op: 'imageCleanup', canvasId: 'r1' }));
  });

  it('la foto recién puesta se ve con su vista previa aunque ya haya dirección de R2 (la subida puede no haber terminado)', async () => {
    mockUrlDeR2 = true;
    await montar();
    await agregar(C.polaroid);
    await fireEvent.press(screen.getByRole('button', { name: C.variants.tape }));
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: C.photo }));
    await elegirFoto();
    expect(ultimas()[0].content.srcs).toEqual(['data:image/jpeg;base64,FOTO']);
  });

  it('cita: no se pega vacía; con texto y quién la dice, sí; doble toque la edita', async () => {
    await montar();
    await agregar(C.quote);
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(screen.getByText(C.quoteRequired)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(C.quoteText), 'Andábamos sin buscarnos');
    await fireEvent.changeText(screen.getByLabelText(C.quoteWho), 'Horacio');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'quote', ar: 0.6 });
    await tocarPagina();
    const [cita] = ultimas();
    expect(cita).toMatchObject({ kind: 'quote', content: { text: 'Andábamos sin buscarnos', who: 'Horacio', chapter: '', note: '' } });
    await responder({ type: 'edit', id: cita.id });
    expect(screen.getByDisplayValue('Andábamos sin buscarnos')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(C.quoteChapter), '7');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    // Quién y capítulo van juntos al motor, en un renglón (T393).
    expect(ultimas()[0].content.who).toMatch(/, 7$/);
  });

  it('calificación: al pegarla se abre su hoja; sube de medio en medio y se pasa a número', async () => {
    await montar();
    await agregar(C.rating);
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'rating', content: { scale: 'stars', value: 0 } });
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByRole('button', { name: C.ratingMore }));
    expect(ultimas()[0].content.value).toBe(1.5);
    expect(screen.getByText(C.ratingValue(1.5, 5))).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: C.scales.number }));
    expect(ultimas()[0]).toMatchObject({ locator: { ar: 0.42 }, content: { scale: 'number', value: 3 } });
  });

  it('libro: se elige de la Biblioteca, se ve con su título y color, y se abre', async () => {
    await montar();
    await agregar(C.book);
    await fireEvent.press(screen.getByRole('button', { name: /^Rayuela/ }));
    expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'book', ar: 1.5 });
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'book', content: { title: 'Rayuela', coverColor: '#2E7D32' } });
    await fireEvent.press(screen.getByRole('button', { name: C.openBook }));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith({ pathname: '/(app)/book/[id]', params: { id: 'l2' } });
  });
});

describe('papeles y más (T343b)', () => {
  const T = C.assets;
  it('un papel se pega con su forma y conserva su textura; un doodle se tiñe; el color se elige en Estilo', async () => {
    await montar();
    await agregar(T.title);
    await fireEvent.press(screen.getByRole('button', { name: T.names['papel-rasgado'] }));
    const tool = herramientaPuesta() as { type: string; tool: string; ar: number };
    expect(tool).toMatchObject({ type: 'tool', tool: 'asset' });
    expect(tool.ar).toBeCloseTo(1.225, 2);
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'asset', content: { asset: 'basicos/papel-rasgado', mode: 'textura', label: T.names['papel-rasgado'] } });
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    await fireEvent.press(screen.getByRole('button', { name: C.style.color }));
    await fireEvent.changeText(screen.getByLabelText(C.color.hex), '#2E7D32');
    await fireEvent.press(screen.getByRole('button', { name: C.color.use }));
    expect(ultimas()[0].content.color).toBe('#2E7D32');
  });

  it('los doodles están en su pestaña y se pegan como trazo', async () => {
    await montar();
    await agregar(T.title);
    await fireEvent.press(screen.getByRole('tab', { name: T.categories.doodle }));
    await fireEvent.press(screen.getByRole('button', { name: T.names.destellos }));
    await tocarPagina();
    expect(ultimas()[0].content).toMatchObject({ asset: 'basicos/destellos', mode: 'trazo' });
  });
});

it('guardar como plantilla: con nombre, sin fotos y con el libro como "este libro" (T344)', async () => {
  const T = C.templates;
  mockLienzo = {
    ...mockLienzo,
    title: 'Personajes',
    doc: {
      pages: 1,
      elements: [
        { id: 'p', type: 'polaroid', page: 1, x: 0.1, y: 0.1, w: 0.3, ar: 1.19, rot: 0, z: 1, locked: false, group: null, style: {}, content: { variant: 'classic', paths: ['u1/l1/anotaciones/f.jpg'], text: 'París' } },
        { id: 'b', type: 'book', page: 1, x: 0.5, y: 0.1, w: 0.3, ar: 1.5, rot: 0, z: 2, locked: false, group: null, style: {}, content: { itemId: 'l1' } },
      ],
    },
  };
  await montar();
  await fireEvent.press(screen.getByRole('button', { name: T.save }));
  expect(screen.getByDisplayValue('Personajes')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(T.nameLabel), 'Mi collage');
  await fireEvent.press(screen.getByRole('button', { name: C.save }));
  const [plantilla] = mockGuardarPlantilla.mock.calls[0] as [{ name: string; orientation: string; doc: { elements: { type: string; content: Record<string, unknown> }[] } }];
  expect(plantilla.name).toBe('Mi collage');
  expect(plantilla.orientation).toBe('landscape');
  expect(plantilla.doc.elements.find((e) => e.type === 'polaroid')?.content.paths).toEqual(['']);
  expect(plantilla.doc.elements.find((e) => e.type === 'book')?.content.itemId).toBe('este-libro');
});

describe('tapas del Journal (T346)', () => {
  const tapa = (face: 'front' | 'spine' | 'back') => {
    globalThis.setParametrosDeRuta({ id: 't1', item: 'j1' });
    mockLienzo = { ...mockLienzo, id: 't1', context: 'cover', face, item_id: 'j1', orientation: 'portrait' };
  };

  it('la portada se decora sobre el material del Journal, con el nombre de la cara y sin fondo, plantilla ni exportar', async () => {
    tapa('front');
    await montar();
    expect(mockEnviados[0]).toEqual({ type: 'openCanvas', orientation: 'portrait', pages: 1, mode: 'paged' });
    expect(mockEnviados).toContainEqual({ type: 'canvasBackground', color: { color: '#6B3E26', material: 'wood' } });
    expect(screen.getByText(`${es.library.journal.faces.front} · Mi año`)).toBeTruthy();
    for (const nombre of [C.background, C.templates.save, C.export]) expect(screen.queryByRole('button', { name: nombre })).toBeNull();
    expect(screen.getByRole('button', { name: C.add })).toBeTruthy();
  });

  it('el lomo es alto y angosto, como en el librero, y la contraportada usa su propio material', async () => {
    tapa('spine');
    await montar();
    const abrir = mockEnviados[0] as { aspect?: number };
    expect(abrir.aspect).toBeCloseTo(proporcionDeCara('portrait', 'spine', 240));
    mockEnviados.length = 0;
    tapa('back');
    await montar();
    expect(mockEnviados).toContainEqual({ type: 'canvasBackground', color: { color: '#112233', material: 'linen' } });
  });

  it('lo elegido en una tapa se puede hundir, y se pinta con su acabado; en un recorte no hay acabado (T348)', async () => {
    tapa('front');
    mockLienzo = {
      ...mockLienzo,
      doc: { pages: 1, elements: [{ id: 'f', type: 'shape', page: 1, x: 0.1, y: 0.1, w: 0.3, ar: 1, rot: 0, z: 1, locked: false, group: null, style: {}, content: { shape: 'star' } }] },
    };
    await montar();
    await responder({ type: 'select', id: 'f' });
    await fireEvent.press(screen.getByRole('button', { name: C.finish.title }));
    await fireEvent.press(screen.getByRole('button', { name: C.finish.debossed }));
    // Recortado deja ver las hojas, del color de los cantos del Journal.
    expect(ultimas()[0].content).toMatchObject({ color: '#0000004D', treatment: 'debossed' });
    await fireEvent.press(screen.getByRole('button', { name: C.finish.title }));
    expect(screen.getByRole('button', { name: `${C.finish.debossed} · ${C.finish.current}` })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: C.finish.cutout }));
    expect(ultimas()[0].content).toMatchObject({ color: '#F7F5EF', treatment: 'cutout' });
  });

  it('hundido conserva el color que ya tenía, se cambia en Color y "Original" vuelve al tono del material (T366)', async () => {
    tapa('front');
    mockLienzo = {
      ...mockLienzo,
      doc: { pages: 1, elements: [{ id: 't', type: 'textbox', page: 1, x: 0.1, y: 0.1, w: 0.4, ar: 0.3, rot: 0, z: 1, locked: false, group: null, style: { color: '#F2C14E' }, content: { text: 'Hola' } }] },
    };
    await montar();
    await responder({ type: 'select', id: 't' });
    await fireEvent.press(screen.getByRole('button', { name: C.finish.title }));
    await fireEvent.press(screen.getByRole('button', { name: C.finish.debossed }));
    expect(ultimas()[0].content).toMatchObject({ color: '#F2C14EA6', treatment: 'debossed' });
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    await fireEvent.press(screen.getByRole('button', { name: C.style.color }));
    await fireEvent.press(screen.getByRole('button', { name: C.color.named(C.color.names.darkRed, '#C00000') }));
    await fireEvent.press(screen.getByRole('button', { name: C.color.use }));
    expect(ultimas()[0].content).toMatchObject({ color: '#C00000A6', treatment: 'debossed' });
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    await fireEvent.press(screen.getByRole('button', { name: C.style.color }));
    await fireEvent.press(screen.getByRole('button', { name: C.finish.original }));
    expect(ultimas()[0].content).toMatchObject({ color: '#0000004D', treatment: 'debossed' });
  });

  it('en un recorte de un libro no hay acabado', async () => {
    mockLienzo = {
      ...mockLienzo,
      doc: { pages: 1, elements: [{ id: 'f', type: 'shape', page: 1, x: 0.1, y: 0.1, w: 0.3, ar: 1, rot: 0, z: 1, locked: false, group: null, style: {}, content: { shape: 'star' } }] },
    };
    await montar();
    await responder({ type: 'select', id: 'f' });
    expect(screen.queryByRole('button', { name: C.finish.title })).toBeNull();
  });

  it('lo que se pega en una tapa se guarda con su cara', async () => {
    tapa('front');
    await montar();
    await agregar(C.text);
    await tocarPagina();
    await responder({ type: 'text', id: (ultimas()[0] as AnotacionEnMotor).id, text: 'Mi año' });
    await waitFor(() => expect(mockEncolar).toHaveBeenCalled(), { timeout: 2000 });
    expect((mockEncolar.mock.calls.at(-1) as unknown[] | undefined)?.[0]).toMatchObject({ op: 'canvas', canvas: { context: 'cover', face: 'front', item_id: 'j1' } });
  });
});

describe('dato, muestra y fragmentos (T349)', () => {
  it('un dato de la biblioteca de este año se pega ya contado', async () => {
    await montar();
    await agregar(C.stat);
    await fireEvent.press(screen.getByRole('button', { name: C.stats.names.booksFinished }));
    expect(herramientaPuesta()).toMatchObject({ type: 'tool', tool: 'stat' });
    await tocarPagina();
    const anio = new Date().getFullYear();
    expect(ultimas()[0]).toMatchObject({ kind: 'stat', content: { title: '0', text: C.stats.label('booksFinished', 0), note: C.stats.period(anio) } });
  });

  it('una muestra de color pide su color al pegarse', async () => {
    await montar();
    await agregar(C.swatch);
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'swatch' });
    expect(screen.getByLabelText(C.color.hex)).toBeTruthy();
  });

  it('un fragmento de texto se pega como cita con su página', async () => {
    await montar();
    await agregar(C.fragment);
    await fireEvent.press(screen.getByRole('button', { name: /Andábamos sin buscarnos/ }));
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'quote', content: { text: 'Andábamos sin buscarnos', who: 'p. 12' } });
  });

  it('un fragmento de imagen se copia al recorte', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = jest.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer })) as unknown as typeof fetch;
    try {
      await montar();
      await agregar(C.fragment);
      await fireEvent.press(screen.getByRole('button', { name: new RegExp(C.fragmentImage) }));
      await waitFor(() => expect(herramientaPuesta()).toMatchObject({ type: 'tool', tool: 'image', ar: 0.75 }));
      await tocarPagina();
      expect(ultimas()[0]).toMatchObject({ kind: 'image' });
      expect(mockSubir).toHaveBeenCalled();
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('texto: girar, sentido y tamaño (T363)', () => {
  const conTexto = (extra: Record<string, unknown> = {}) => {
    mockLienzo = {
      ...mockLienzo,
      doc: { pages: 1, elements: [{ id: 't', type: 'textbox', page: 1, x: 0.1, y: 0.1, w: 0.6, ar: 0.25, rot: 0, z: 1, locked: false, group: null, style: {}, content: { text: 'Mi año' } }] },
      ...extra,
    };
  };

  it('el texto se gira de 90 en 90 y su letra crece hasta 8 veces desde Estilo', async () => {
    conTexto();
    await montar();
    await responder({ type: 'select', id: 't' });
    await fireEvent.press(screen.getByRole('button', { name: C.rotate90 }));
    expect(ultimas()[0].content.rot).toBe(90);
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    await fireEvent.press(screen.getByRole('button', { name: C.style.bigger }));
    expect(screen.getByText('125 %')).toBeTruthy();
    for (let i = 0; i < 20; i++) await fireEvent.press(screen.getByRole('button', { name: C.style.bigger }));
    expect(ultimas()[0].content.size).toBe(8);
    expect(screen.getByRole('button', { name: C.style.bigger })).toBeDisabled();
  });

  it('alineación como en Word (T381): centrar, a la derecha, justificar y volver a la izquierda; se deshace', async () => {
    conTexto();
    await montar();
    await responder({ type: 'select', id: 't' });
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    expect(screen.getByRole('button', { name: C.style.aligns.left })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: C.style.aligns.center }));
    expect(ultimas()[0].content.align).toBe('center');
    await fireEvent.press(screen.getByRole('button', { name: C.style.aligns.justify }));
    expect(ultimas()[0].content.align).toBe('justify');
    expect(screen.getByRole('button', { name: C.style.aligns.justify })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: C.style.aligns.left }));
    expect(ultimas()[0].content).not.toHaveProperty('align');
  });

  it('en una tapa, el texto cambia de sentido; en un recorte no hay sentido', async () => {
    conTexto();
    await montar();
    await responder({ type: 'select', id: 't' });
    expect(screen.queryByRole('button', { name: C.direction.title })).toBeNull();
    globalThis.setParametrosDeRuta({ id: 't1', item: 'j1' });
    conTexto({ id: 't1', context: 'cover', face: 'spine', item_id: 'j1', orientation: 'portrait' });
    mockEnviados.length = 0;
    await montar();
    await responder({ type: 'select', id: 't' });
    await fireEvent.press(screen.getByRole('button', { name: C.direction.title }));
    await fireEvent.press(screen.getByRole('button', { name: C.direction.up }));
    expect(ultimas()[0].content).toMatchObject({ direction: 'up' });
    // La caja se volteó: ahora es alta.
    expect(ultimas()[0].locator.ar).toBeCloseTo(4);
  });
});

describe('colores con nombre (T365)', () => {
  it('básicos, Office y los de tus portadas, cada uno con su nombre; elegir uno lo pone en HEX', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: C.background }));
    await fireEvent.press(screen.getByRole('button', { name: C.color.named(C.color.names.darkRed, '#C00000') }));
    expect(screen.getByDisplayValue('#C00000')).toBeTruthy();
    expect(screen.getByText(C.color.named(C.color.names.darkRed, '#C00000'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: C.color.named('Rayuela', '#2E7D32') }));
    expect(screen.getByDisplayValue('#2E7D32')).toBeTruthy();
    expect(screen.getByRole('button', { name: C.color.named(C.color.names.black, '#000000') })).toBeTruthy();
  });
});

describe('más módulos (T349b)', () => {
  const M = C.more;

  it('una checklist se llena, se pega y se edita con doble toque (marcar y quitar renglones)', async () => {
    await montar();
    await agregar(M.checklist);
    await fireEvent.changeText(screen.getByLabelText(M.listTitle), 'Mi TBR');
    await fireEvent.changeText(screen.getByLabelText(M.item(1)), 'Rayuela');
    await fireEvent.press(screen.getByRole('button', { name: M.addItem }));
    await fireEvent.changeText(screen.getByLabelText(M.item(2)), 'Ficciones');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(herramientaPuesta()).toMatchObject({ type: 'tool', tool: 'checklist' });
    await tocarPagina();
    const lista = ultimas()[0];
    expect(lista).toMatchObject({ kind: 'checklist', content: { text: 'Mi TBR', items: [{ text: 'Rayuela', done: false }, { text: 'Ficciones', done: false }] } });
    await responder({ type: 'edit', id: lista.id });
    await fireEvent.press(screen.getByRole('checkbox', { name: M.checkItem(1) }));
    await fireEvent.press(screen.getByRole('button', { name: M.removeItem(2) }));
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(ultimas()[0].content).toMatchObject({ items: [{ text: 'Rayuela', done: true }] });
  });

  it('mood, canción, fecha (hoy por omisión) y timeline', async () => {
    await montar();
    await agregar(M.mood);
    await fireEvent.press(screen.getByRole('button', { name: M.moods.crying }));
    await fireEvent.changeText(screen.getByLabelText(M.moodWord), 'Destrozada');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    await tocarPagina(0.1, 0.1);
    expect(ultimas().at(-1)).toMatchObject({ kind: 'mood', content: { mood: 'crying', text: 'Destrozada' } });
    await responder({ type: 'select', id: null });

    await agregar(M.song);
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    expect(screen.getByText(M.songRequired)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(M.songTitle), 'Cardigan');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    await tocarPagina(0.3, 0.3);
    expect(ultimas().at(-1)).toMatchObject({ kind: 'song', content: { text: 'Cardigan', who: '' } });
    await responder({ type: 'select', id: null });

    await agregar(M.date);
    await fireEvent.changeText(screen.getByLabelText(M.place), 'Mi cuarto');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    await tocarPagina(0.5, 0.5);
    const hoy = new Date();
    expect(ultimas().at(-1)?.content.note).toBe('Mi cuarto');
    expect(ultimas().at(-1)?.content.title).toContain(String(hoy.getFullYear()));
    await responder({ type: 'select', id: null });

    await agregar(M.timeline);
    await fireEvent.changeText(screen.getByLabelText(M.item(1)), 'Empecé el libro');
    await fireEvent.press(screen.getByRole('button', { name: C.save }));
    await tocarPagina(0.6, 0.6);
    expect(ultimas().at(-1)).toMatchObject({ kind: 'timeline', content: { items: [{ text: 'Empecé el libro' }] } });
  });
});

it('"Colores de la página" recolorea todo por su papel: la tinta, los textos (T368)', async () => {
  mockLienzo = {
    ...mockLienzo,
    doc: {
      pages: 1,
      elements: [
        { id: 't', type: 'textbox', page: 1, x: 0.1, y: 0.1, w: 0.4, ar: 0.3, rot: 0, z: 1, locked: false, group: null, style: {}, content: { text: 'Hola' } },
        { id: 'f', type: 'shape', page: 1, x: 0.5, y: 0.5, w: 0.2, ar: 1, rot: 0, z: 2, locked: false, group: null, style: {}, content: { shape: 'star' } },
      ],
    },
  };
  await montar();
  await fireEvent.press(screen.getByRole('button', { name: C.pageColors.title }));
  await fireEvent.press(screen.getByRole('button', { name: `${C.pageColors.ink} · ${C.pageColors.asIs}` }));
  await fireEvent.press(screen.getByRole('button', { name: C.color.named(C.color.names.darkRed, '#C00000') }));
  await fireEvent.press(screen.getByRole('button', { name: C.color.use }));
  const [t, f] = ultimas();
  expect(t.content.color).toBe('#C00000');
  expect(f.content.color).toBeUndefined();
});

describe('panel "Agregar" (T391)', () => {
  const P = C.addPanel;

  it('las piezas van por categoría; tocar una la pone al centro, elegida y con su aviso', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: C.add }));
    for (const titulo of Object.values(P.categories)) expect(screen.getByText(titulo.toUpperCase())).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: C.polaroid }));
    await fireEvent.press(screen.getByRole('button', { name: C.variants.tape }));
    expect(herramientaPuesta()).toEqual({ type: 'tool', tool: 'polaroid', ar: expect.any(Number) });
    await tocarPagina(0.38, 0.3);
    const [polaroid] = ultimas();
    expect(polaroid).toMatchObject({ kind: 'polaroid', content: { variant: 'tape' } });
    expect(ultimoSelect()).toMatchObject({ id: polaroid.id });
    expect(screen.getByText(P.placed)).toBeTruthy();
    // Al moverla, el aviso se va.
    await responder({ type: 'move', id: polaroid.id, locator: { page: 1, x: 0.5, y: 0.5, w: 0.3, ar: 1.2 } });
    expect(screen.queryByText(P.placed)).toBeNull();
  });

  it('lo puesto queda en Recientes y se vuelve a poner con un toque', async () => {
    await montar();
    await agregar(C.polaroid);
    await fireEvent.press(screen.getByRole('button', { name: C.variants.mini }));
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: es.library.annotations.done }));
    await fireEvent.press(screen.getByRole('button', { name: C.add }));
    expect(screen.getByText(P.recent.toUpperCase())).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: `${P.recent}: ${P.polaroidName(C.variants.mini)}` }));
    expect(herramientaPuesta()).toMatchObject({ type: 'tool', tool: 'polaroid' });
  });

  it('buscar encuentra piezas, variantes y papeles; si no hay, lo dice', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: C.add }));
    await fireEvent.changeText(screen.getByLabelText(P.searchLabel), 'cinta');
    expect(screen.getByRole('button', { name: P.polaroidName(C.variants.tape) })).toBeTruthy();
    expect(screen.getByRole('button', { name: C.assets.names['cinta-lisa'] })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: C.assets.names['cinta-lisa'] }));
    expect(herramientaPuesta()).toMatchObject({ type: 'tool', tool: 'asset' });
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: es.library.annotations.done }));
    await fireEvent.press(screen.getByRole('button', { name: C.add }));
    await fireEvent.changeText(screen.getByLabelText(P.searchLabel), 'zzz');
    expect(screen.getByText(P.noResults('zzz'))).toBeTruthy();
  });

  it('una forma nace del color elegido y en contorno', async () => {
    await montar();
    await agregar(C.shape);
    await fireEvent.press(screen.getByRole('radio', { name: `${P.fill} #FFFFFF` }));
    await fireEvent.press(screen.getByRole('tab', { name: P.fillModes.outline }));
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.star }));
    await tocarPagina();
    expect(ultimas()[0]).toMatchObject({ kind: 'shape', content: { shape: 'star', color: '#FFFFFF', outline: true } });
  });

  it('en Estilo, una forma pasa a contorno y vuelve a relleno', async () => {
    await montar();
    await agregar(C.shape);
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.rect }));
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: C.style.open }));
    await fireEvent.press(screen.getByRole('tab', { name: P.fillModes.outline }));
    expect(ultimas()[0].content.outline).toBe(true);
    await fireEvent.press(screen.getByRole('tab', { name: P.fillModes.filled }));
    expect(ultimas()[0].content.outline).toBeUndefined();
  });

  it('la barra dice qué hace cada botón', async () => {
    await montar();
    expect(screen.getByText(C.short.background)).toBeTruthy();
    expect(screen.getByText(C.short.export)).toBeTruthy();
    await agregar(C.text);
    await tocarPagina();
    for (const nombre of [C.short.style, C.short.front, C.short.back, C.short.duplicate, C.short.remove]) expect(screen.getByText(nombre)).toBeTruthy();
  });
});

describe('Capas (T392)', () => {
  it('lista las piezas de arriba abajo; tocar una la elige y se sube o se baja un lugar', async () => {
    await montar();
    await agregar(C.shape);
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.star }));
    await tocarPagina();
    await fireEvent.press(screen.getByRole('button', { name: es.library.annotations.done }));
    await agregar(C.polaroid);
    await fireEvent.press(screen.getByRole('button', { name: C.variants.classic }));
    await tocarPagina(0.5, 0.5);
    await fireEvent.press(screen.getByRole('button', { name: es.library.annotations.done }));
    await fireEvent.press(screen.getByRole('button', { name: C.layers.title }));
    const polaroid = C.addPanel.polaroidName(C.variants.classic);
    const nombres = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel).filter((n) => n === polaroid || n === C.shapes.star);
    expect(nombres).toEqual([polaroid, C.shapes.star]);
    await fireEvent.press(screen.getByRole('button', { name: C.shapes.star }));
    const estrella = ultimas().find((x) => x.kind === 'shape');
    expect(ultimoSelect()).toMatchObject({ id: estrella?.id });
    await fireEvent.press(screen.getByRole('button', { name: C.layers.up }));
    expect(ultimas().at(-1)?.kind).toBe('shape');
    expect(screen.getByRole('button', { name: C.layers.up })).toBeDisabled();
  });
});

it('cita (T393): "De" toma el libro de la página, lleva página y va sobre una tarjeta; se cambia a polaroid', async () => {
  await montar();
  await agregar(C.book);
  await fireEvent.press(screen.getByRole('button', { name: /^Rayuela/ }));
  await tocarPagina();
  await fireEvent.press(screen.getByRole('button', { name: es.library.annotations.done }));
  await agregar(C.quote);
  await fireEvent.changeText(screen.getByLabelText(C.quoteText), 'Andábamos sin buscarnos');
  await fireEvent.press(screen.getByRole('button', { name: 'Rayuela' }));
  expect(screen.getByDisplayValue('Julio Cortázar, Rayuela')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(C.quotePage), '40');
  await fireEvent.press(screen.getByRole('radio', { name: C.quoteLooks.card }));
  await fireEvent.press(screen.getByRole('button', { name: C.save }));
  await tocarPagina(0.3, 0.5);
  const cita = ultimas().find((x) => x.kind === 'quote');
  expect(cita?.content).toMatchObject({ text: 'Andábamos sin buscarnos', who: 'Julio Cortázar, Rayuela, p. 40', look: 'card', fill: '#EFE6D2' });
  await fireEvent.press(screen.getByRole('button', { name: C.quoteEdit }));
  await fireEvent.press(screen.getByRole('radio', { name: C.quoteLooks.polaroid }));
  await fireEvent.press(screen.getByRole('button', { name: C.save }));
  expect(ultimas().find((x) => x.kind === 'quote')?.content.look).toBe('polaroid');
  // "Otra persona…" deja escribir quién la dice.
  await fireEvent.press(screen.getByRole('button', { name: C.quoteEdit }));
  await fireEvent.press(screen.getByRole('button', { name: C.quoteSomeoneElse }));
  await fireEvent.changeText(screen.getByLabelText(C.quoteWho), 'La Maga');
  await fireEvent.press(screen.getByRole('button', { name: C.save }));
  expect(ultimas().find((x) => x.kind === 'quote')?.content.who).toBe('La Maga, p. 40');
});
