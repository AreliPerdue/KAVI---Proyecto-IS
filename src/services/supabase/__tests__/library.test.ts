/**
 * KAVI Library sobre Supabase (T275, T313): las consultas que arma, los archivos en R2 y los errores.
 * La RLS y el tope se probaron contra Postgres (PGlite) al escribir la migración.
 */
import { fakeSupabase } from '@/services/supabase/__tests__/fake-supabase';
import { es } from '@/i18n/es';

const mockSb = fakeSupabase();
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockSb.client }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras el mock */
const { supabaseLibrary } = require('@/services/supabase/library') as typeof import('@/services/supabase/library');

beforeEach(() => {
  mockSb.llamadas.length = 0;
  mockSb.responder({ data: [], error: null });
});

it('listar pide las piezas de la persona, de la más nueva a la más vieja', async () => {
  await supabaseLibrary.listItems('u1');
  expect(mockSb.argsDe('from')).toEqual(['library_items']);
  expect(mockSb.argsDe('eq')).toEqual(['owner_id', 'u1']);
  expect(mockSb.argsDe('order')).toEqual(['created_at', { ascending: false }]);
});

it('crear manda el dueño y el título recortado', async () => {
  mockSb.responder({ data: { id: 'l1' }, error: null });
  await supabaseLibrary.createItem('u1', { family: 'book', kind: 'pdf', title: '  Rayuela  ' });
  expect(mockSb.argsDe('insert')?.[0]).toEqual(expect.objectContaining({ owner_id: 'u1', title: 'Rayuela', family: 'book' }));
});

it('el error de tope de la base se traduce a un mensaje para la persona', async () => {
  mockSb.responder({ data: null, error: { message: 'library_quota', code: 'P0001', hint: 'library_quota' } as never });
  await expect(supabaseLibrary.createItem('u1', { family: 'book', kind: 'pdf', title: 'X', file_size: 10 })).rejects.toThrow(es.errors.libraryQuota);
});

