/**
 * Hooks de Fitness Together (spec 14, T416): los entrenos cuentan solos y un "Me moví" se corrige en todos sus retos.
 * Los servicios se simulan; las reglas de la base se prueban en `supabase/tests/together.sql` y en el demo.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { addDays, startOfDay } from 'date-fns';

import { crearWrapper } from '@/hooks/__tests__/query-wrapper';
import {
  useCheckinReactions,
  useMarkNotificationsRead,
  useMoveMutations,
  useNotifications,
  useSetReaction,
  useSyncWorkoutCheckins,
  useUnreadNotificationCount,
} from '@/hooks/use-together';
import { toDayKey } from '@/lib/dates';
import type { ChallengeCheckin, ChallengeWithPeople, Workout } from '@/types/domain';

const mockFns = {
  retos: jest.fn(), checkins: jest.fn(), guardar: jest.fn(), borrar: jest.fn(), entrenos: jest.fn(), entreno: jest.fn(),
  avisos: jest.fn(), leidos: jest.fn(), reacciones: jest.fn(), reaccionar: jest.fn(),
  saludDisponible: jest.fn(), saludPermisos: jest.fn(), saludSesiones: jest.fn(),
};

jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }) }));
jest.mock('@/hooks/use-connections', () => ({ useContacts: () => ({ data: [] }) }));
jest.mock('@/hooks/use-profile', () => ({ useMyProfile: () => ({ data: null }) }));
jest.mock('@/services/together', () => ({
  listChallenges: (...a: unknown[]) => mockFns.retos(...a),
  listCheckins: (...a: unknown[]) => mockFns.checkins(...a),
  saveCheckins: (...a: unknown[]) => mockFns.guardar(...a),
  deleteCheckin: (...a: unknown[]) => mockFns.borrar(...a),
  listNotifications: (...a: unknown[]) => mockFns.avisos(...a),
  markNotificationsRead: (...a: unknown[]) => mockFns.leidos(...a),
  listCheckinReactions: (...a: unknown[]) => mockFns.reacciones(...a),
  setCheckinReaction: (...a: unknown[]) => mockFns.reaccionar(...a),
}));
jest.mock('@/services/health', () => ({
  healthApi: {
    availability: () => mockFns.saludDisponible(),
    permissions: () => mockFns.saludPermisos(),
    exerciseSessions: (...a: unknown[]) => mockFns.saludSesiones(...a),
  },
}));
jest.mock('@/services/workouts', () => ({
  listWorkouts: (...a: unknown[]) => mockFns.entrenos(...a),
  getWorkout: (...a: unknown[]) => mockFns.entreno(...a),
}));

const T = '2026-12-01T12:00:00.000Z';
const HOY = toDayKey(new Date());

function reto(id: string, extra: Partial<ChallengeWithPeople> = {}): ChallengeWithPeople {
  return {
    id, created_by: 'yo', name: id, description: null, kind: 'workouts', unit: 'workouts', cadence: 'week', mode: 'personal', vs: false,
    game: 'none', shared_target: null, exercise_ids: [], starts_on: '2026-01-01', ends_on: null, bingo_size: null, bingo_win: null, bingo_shared: null, status: 'active', ended_at: null, created_at: T,
    participants: [{ challenge_id: id, user_id: 'yo', role: 'owner', status: 'active', target: 3, joined_at: T, created_at: T }],
    pauses: [],
    ...extra,
  };
}

function sesion(id: string, cuando: Date, extra: Partial<Workout> = {}): Workout {
  return {
    id, activity_id: null, owner_id: 'yo', title: null, performed_at: cuando.toISOString(), duration_minutes: 40, notes: null, created_at: T,
    status: 'completed', ended_at: null, bodyweight_kg: null, energy: null, pump: null, tags: [], updated_at: T, edited_at: null, ...extra,
  };
}

const chk = (extra: Partial<ChallengeCheckin>): ChallengeCheckin => ({
  id: 'k', challenge_id: 'r1', user_id: 'yo', day: HOY, activity_type: 'walk', minutes: 30, reps: null, note: null, source: 'manual', source_id: 'm1',
  created_at: T, updated_at: T, ...extra,
});

beforeEach(() => {
  for (const fn of Object.values(mockFns)) fn.mockReset();
  mockFns.guardar.mockResolvedValue([]);
  mockFns.borrar.mockResolvedValue(undefined);
  // Sin Health Connect, salvo en las pruebas que lo conectan.
  mockFns.saludDisponible.mockResolvedValue({ status: 'unsupported', source: null, reason: 'no_health_connect' });
});

/** Health Connect conectado con permiso de entrenamientos y estas sesiones de otras apps. */
function conHealthConnect(sesiones: unknown[], entrenamientos = true) {
  mockFns.saludDisponible.mockResolvedValue({ status: 'available', source: 'health_connect' });
  mockFns.saludPermisos.mockResolvedValue({ steps: true, distance: true, active_calories: true, exercise_sessions: entrenamientos });
  mockFns.saludSesiones.mockResolvedValue(sesiones);
}

