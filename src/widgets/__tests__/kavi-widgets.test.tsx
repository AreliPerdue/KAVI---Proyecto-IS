/** Los widgets de Android (spec 04, RF-C21; T355): qué pintan y qué pasa al palomear desde ellos. */
import type { ReactElement, ReactNode } from 'react';

import type { FotoDeWidgets } from '@/lib/widgets/snapshot';

// Los primitivos del widget son nativos: aquí se recorre el árbol que arman, sin pintarlo.
jest.mock('react-native-android-widget', () => ({
  FlexWidget: () => null,
  TextWidget: () => null,
  ImageWidget: () => null,
}));
const mockLeerFoto = jest.fn();
const mockGuardarFoto = jest.fn();
const mockLeerCola = jest.fn();
const mockGuardarCola = jest.fn();
jest.mock('@/lib/widgets/store', () => ({
  leerFoto: () => mockLeerFoto(),
  guardarFoto: (f: unknown) => mockGuardarFoto(f),
  leerPalomeados: () => mockLeerCola(),
  guardarPalomeados: (c: unknown) => mockGuardarCola(c),
}));
const mockPalomear = jest.fn();
jest.mock('@/services/lists', () => ({ toggleListItem: (...a: unknown[]) => mockPalomear(...a) }));

/* eslint-disable @typescript-eslint/no-require-imports -- tras los mocks */
const { WidgetHoy, WidgetLectura, WidgetLista, ACCION_PALOMEAR } = require('@/widgets/kavi-widgets') as typeof import('@/widgets/kavi-widgets');
const { widgetTaskHandler } = require('@/widgets/task-handler') as typeof import('@/widgets/task-handler');
/* eslint-enable @typescript-eslint/no-require-imports */

type Nodo = ReactElement<{ children?: ReactNode; text?: string; clickAction?: string; clickActionData?: Record<string, unknown> }>;

/** Recorre el árbol: los componentes de función (Marco, Aviso) se llaman; de los primitivos se leen sus props. */
function nodos(n: ReactNode): Nodo[] {
  if (Array.isArray(n)) return n.flatMap(nodos);
  if (!n || typeof n !== 'object' || !('type' in n)) return [];
  const el = n as Nodo;
  if (typeof el.type === 'function' && !['FlexWidget', 'TextWidget', 'ImageWidget'].includes((el.type as { name: string }).name)) {
    return nodos((el.type as (p: unknown) => ReactNode)(el.props));
  }
  return [el, ...nodos(el.props.children)];
}
const textos = (n: ReactNode) => nodos(n).map((x) => x.props.text).filter(Boolean);

const base: FotoDeWidgets = {
  version: 1,
  generada: '2026-12-21T08:00:00Z',
  usuario: 'u1',
  dias: {
    '2026-12-21': [
      { id: 'a', titulo: 'Gimnasio', inicio: new Date(2026, 11, 21, 7).toISOString(), fin: new Date(2026, 11, 21, 8).toISOString(), todoElDia: false, hora: '7:00', color: '#4CAF50' },
      { id: 'b', titulo: 'Terapia', inicio: new Date(2026, 11, 21, 18).toISOString(), fin: new Date(2026, 11, 21, 19).toISOString(), todoElDia: false, hora: '18:00', color: '#E91E63' },
    ],
  },
  titulos: { '2026-12-21': 'Hoy · lun 21 dic' },
  libro: { id: 'l1', titulo: 'Rayuela', avance: 'p. 120 de 340', fraccion: 0.35, portada: null, color: '#3A5A8C' },
  lista: { id: 'li', nombre: 'Súper', color: '#E24947', pendientes: [{ id: 'p1', titulo: 'Leche' }], mas: '' },
  textos: { nadaMas: 'Nada más por hoy.', abreKavi: 'Abre KAVI para ver tu día.', sinLibro: 'Sin libro', sinLista: 'Sin lista', seguirLeyendo: 'Seguir leyendo', todoElDia: 'Todo el día' },
};