/** Archivos en R2 (T313): la app pide la firma a `api/library-files` y sube o baja directo. */
describe('archivos en R2', () => {
  const mockFetch = jest.fn();
  const original = globalThis.fetch;
  const json = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
  /** Cuerpo de la llamada número `n` a la función. */
  const cuerpoDe = (n: number) => JSON.parse((mockFetch.mock.calls[n][1] as { body: string }).body) as Record<string, unknown>;

  beforeAll(() => {
    (mockSb.client as Record<string, unknown>).auth = { getSession: async () => ({ data: { session: { access_token: 'jwt-1' } } }) };
    globalThis.fetch = mockFetch as unknown as typeof fetch;
  });
  afterAll(() => {
    globalThis.fetch = original;
  });
  beforeEach(() => mockFetch.mockReset());

  it('un archivo de más de 50 MB ni siquiera pide firma', async () => {
    const grande = new Uint8Array(50 * 1024 * 1024 + 1);
    await expect(supabaseLibrary.uploadFile('u1', 'l1', 'x.pdf', grande, 'application/pdf')).rejects.toThrow(es.errors.libraryFileTooBig);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('subir pide la firma con la sesión y manda el archivo a R2 con un nombre seguro', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { url: 'https://r2/firmada', headers: { 'content-type': 'application/pdf' } })).mockResolvedValueOnce(json(200, {}));
    const cuerpo = new Uint8Array([1, 2, 3]);
    const ruta = await supabaseLibrary.uploadFile('u1', 'l1', 'Cien años/de soledad.pdf', cuerpo, 'application/pdf');
    expect(ruta).toBe('u1/l1/Cien-anos-de-soledad.pdf');
    expect(mockFetch.mock.calls[0][0]).toBe('https://kavi-proyecto-is.vercel.app/api/library-files');
    expect((mockFetch.mock.calls[0][1] as { headers: Record<string, string> }).headers.authorization).toBe('Bearer jwt-1');
    expect(cuerpoDe(0)).toEqual({ action: 'upload', itemId: 'l1', path: 'u1/l1/Cien-anos-de-soledad.pdf', contentType: 'application/pdf', size: 3 });
    expect(mockFetch.mock.calls[1]).toEqual(['https://r2/firmada', { method: 'PUT', headers: { 'content-type': 'application/pdf' }, body: cuerpo }]);
  });

  it('si R2 rechaza la subida, falla con un mensaje claro', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { url: 'https://r2/firmada', headers: {} })).mockResolvedValueOnce(json(403, {}));
    await expect(supabaseLibrary.uploadFile('u1', 'l1', 'a.pdf', new Uint8Array([1]), 'application/pdf')).rejects.toThrow(es.errors.libraryUploadFailed);
  });

  it('si la subida a R2 se corta (en web, CORS se ve así), no dice "sin conexión": la firma sí llegó', async () => {
    const aviso = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockFetch.mockResolvedValueOnce(json(200, { url: 'https://r2/firmada', headers: {} })).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(supabaseLibrary.uploadFile('u1', 'l1', 'a.pdf', new Uint8Array([1]), 'application/pdf')).rejects.toThrow(es.errors.libraryUploadFailed);
    aviso.mockRestore();
  });

  it('con force, la fila se borra aunque R2 no responda (deshacer una importación fallida)', async () => {
    mockSb.encolar({ data: { id: 'l1', owner_id: 'u1' }, error: null }, { data: null, error: null });
    mockFetch.mockResolvedValueOnce(json(502, { code: 'failed' }));
    await supabaseLibrary.removeItem('l1', { force: true });
    expect(mockSb.secuencia).toContain('delete');
  });

  it.each([
    ['unavailable', es.errors.libraryFilesUnavailable],
    ['forbidden', es.errors.noPermission],
    ['tooBig', es.errors.libraryFileTooBig],
    ['otro', es.errors.libraryFilesFailed],
  ])('el error "%s" de la función sale en el idioma de la app', async (code, mensaje) => {
    mockFetch.mockResolvedValueOnce(json(403, { code, error: 'en español' }));
    await expect(supabaseLibrary.fileUrl('u1/l1/a.pdf')).rejects.toThrow(mensaje);
  });

  it('crear un club hace la copia de quien lo crea (su libro se queda intacto); si la copia falla, el club se borra (T384)', async () => {
    const club = { id: 'c1', host_id: 'u1' };
    const fuente = { title: 'Rayuela', authors: [], kind: 'pdf', file_size: 3, file_path: 'u1/l1/rayuela.pdf', cover_path: null, cover_color: null, page_count: 10 };
    mockSb.encolar({ data: club, error: null }, { data: fuente, error: null }, { data: { id: 'copia' }, error: null }, { data: null, error: null });
    mockFetch.mockResolvedValueOnce(json(200, { copied: 1 }));
    await expect(supabaseLibrary.createClub('u1', { sourceItemId: 'l1', name: ' Club ' })).resolves.toEqual(club);
    expect(cuerpoDe(0)).toEqual(expect.objectContaining({ action: 'clubCopy', clubId: 'c1' }));
    const insertos = mockSb.llamadas.filter((l) => l[0] === 'insert').map((l) => l[1] as Record<string, unknown>);
    expect(insertos[1]).toEqual(expect.objectContaining({ owner_id: 'u1', club_id: 'c1', title: 'Rayuela', file_size: 3 }));
    expect(insertos[1].file_path).toMatch(/^u1\/[0-9a-f-]{36}\/rayuela\.pdf$/);
    expect(mockSb.llamadas.filter((l) => l[0] === 'update').map((l) => l[1])).toEqual([{ status: 'accepted', item_id: insertos[1].id }]);

    mockSb.llamadas.length = 0;
    mockSb.encolar({ data: club, error: null }, { data: fuente, error: null }, { data: { id: 'copia' }, error: null });
    mockFetch.mockResolvedValueOnce(json(502, { code: 'failed' })).mockResolvedValueOnce(json(200, {}));
    await expect(supabaseLibrary.createClub('u1', { sourceItemId: 'l1', name: 'Club' })).rejects.toThrow();
    expect(mockSb.llamadas.filter((l) => l[0] === 'from').map((l) => l[1])).toEqual(['library_clubs', 'library_items', 'library_items', 'library_clubs']);
    expect(mockSb.secuencia.filter((m: string) => m === 'delete')).toHaveLength(2);
  });

  it('la dirección para leer la firma la función', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { url: 'https://r2/leer' }));
    expect(await supabaseLibrary.fileUrl('u1/l1/a.pdf')).toBe('https://r2/leer');
    expect(cuerpoDe(0)).toEqual({ action: 'read', path: 'u1/l1/a.pdf' });
  });

  it('borrar una pieza borra primero sus archivos y después la fila', async () => {
    mockSb.encolar({ data: { id: 'l1', owner_id: 'u1' }, error: null }, { data: null, error: null });
    mockFetch.mockResolvedValueOnce(json(200, { removed: 2 }));
    await supabaseLibrary.removeItem('l1');
    expect(cuerpoDe(0)).toEqual({ action: 'delete', itemId: 'l1' });
    expect(mockSb.secuencia).toContain('delete');
  });

  it('si no se pudieron borrar los archivos, la fila se queda (no deja archivos huérfanos)', async () => {
    mockSb.encolar({ data: { id: 'l1', owner_id: 'u1' }, error: null });
    mockFetch.mockResolvedValueOnce(json(502, { code: 'failed' }));
    await expect(supabaseLibrary.removeItem('l1')).rejects.toThrow(es.errors.libraryFilesFailed);
    expect(mockSb.secuencia).not.toContain('delete');
  });

  it('borrar todos los archivos lo decide la sesión, no un id de la app', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { removed: 3 }));
    await supabaseLibrary.removeAllFiles('u1');
    expect(cuerpoDe(0)).toEqual({ action: 'deleteAll' });
  });

  it('sin conexión lo dice así', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(supabaseLibrary.fileUrl('u1/l1/a.pdf')).rejects.toThrow(/conexión/i);
  });

  it('una fuente: primero la fila, luego el archivo; si la subida falla, se borra la fila', async () => {
    mockSb.encolar({ data: { id: 'f1' }, error: null }, { data: null, error: null });
    mockFetch.mockResolvedValueOnce(json(200, { url: 'https://r2/f', headers: {} })).mockResolvedValueOnce(json(500, {}));
    await expect(
      supabaseLibrary.addFont('u1', { name: 'Mi letra', format: 'ttf', body: new Uint8Array([1]), size: 1, licenseAcceptedAt: '2026-10-12T00:00:00Z' }),
    ).rejects.toThrow(es.errors.libraryUploadFailed);
    expect(cuerpoDe(0)).toEqual({ action: 'upload', fontId: 'f1', path: 'u1/fonts/Mi-letra.ttf', contentType: 'font/ttf', size: 1 });
    expect(mockSb.secuencia.filter((m) => m === 'delete')).toHaveLength(1);
  });
});

