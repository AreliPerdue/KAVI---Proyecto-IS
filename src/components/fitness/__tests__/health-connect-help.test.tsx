/**
 * Ayuda de Health Connect en Actividad (spec 11, RF-H9): sale sola y abierta cuando no llegan pasos, y si llegan
 * queda como fila que se despliega. El botón abre Health Connect.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { HealthConnectHelp } from '@/components/fitness/health-connect-help';
import { es } from '@/i18n/es';

const mockAbrir = jest.fn();
jest.mock('@/hooks/use-health', () => ({ useOpenHealthSettings: () => mockAbrir }));

const h = es.fitness.activity.help;

beforeEach(() => mockAbrir.mockReset());

it('si no llegan pasos se muestra sola, con lo que falta y el botón', async () => {
  await render(<HealthConnectHelp faltan />);
  expect(screen.getByText(h.missingTitle)).toBeTruthy();
  expect(screen.getByText(h.steps[0])).toBeTruthy();
  expect(screen.getByText(h.steps[2])).toBeTruthy();
  // El permiso de KAVI ya está dado: no se pide de nuevo.
  expect(screen.queryByText(h.steps[1])).toBeNull();
  expect(screen.getByText(h.account)).toBeTruthy();
  await fireEvent.press(screen.getByText(h.open));
  expect(mockAbrir).toHaveBeenCalledTimes(1);
});

it('si llegan, es una fila cerrada que se abre al tocarla', async () => {
  await render(<HealthConnectHelp faltan={false} />);
  expect(screen.queryByText(h.missingTitle)).toBeNull();
  expect(screen.queryByText(h.open)).toBeNull();
  await fireEvent.press(screen.getByText(h.title));
  expect(screen.getByRole('button', { name: h.title, expanded: true })).toBeTruthy();
  for (const paso of h.steps) expect(screen.getByText(paso)).toBeTruthy();
  await fireEvent.press(screen.getByText(h.open));
  expect(mockAbrir).toHaveBeenCalledTimes(1);
});