beforeEach(() => {
  for (const f of [mockLeerFoto, mockGuardarFoto, mockLeerCola, mockGuardarCola, mockPalomear]) f.mockReset();
  mockLeerCola.mockResolvedValue([]);
});

it('Hoy: solo lo que queda del día, con su hora; y tocar una abre la actividad', () => {
  const arbol = WidgetHoy({ foto: base, ahora: new Date(2026, 11, 21, 12), esquema: 'dark' });
  expect(textos(arbol)).toEqual(['Hoy · lun 21 dic', '18:00', 'Terapia']);
  expect(nodos(arbol).some((x) => x.props.clickActionData?.uri === 'kavi://activity/b')).toBe(true);
});

it('Hoy: sin nada más, lo dice; con una foto de otro día, pide abrir KAVI', () => {
  expect(textos(WidgetHoy({ foto: base, ahora: new Date(2026, 11, 21, 20), esquema: 'light' }))).toContain('Nada más por hoy.');
  expect(textos(WidgetHoy({ foto: base, ahora: new Date(2026, 11, 25, 9), esquema: 'light' }))).toContain('Abre KAVI para ver tu día.');
});

it('Seguir leyendo: título y avance, y tocarlo abre el libro', () => {
  const arbol = WidgetLectura({ foto: base, esquema: 'light' });
  expect(textos(arbol)).toEqual(['Seguir leyendo', 'Rayuela', 'p. 120 de 340']);
  expect(nodos(arbol)[0].props.clickActionData?.uri).toBe('kavi://book/l1');
});

it('Una lista: cada pendiente con su círculo para palomear', () => {
  const arbol = WidgetLista({ foto: base, esquema: 'dark' });
  expect(textos(arbol)).toEqual(['Súper', 'Leche']);
  const circulo = nodos(arbol).find((x) => x.props.clickAction === ACCION_PALOMEAR);
  expect(circulo?.props.clickActionData).toEqual({ itemId: 'p1' });
});

describe('palomear desde el widget', () => {
  const tocar = (renderWidget = jest.fn()) =>
    widgetTaskHandler({
      widgetInfo: { widgetName: 'KaviLista', widgetId: 1, width: 200, height: 200, screenInfo: {} as never },
      widgetAction: 'WIDGET_CLICK',
      clickAction: ACCION_PALOMEAR,
      clickActionData: { itemId: 'p1' },
      renderWidget,
    });

  it('se quita al momento, se repinta y se manda al servidor', async () => {
    mockLeerFoto.mockResolvedValue(base);
    mockPalomear.mockResolvedValue({});
    const renderWidget = jest.fn();
    await tocar(renderWidget);
    expect(mockGuardarFoto.mock.calls[0][0].lista.pendientes).toEqual([]);
    expect(renderWidget).toHaveBeenCalledTimes(1);
    expect(mockPalomear).toHaveBeenCalledWith('p1', 'u1', true);
    expect(mockGuardarCola).not.toHaveBeenCalled();
  });

  it('sin red queda en cola para cuando se abra la app', async () => {
    mockLeerFoto.mockResolvedValue(base);
    mockPalomear.mockRejectedValue(new Error('sin red'));
    await tocar();
    expect(mockGuardarCola).toHaveBeenCalledWith([{ itemId: 'p1', userId: 'u1' }]);
  });

  it('pintar sin toque solo lee la foto, en claro y en oscuro', async () => {
    mockLeerFoto.mockResolvedValue(base);
    const renderWidget = jest.fn();
    await widgetTaskHandler({
      widgetInfo: { widgetName: 'KaviHoy', widgetId: 2, width: 300, height: 150, screenInfo: {} as never },
      widgetAction: 'WIDGET_UPDATE',
      renderWidget,
    });
    expect(Object.keys(renderWidget.mock.calls[0][0])).toEqual(['light', 'dark']);
    expect(mockPalomear).not.toHaveBeenCalled();
  });
});