it('guardar una ficha reemplaza la de esa plantilla en esa pieza', async () => {
  mockSb.responder({ data: { id: 'c1' }, error: null });
  await supabaseLibrary.saveCard('u1', { item_id: 'l1', template_id: 't1', values: { f1: 5 } });
  expect(mockSb.argsDe('upsert')).toEqual([{ item_id: 'l1', template_id: 't1', values: { f1: 5 }, owner_id: 'u1' }, { onConflict: 'item_id,template_id' }]);
});

it('agregar a un librero dos veces no es error (ignora duplicados)', async () => {
  mockSb.encolar({ data: [{ sort_order: 2048 }], error: null }, { data: null, error: null });
  await supabaseLibrary.addToShelf('u1', 's1', 'l1');
  expect(mockSb.argsDe('upsert')).toEqual([
    { shelf_id: 's1', item_id: 'l1', owner_id: 'u1', sort_order: 3072 },
    { onConflict: 'shelf_id,item_id', ignoreDuplicates: true },
  ]);
});

describe('sagas (T315)', () => {
  it('ensureSeries reusa la que ya existe con ese nombre, sin importar mayúsculas', async () => {
    mockSb.encolar({ data: [{ id: 's1', name: 'ACOTAR' }], error: null });
    const saga = await supabaseLibrary.ensureSeries('u1', ' acotar ');
    expect(saga.id).toBe('s1');
    expect(mockSb.secuencia).not.toContain('insert');
  });

  it('si no existe, la crea con el nombre recortado', async () => {
    mockSb.encolar({ data: [], error: null }, { data: { id: 's2', name: 'Harry Potter' }, error: null });
    await supabaseLibrary.ensureSeries('u1', '  Harry Potter ');
    expect(mockSb.argsDe('insert')?.[0]).toEqual({ owner_id: 'u1', name: 'Harry Potter' });
  });
});

it('enlazar una pareja que ya estaba enlazada lo dice claro (T316)', async () => {
  mockSb.encolar({ data: null, error: { message: 'duplicate key', code: '23505' } as never });
  await expect(supabaseLibrary.addLink('u1', 'a', 'b', 'related')).rejects.toThrow(es.library.links.duplicate);
});
