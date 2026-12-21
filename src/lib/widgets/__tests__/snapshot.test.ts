/** La foto de los widgets de Android (spec 04, RF-C21; T355): qué actividades, qué libro y qué lista. */
import {
  actividadesDelDia,
  actividadesPorVenir,
  diaLocal,
  fotoValida,
  libroEnCurso,
  listaDelWidget,
  listaParaWidget,
  MAX_PENDIENTES,
  sinPendiente,
  type FotoDeWidgets,
} from '@/lib/widgets/snapshot';
import type { Activity, KaviList, LibraryItem, ListItem } from '@/types/domain';

const hora = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const act = (id: string, inicio: Date, fin: Date, extra: Partial<Activity> = {}) =>
  ({ id, title: id, start_at: inicio.toISOString(), end_at: fin.toISOString(), all_day: false, color: '#4CAF50', ...extra }) as Activity;

describe('Hoy', () => {
  const dia = new Date(2026, 11, 21);
  const a9 = new Date(2026, 11, 21, 9);
  const a10 = new Date(2026, 11, 21, 10);
  const a15 = new Date(2026, 11, 21, 15);
  const a16 = new Date(2026, 11, 21, 16);

  it('las del día, primero las de todo el día y luego por hora; las de otro día no', () => {
    const lista = actividadesDelDia(
      [act('tarde', a15, a16), act('mañana', a9, a10), act('ayer', new Date(2026, 11, 20, 9), new Date(2026, 11, 20, 10)), act('todo', dia, new Date(2026, 11, 22), { all_day: true })],
      dia,
      hora,
    );
    expect(lista.map((a) => a.id)).toEqual(['todo', 'mañana', 'tarde']);
    expect(lista[1].hora).toBe('9:00');
    expect(lista[0].hora).toBe('');
  });

  it('lo que se ve ahora: las de todo el día y las que no han terminado', () => {
    const lista = actividadesDelDia([act('mañana', a9, a10), act('tarde', a15, a16), act('todo', dia, new Date(2026, 11, 22), { all_day: true })], dia, hora);
    expect(actividadesPorVenir(lista, new Date(2026, 11, 21, 12)).map((a) => a.id)).toEqual(['todo', 'tarde']);
  });

  it('el día local va como YYYY-MM-DD', () => {
    expect(diaLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('Seguir leyendo', () => {
  const libro = (id: string, progress: number, updated_at: string, kind: LibraryItem['kind'] = 'pdf') => ({ id, progress, updated_at, kind }) as LibraryItem;

  it('el último que se leyó, sin contar los terminados, los sin empezar ni los Journals', () => {
    const items = [libro('a', 0.3, '2026-12-01'), libro('b', 0.6, '2026-12-10'), libro('fin', 1, '2026-12-20'), libro('nuevo', 0, '2026-12-20'), libro('j', 0.5, '2026-12-21', 'journal')];
    expect(libroEnCurso(items, [])?.id).toBe('b');
    // Una sesión de lectura más reciente manda sobre la última edición.
    expect(libroEnCurso(items, [{ item_id: 'a', started_at: '2026-12-15T10:00:00Z' }])?.id).toBe('a');
    expect(libroEnCurso([libro('fin', 1, '2026-12-20')], [])).toBeNull();
  });
});

describe('Una lista', () => {
  const lista = (id: string, extra: Partial<KaviList> = {}) =>
    ({ id, name: id, color: '#E24947', is_pinned: false, is_archived: false, sort_order: 1, pending_count: 1, updated_at: '2026-12-01', ...extra }) as KaviList;
  const item = (id: string, orden: number, hecho = false) => ({ id, title: id, sort_order: orden, completed_at: hecho ? '2026-12-01' : null }) as ListItem;

  it('la primera fijada; sin fijadas, la más reciente con pendientes; nunca una archivada', () => {
    expect(listaDelWidget([lista('reciente', { updated_at: '2026-12-20' }), lista('fija', { is_pinned: true })])?.id).toBe('fija');
    expect(listaDelWidget([lista('vieja'), lista('reciente', { updated_at: '2026-12-20' }), lista('vacia', { pending_count: 0, updated_at: '2026-12-21' })])?.id).toBe('reciente');
    expect(listaDelWidget([lista('arch', { is_pinned: true, is_archived: true })])).toBeNull();
  });

  it('solo pendientes, en su orden, hasta el máximo y "+n más"', () => {
    const items = [item('c', 3), item('a', 1), item('hecho', 2, true), ...Array.from({ length: 8 }, (_, i) => item(`x${i}`, 10 + i))];
    const w = listaParaWidget(lista('l'), items, (n) => `+${n} más`);
    expect(w.pendientes[0].id).toBe('a');
    expect(w.pendientes).toHaveLength(MAX_PENDIENTES);
    expect(w.pendientes.some((p) => p.id === 'hecho')).toBe(false);
    expect(w.mas).toBe('+4 más');
  });
});

describe('la foto', () => {
  const foto: FotoDeWidgets = {
    version: 1,
    generada: '2026-12-21T10:00:00Z',
    usuario: 'u1',
    dias: {},
    titulos: {},
    libro: null,
    lista: { id: 'l', nombre: 'Súper', color: '#E24947', pendientes: [{ id: 'a', titulo: 'Leche' }, { id: 'b', titulo: 'Pan' }], mas: '' },
    textos: { nadaMas: '', abreKavi: '', sinLibro: '', sinLista: '', seguirLeyendo: '', todoElDia: '' },
  };

  it('palomear quita el pendiente al momento', () => {
    expect(sinPendiente(foto, 'a').lista?.pendientes.map((p) => p.id)).toEqual(['b']);
  });

  it('una foto rota o de otra versión se ignora', () => {
    expect(fotoValida(JSON.stringify(foto))).toEqual(foto);
    expect(fotoValida('{rota')).toBeNull();
    expect(fotoValida(JSON.stringify({ ...foto, version: 2 }))).toBeNull();
    expect(fotoValida(null)).toBeNull();
  });
});
