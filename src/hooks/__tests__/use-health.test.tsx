/**
 * Desconectar la salud (spec 11, RF-H8): olvida los totales y las sesiones de la caché y vuelve
 * a pedir los permisos, así que la pestaña Actividad regresa a "Conecta tu actividad".
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { crearWrapper } from '@/hooks/__tests__/query-wrapper';
import { RELEER_CADA_MS, anyPermission, healthKeys, useDailyTotals, useHealthAccountSync, useHealthConnection, useHealthPermissions } from '@/hooks/use-health';

const mockApi = { disconnect: jest.fn(), permissions: jest.fn(), requestPermissions: jest.fn(), dailyTotals: jest.fn(), availability: jest.fn() };
const mockCuenta = { save: jest.fn(), clear: jest.fn(), list: jest.fn() };
jest.mock('@/services/health-daily', () => ({
  saveHealthDaily: (u: string, d: unknown) => mockCuenta.save(u, d),
  clearHealthDaily: (u: string) => mockCuenta.clear(u),
  listHealthDaily: (u: string, a: string, b: string) => mockCuenta.list(u, a, b),
}));
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'u1' }) }));
jest.mock('@/services/health', () => ({
  healthApi: {
    disconnect: () => mockApi.disconnect(),
    permissions: () => mockApi.permissions(),
    requestPermissions: (m: unknown) => mockApi.requestPermissions(m),
    dailyTotals: (a: string, b: string) => mockApi.dailyTotals(a, b),
    availability: () => mockApi.availability(),
  },
}));

const CON = { steps: true, activeEnergy: true, exercise: true, heartRate: false };
const SIN = { steps: false, activeEnergy: false, exercise: false, heartRate: false };

it('desconectar borra totales y sesiones y vuelve a pedir los permisos', async () => {
  mockApi.disconnect.mockResolvedValue(undefined);
  mockApi.permissions.mockResolvedValueOnce(CON).mockResolvedValue(SIN);
  const { Wrapper, queryClient } = crearWrapper();
  queryClient.setQueryDefaults(['health'], { gcTime: Infinity });
  queryClient.setQueryData(healthKeys.totals('2026-10-01', '2026-10-07'), [{ day: '2026-10-07', steps: 9000 }]);
  queryClient.setQueryData(healthKeys.sessions('a', 'b'), [{ id: 'x' }]);

  const { result } = await renderHook(() => ({ conexion: useHealthConnection(), permisos: useHealthPermissions() }), { wrapper: Wrapper });
  await waitFor(() => expect(anyPermission(result.current.permisos.data)).toBe(true));

  mockCuenta.clear.mockResolvedValue(undefined);
  await act(async () => { await result.current.conexion.disconnect.mutateAsync(); });
  expect(mockApi.disconnect).toHaveBeenCalled();
  // S8: desconectar también borra los totales guardados en la cuenta.
  expect(mockCuenta.clear).toHaveBeenCalledWith('u1');
  expect(queryClient.getQueryData(healthKeys.totals('2026-10-01', '2026-10-07'))).toBeUndefined();
  expect(queryClient.getQueryData(healthKeys.sessions('a', 'b'))).toBeUndefined();
  await waitFor(() => expect(anyPermission(result.current.permisos.data)).toBe(false));
});

it('conectar guarda los permisos que concedió la plataforma', async () => {
  mockApi.requestPermissions.mockResolvedValue(CON);
  mockApi.permissions.mockResolvedValue(CON);
  const { Wrapper, queryClient } = crearWrapper();
  queryClient.setQueryDefaults(['health'], { gcTime: Infinity });
  const { result } = await renderHook(() => useHealthConnection(), { wrapper: Wrapper });
  await act(async () => { await result.current.connect.mutateAsync(['steps']); });
  expect(mockApi.requestPermissions).toHaveBeenCalledWith(['steps']);
  expect(queryClient.getQueryData(healthKeys.permissions)).toEqual(CON);
});

describe('los pasos se vuelven a leer (Samsung Health escribe por tandas)', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('al volver a la app relee, y si ya cambió el día lee el día nuevo', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 23, 50), advanceTimers: true });
    let alCambiar: ((estado: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, cb) => {
      alCambiar = cb as (estado: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    mockApi.dailyTotals.mockReset().mockResolvedValue([]);
    const { Wrapper } = crearWrapper();
    await renderHook(() => useDailyTotals(7, true), { wrapper: Wrapper });
    await waitFor(() => expect(mockApi.dailyTotals).toHaveBeenCalledWith('2026-12-21', '2026-12-27'));

    // Sale a caminar y regresa el mismo día: vuelve a leer.
    await act(async () => alCambiar?.('background'));
    expect(mockApi.dailyTotals).toHaveBeenCalledTimes(1);
    await act(async () => alCambiar?.('active'));
    await waitFor(() => expect(mockApi.dailyTotals).toHaveBeenCalledTimes(2));

    // Regresa después de la medianoche: hoy ya es el 28.
    jest.setSystemTime(new Date(2026, 11, 28, 0, 15));
    await act(async () => alCambiar?.('active'));
    await waitFor(() => expect(mockApi.dailyTotals).toHaveBeenCalledWith('2026-12-22', '2026-12-28'));
  });

  it('con la pantalla abierta relee cada cinco minutos', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 12, 0), advanceTimers: true });
    mockApi.dailyTotals.mockReset().mockResolvedValue([]);
    const { Wrapper } = crearWrapper();
    await renderHook(() => useDailyTotals(7, true), { wrapper: Wrapper });
    await waitFor(() => expect(mockApi.dailyTotals).toHaveBeenCalledTimes(1));
    expect(RELEER_CADA_MS).toBe(5 * 60_000);
    await act(async () => { jest.advanceTimersByTime(RELEER_CADA_MS + 10); });
    await waitFor(() => expect(mockApi.dailyTotals).toHaveBeenCalledTimes(2));
  });
});

describe('los totales se guardan en la cuenta (RF-H10, S8)', () => {
  const hoy = (steps: number | null, source = 'health_connect') => [{ date: '2026-12-28', steps, distanceM: null, activeKcal: null, source }];

  beforeEach(() => {
    mockCuenta.save.mockReset().mockResolvedValue(undefined);
    mockApi.dailyTotals.mockReset();
    mockApi.availability.mockReset();
    mockApi.permissions.mockReset().mockResolvedValue({ steps: true, distance: false, active_calories: false, exercise_sessions: false });
  });

  it('con Health Connect, lo leído se guarda solo', async () => {
    mockApi.availability.mockResolvedValue({ status: 'available', source: 'health_connect' });
    mockApi.dailyTotals.mockResolvedValue(hoy(8200));
    const { Wrapper } = crearWrapper();
    await renderHook(() => useHealthAccountSync(), { wrapper: Wrapper });
    await waitFor(() =>
      expect(mockCuenta.save).toHaveBeenCalledWith('u1', [{ date: '2026-12-28', steps: 8200, distanceM: null, activeKcal: null, source: 'health_connect' }]),
    );
  });

  it('en la web o con datos de ejemplo no se guarda nada', async () => {
    mockApi.availability.mockResolvedValue({ status: 'web', source: null, reason: 'web' });
    const { Wrapper } = crearWrapper();
    await renderHook(() => useHealthAccountSync(), { wrapper: Wrapper });
    await waitFor(() => expect(mockApi.availability).toHaveBeenCalled());
    expect(mockApi.dailyTotals).not.toHaveBeenCalled();

    mockApi.availability.mockClear().mockResolvedValue({ status: 'available', source: 'demo' });
    const otro = crearWrapper();
    await renderHook(() => useHealthAccountSync(), { wrapper: otro.Wrapper });
    await waitFor(() => expect(mockApi.availability).toHaveBeenCalled());
    expect(mockApi.dailyTotals).not.toHaveBeenCalled();
    expect(mockCuenta.save).not.toHaveBeenCalled();
  });

  it('sin permisos no lee ni sube', async () => {
    mockApi.availability.mockResolvedValue({ status: 'available', source: 'health_connect' });
    mockApi.permissions.mockResolvedValue({ steps: false, distance: false, active_calories: false, exercise_sessions: false });
    const { Wrapper } = crearWrapper();
    await renderHook(() => useHealthAccountSync(), { wrapper: Wrapper });
    await waitFor(() => expect(mockApi.permissions).toHaveBeenCalled());
    expect(mockApi.dailyTotals).not.toHaveBeenCalled();
    expect(mockCuenta.save).not.toHaveBeenCalled();
  });
});
