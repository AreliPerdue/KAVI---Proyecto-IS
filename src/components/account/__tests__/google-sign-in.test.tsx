/** "Continuar con Google" (spec 03, RF-A14; T400): solo si el servidor lo tiene activado, y sin botones que fallen. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { GoogleSignIn } from '@/components/account/google-sign-in';
import { es } from '@/i18n/es';

const mockDisponible = jest.fn();
const mockEntrar = jest.fn();
jest.mock('@/services/auth', () => ({
  googleAvailable: () => mockDisponible(),
  signInWithGoogle: () => mockEntrar(),
}));

beforeEach(() => {
  mockDisponible.mockReset();
  mockEntrar.mockReset();
});

it('con Google apagado en el servidor no se muestra nada', async () => {
  mockDisponible.mockResolvedValue(false);
  await render(<GoogleSignIn />);
  await waitFor(() => expect(mockDisponible).toHaveBeenCalled());
  expect(screen.queryByRole('button', { name: es.auth.continueWithGoogle })).toBeNull();
});

it('con Google activado se muestra y al tocarlo entra', async () => {
  mockDisponible.mockResolvedValue(true);
  mockEntrar.mockResolvedValue({ id: 'u1', email: 'a@gmail.com' });
  await render(<GoogleSignIn />);
  const boton = await screen.findByRole('button', { name: es.auth.continueWithGoogle });
  await fireEvent.press(boton);
  expect(mockEntrar).toHaveBeenCalled();
});

it('si cancela en Google, el botón vuelve a estar libre y no hay error', async () => {
  mockDisponible.mockResolvedValue(true);
  mockEntrar.mockResolvedValue(null);
  await render(<GoogleSignIn />);
  await fireEvent.press(await screen.findByRole('button', { name: es.auth.continueWithGoogle }));
  await waitFor(() => expect(screen.getByRole('button', { name: es.auth.continueWithGoogle }).props.accessibilityState.busy).toBe(false));
  expect(screen.queryByText(es.errors.generic)).toBeNull();
});

it('si falla, dice por qué', async () => {
  mockDisponible.mockResolvedValue(true);
  mockEntrar.mockRejectedValue(new Error(es.errors.generic));
  await render(<GoogleSignIn />);
  await fireEvent.press(await screen.findByRole('button', { name: es.auth.continueWithGoogle }));
  expect(await screen.findByText(es.errors.generic)).toBeTruthy();
});
