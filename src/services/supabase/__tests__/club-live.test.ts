/**
 * Sesión en vivo del club con Supabase Realtime (13f, T309). Fija dos tropiezos de `supabase.channel(tema)`, que
 * devuelve el canal que ya exista con ese tema:
 * - volver a entrar mientras el anterior se cierra dejaba un canal muerto: ahora espera a que se cierre;
 * - avisar "está leyendo en vivo" pedía el canal de avisos que la misma persona ya escucha, y no salía.
 */
import { supabaseClubLive } from '@/services/supabase/club-live';

type Canal = {
  topic: string;
  state: string;
  on: jest.Mock;
  subscribe: jest.Mock;
  track: jest.Mock;
  untrack: jest.Mock;
  send: jest.Mock;
  presenceState: jest.Mock;
};
let mockCanales: Canal[] = [];
let cerrar: (() => void) | null = null;

const nuevo = (tema: string): Canal => ({
  topic: `realtime:${tema}`,
  state: 'closed',
  on: jest.fn().mockReturnThis(),
  subscribe: jest.fn(function (this: Canal, cb?: (s: string) => void) {
    this.state = 'joined';
    cb?.('SUBSCRIBED');
    return this;
  }),
  track: jest.fn().mockResolvedValue('ok'),
  untrack: jest.fn().mockResolvedValue('ok'),
  send: jest.fn().mockResolvedValue('ok'),
  presenceState: jest.fn(() => ({})),
});

jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    realtime: { setAuth: () => Promise.resolve() },
    getChannels: () => mockCanales,
    channel: (tema: string) => {
      const existe = mockCanales.find((c) => c.topic === `realtime:${tema}`);
      if (existe) return existe;
      const c = nuevo(tema);
      mockCanales.push(c);
      return c;
    },
    removeChannel: (c: Canal) =>
      new Promise((listo) => {
        cerrar = () => {
          mockCanales = mockCanales.filter((x) => x !== c);
          c.state = 'closed';
          listo('ok');
        };
      }),
  }),
}));

const eventos = () => ({ onPresentes: jest.fn(), onMover: jest.fn(), onSenalar: jest.fn(), onMando: jest.fn() });
const esperar = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  mockCanales = [];
  cerrar = null;
});

it('volver a entrar espera a que se cierre el canal anterior y abre uno nuevo, que sí dice quién soy', async () => {
  const primera = supabaseClubLive.entrar('c1', { id: 'yo', nombre: '' }, eventos());
  await esperar();
  const viejo = mockCanales[0];
  primera.salir();
  const segunda = supabaseClubLive.entrar('c1', { id: 'yo', nombre: 'Areli' }, eventos());
  await esperar();
  // Mientras el viejo se cierra, la segunda no lo toma.
  expect(viejo.subscribe).toHaveBeenCalledTimes(1);
  cerrar?.();
  await esperar();
  expect(mockCanales).toHaveLength(1);
  const actual = mockCanales[0];
  expect(actual).not.toBe(viejo);
  segunda.estado({ nombre: 'Areli', enSesion: true, dirige: true, desde: 1, turno: 1 });
  expect(actual.track).toHaveBeenLastCalledWith(expect.objectContaining({ enSesion: true, dirige: true, turno: 1 }));
});

it('pasar el mando manda a quién y con qué turno', async () => {
  const s = supabaseClubLive.entrar('c1', { id: 'yo', nombre: 'Areli' }, eventos());
  await esperar();
  s.pasarMando('ana', 3);
  expect(mockCanales[0].send).toHaveBeenCalledWith({ type: 'broadcast', event: 'mando', payload: { para: 'ana', turno: 3, por: 'yo' } });
});

it('avisar usa el canal de avisos que ya escucho, sin pedir otro ni cerrarlo', async () => {
  const dejar = supabaseClubLive.escucharAvisos(['c1'], jest.fn());
  await esperar();
  const avisos = mockCanales[0];
  supabaseClubLive.avisar('c1', { quien: 'Areli', libro: 'Rayuela' });
  expect(avisos.send).toHaveBeenCalledWith({ type: 'broadcast', event: 'empieza', payload: { quien: 'Areli', libro: 'Rayuela' } });
  expect(avisos.subscribe).toHaveBeenCalledTimes(1);
  expect(mockCanales).toEqual([avisos]);
  dejar();
});
