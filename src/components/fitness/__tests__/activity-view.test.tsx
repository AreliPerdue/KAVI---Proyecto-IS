/**
 * Actividad sin Health Connect en el dispositivo (spec 11, RF-H10; T430a): en la web se ven los totales que guardó
 * el teléfono en la cuenta; si nunca se guardó nada, queda el porqué.
 */
import { render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import { toDayKey } from '@/lib/dates';
import type { SavedDailyTotals } from '@/services/contracts';

let mockGuardados: { data?: SavedDailyTotals[]; isPending: boolean };
jest.mock('@/hooks/use-health', () => ({
  anyPermission: () => false,
  useHealthAvailability: () => ({ data: { status: 'web', source: null, reason: 'web' }, isPending: false }),
  useHealthPermissions: () => ({ data: undefined, isPending: false }),
  useHealthConnection: () => ({ connect: { mutate: jest.fn(), isPending: false, error: null } }),
  useSavedDailyTotals: () => mockGuardados,
  useDailyTotals: () => ({ data: [], isPending: false }),
  useExternalSessions: () => ({ data: [] }),
}));
jest.mock('@/hooks/use-workouts', () => ({ useWorkouts: () => ({ data: [] }) }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const { ActivityView } = require('@/components/fitness/activity-view') as typeof import('@/components/fitness/activity-view');
const a = es.fitness.activity;

it('en la web muestra los totales que guardó el teléfono', async () => {
  mockGuardados = {
    isPending: false,
    data: [{ date: toDayKey(new Date()), steps: 8200, distanceM: 6100, activeKcal: 310, source: 'health_connect', updatedAt: new Date().toISOString() }],
  };
  await render(<ActivityView />);
  expect(screen.getByText(a.today)).toBeTruthy();
  // En la cifra de hoy y en su barra de la semana.
  expect(screen.getAllByText(/8,200|8 200/)).toHaveLength(2);
  expect(screen.getByText('6.1 km')).toBeTruthy();
  expect(screen.getByText(/^Desde tu teléfono · actualizado/)).toBeTruthy();
  expect(screen.getByText(a.savedHint)).toBeTruthy();
  expect(screen.getByText(a.stepsLastDays(7))).toBeTruthy();
  expect(screen.queryByText(a.webTitle)).toBeNull();
});

it('sin nada guardado, explica que la actividad vive en el teléfono', async () => {
  mockGuardados = { isPending: false, data: [] };
  await render(<ActivityView />);
  expect(screen.getByText(a.webTitle)).toBeTruthy();
  expect(screen.getByText(a.kaviStillComplete)).toBeTruthy();
});