const deOtraApp = (id: string, inicio: Date, minutos: number, kind = 'walking') => ({
  id, title: 'Caminata', kind, startAt: inicio.toISOString(), endAt: new Date(inicio.getTime() + minutos * 60_000).toISOString(),
  activeKcal: 120, app: 'Samsung Health', source: 'health_connect',
});

describe('useSyncWorkoutCheckins (RF-TG9)', () => {
  it('registra los entrenos terminados de hoy y ayer, una vez por reto', async () => {
    mockFns.retos.mockResolvedValue([reto('r1'), reto('r2', { unit: 'minutes', kind: 'minutes' })]);
    mockFns.checkins.mockResolvedValue([]);
    mockFns.entrenos.mockResolvedValue([
      sesion('w1', new Date()),
      sesion('w2', addDays(new Date(), -5)),
      sesion('w3', new Date(), { status: 'active' }),
    ]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.guardar).toHaveBeenCalledWith('yo', [
      expect.objectContaining({ challenge_id: 'r1', source: 'kavi', source_id: 'w1', minutes: 40 }),
      expect.objectContaining({ challenge_id: 'r2', source: 'kavi', source_id: 'w1', minutes: 40 }),
    ]);
    // Sin retos de repeticiones no hace falta pedir las series.
    expect(mockFns.entreno).not.toHaveBeenCalled();
  });

  it('pide las series solo si un reto suma repeticiones', async () => {
    mockFns.retos.mockResolvedValue([reto('r1', { unit: 'reps', kind: 'reps' })]);
    mockFns.checkins.mockResolvedValue([]);
    mockFns.entrenos.mockResolvedValue([sesion('w1', new Date())]);
    mockFns.entreno.mockResolvedValue({ ...sesion('w1', new Date()), exercises: [], groups: [] });
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.entreno).toHaveBeenCalledWith('w1');
    expect(mockFns.guardar).toHaveBeenCalledWith('yo', [expect.objectContaining({ reps: 0 })]);
  });

  it('sin retos abiertos no consulta nada más', async () => {
    mockFns.retos.mockResolvedValue([reto('r1', { status: 'ended' })]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.entrenos).not.toHaveBeenCalled();
    expect(mockFns.guardar).not.toHaveBeenCalled();
  });
});

describe('useSyncWorkoutCheckins con Health Connect (RF-TG9a, P-3)', () => {
  /** Hoy a una hora fija, sin pasar de ahora para que siempre sea "hoy". */
  const hoyA = (h: number) => {
    const d = new Date();
    d.setHours(Math.min(h, d.getHours()), 0, 0, 0);
    return d;
  };

  it('los entrenos de otras apps cuentan solos, sin título ni calorías', async () => {
    mockFns.retos.mockResolvedValue([reto('r1')]);
    mockFns.checkins.mockResolvedValue([]);
    mockFns.entrenos.mockResolvedValue([]);
    conHealthConnect([deOtraApp('hc1', hoyA(0), 35, 'yoga')]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.guardar).toHaveBeenCalledWith('yo', [
      { challenge_id: 'r1', day: HOY, activity_type: 'yoga', minutes: 35, reps: null, note: null, source: 'health', source_id: expect.any(String) },
    ]);
    // Lee de ayer a hoy.
    const [desde, hasta] = mockFns.saludSesiones.mock.calls[0] as [string, string];
    expect(desde).toBe(startOfDay(addDays(new Date(), -1)).toISOString());
    expect(hasta).toBe(startOfDay(addDays(new Date(), 1)).toISOString());
  });

  it('la que es el mismo entreno de KAVI cuenta una sola vez, como de KAVI', async () => {
    const inicio = hoyA(0);
    mockFns.retos.mockResolvedValue([reto('r1')]);
    mockFns.checkins.mockResolvedValue([]);
    mockFns.entrenos.mockResolvedValue([sesion('w1', inicio, { ended_at: new Date(inicio.getTime() + 40 * 60_000).toISOString() })]);
    conHealthConnect([deOtraApp('hc1', inicio, 45, 'strength')]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.guardar).toHaveBeenCalledWith('yo', [expect.objectContaining({ source: 'kavi', source_id: 'w1' })]);
  });

  it('sin permiso de entrenamientos, o si no se pudo leer, no toca lo que ya contó', async () => {
    mockFns.retos.mockResolvedValue([reto('r1')]);
    mockFns.checkins.mockResolvedValue([chk({ id: 'hc', source: 'health', source_id: '00000000-0000-4000-8000-000000000001' })]);
    mockFns.entrenos.mockResolvedValue([]);
    conHealthConnect([], false);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.saludSesiones).not.toHaveBeenCalled();
    expect(mockFns.borrar).not.toHaveBeenCalled();

    conHealthConnect([]);
    mockFns.saludSesiones.mockRejectedValue(new Error('Health Connect no respondió'));
    const otro = crearWrapper();
    const segundo = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: otro.Wrapper });
    await act(() => segundo.result.current());
    expect(mockFns.borrar).not.toHaveBeenCalled();
  });

  it('si la sesión desaparece de Health Connect, su check-in se quita', async () => {
    mockFns.retos.mockResolvedValue([reto('r1')]);
    mockFns.checkins.mockResolvedValue([chk({ id: 'hc', source: 'health', source_id: '00000000-0000-4000-8000-000000000001' })]);
    mockFns.entrenos.mockResolvedValue([]);
    conHealthConnect([]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useSyncWorkoutCheckins(), { wrapper: Wrapper });
    await act(() => result.current());
    expect(mockFns.borrar).toHaveBeenCalledWith('yo', 'hc');
  });
});

