/** Pantalla completa del navegador desde el lector (spec 13b, RF-BR7d; T405). */
import { act, renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { usePantallaCompletaDelNavegador } from '@/hooks/use-browser-fullscreen';

type Escucha = () => void;

function documentoFalso({ permitido }: { permitido: boolean }) {
  const escuchas = new Set<Escucha>();
  const doc = {
    fullscreenEnabled: permitido,
    fullscreenElement: null as object | null,
    documentElement: {
      requestFullscreen: jest.fn(async () => {
        doc.fullscreenElement = doc.documentElement;
        escuchas.forEach((f) => f());
      }),
    },
    exitFullscreen: jest.fn(async () => {
      doc.fullscreenElement = null;
      escuchas.forEach((f) => f());
    }),
    addEventListener: (_: string, f: Escucha) => escuchas.add(f),
    removeEventListener: (_: string, f: Escucha) => escuchas.delete(f),
  };
  return doc;
}

const original = Object.getOwnPropertyDescriptor(globalThis, 'document');

afterEach(() => {
  jest.restoreAllMocks();
  if (original) Object.defineProperty(globalThis, 'document', original);
  else delete (globalThis as { document?: unknown }).document;
});

function enLaWeb(doc: ReturnType<typeof documentoFalso>) {
  jest.replaceProperty(Platform, 'OS', 'web');
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true, writable: true });
}

it('en la web donde se puede, un toque entra y otro sale', async () => {
  const doc = documentoFalso({ permitido: true });
  enLaWeb(doc);
  const { result } = await renderHook(() => usePantallaCompletaDelNavegador());
  expect(result.current.disponible).toBe(true);
  expect(result.current.activa).toBe(false);

  await act(async () => result.current.alternar());
  expect(doc.documentElement.requestFullscreen).toHaveBeenCalled();
  expect(result.current.activa).toBe(true);

  await act(async () => result.current.alternar());
  expect(doc.exitFullscreen).toHaveBeenCalled();
  expect(result.current.activa).toBe(false);
});

it('donde el navegador no lo deja (el iPhone), no está disponible y no pide nada', async () => {
  const doc = documentoFalso({ permitido: false });
  enLaWeb(doc);
  const { result } = await renderHook(() => usePantallaCompletaDelNavegador());
  expect(result.current.disponible).toBe(false);
  await act(async () => result.current.alternar());
  expect(doc.documentElement.requestFullscreen).not.toHaveBeenCalled();
});

it('en la app nativa no aplica', async () => {
  const { result } = await renderHook(() => usePantallaCompletaDelNavegador());
  expect(result.current.disponible).toBe(false);
});