describe('useMoveMutations (RF-TG10, RF-TG13)', () => {
  it('corregir un movimiento lo cambia en todos los retos donde contó', async () => {
    mockFns.retos.mockResolvedValue([reto('r1'), reto('r2', { unit: 'reps', kind: 'reps' })]);
    mockFns.checkins.mockResolvedValue([
      chk({ id: 'a' }),
      chk({ id: 'b', challenge_id: 'r2', reps: 20 }),
      chk({ id: 'otro', source_id: 'm2' }),
      chk({ id: 'pal', user_id: 'ana' }),
    ]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useMoveMutations(), { wrapper: Wrapper });
    await act(() => result.current.update.mutateAsync({ sourceId: 'm1', cambios: { tipo: 'run', minutos: 45, reps: 30, nota: ' ok ' } }));
    expect(mockFns.guardar).toHaveBeenCalledWith('yo', [
      expect.objectContaining({ challenge_id: 'r1', activity_type: 'run', minutes: 45, reps: null, note: 'ok', source_id: 'm1' }),
      expect.objectContaining({ challenge_id: 'r2', activity_type: 'run', minutes: 45, reps: 30, note: 'ok', source_id: 'm1' }),
    ]);
  });

  it('borrar quita el movimiento de todos sus retos', async () => {
    mockFns.retos.mockResolvedValue([reto('r1'), reto('r2')]);
    mockFns.checkins.mockResolvedValue([chk({ id: 'a' }), chk({ id: 'b', challenge_id: 'r2' }), chk({ id: 'viejo', day: '2026-01-02' })]);
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => useMoveMutations(), { wrapper: Wrapper });
    await act(() => result.current.remove.mutateAsync('m1'));
    expect(mockFns.borrar.mock.calls.map((c) => c[1])).toEqual(['a', 'b']);
  });
});

describe('avisos (T420)', () => {
  it('el número cuenta los sin leer y marcar leídos lo baja sin esperar a la red', async () => {
    mockFns.avisos.mockResolvedValue([
      { id: 'n1', read_at: null },
      { id: 'n2', read_at: null },
      { id: 'n3', read_at: T },
    ]);
    let soltar: () => void = () => undefined;
    mockFns.leidos.mockReturnValue(new Promise<void>((r) => (soltar = r)));
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(
      () => ({ lista: useNotifications(), sinLeer: useUnreadNotificationCount(), marcar: useMarkNotificationsRead() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.sinLeer).toBe(2));
    await act(async () => {
      result.current.marcar.mutate(['n1']);
    });
    await waitFor(() => expect(result.current.sinLeer).toBe(1));
    expect(mockFns.leidos).toHaveBeenCalledWith('yo', ['n1']);
    soltar();
  });
});

describe('reacciones (T421)', () => {
  it('mi reacción se ve al instante, reemplaza la anterior y quitarla la borra', async () => {
    mockFns.reacciones.mockResolvedValue([
      { checkin_id: 'k1', user_id: 'yo', reaction: 'bien', created_at: T },
      { checkin_id: 'k1', user_id: 'ana', reaction: 'vamos', created_at: T },
    ]);
    let soltar: () => void = () => undefined;
    mockFns.reaccionar.mockReturnValue(new Promise<void>((r) => (soltar = r)));
    const { Wrapper } = crearWrapper();
    const { result } = await renderHook(() => ({ lista: useCheckinReactions(['k1']), poner: useSetReaction() }), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.lista.data).toHaveLength(2));
    await act(async () => {
      result.current.poner.mutate({ checkinId: 'k1', reaction: 'choca' });
    });
    await waitFor(() =>
      expect(result.current.lista.data?.find((r) => r.user_id === 'yo')?.reaction).toBe('choca'),
    );
    expect(result.current.lista.data).toHaveLength(2);
    await act(async () => {
      result.current.poner.mutate({ checkinId: 'k1', reaction: null });
    });
    await waitFor(() => expect(result.current.lista.data?.map((r) => r.user_id)).toEqual(['ana']));
    expect(mockFns.reaccionar).toHaveBeenLastCalledWith('yo', 'k1', null);
    soltar();
  });
});

