/**
 * Hoja de eliminar cuenta (RF-A12): el botón destructivo solo se activa con la contraseña
 * escrita **y** el interruptor "Entiendo…" prendido; al terminar cierra y avisa.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DeleteAccountSheet } from '@/components/account/delete-account-sheet';
import { es } from '@/i18n/es';

const d = es.account.deletion;
const mockMutate = jest.fn();
const mockSnackbar = jest.fn();
let mockError: Error | null = null;
let mockTieneContrasena: boolean | undefined = true;
const mockEnviarCodigo = { mutate: jest.fn(), isPending: false, isSuccess: false, error: null as Error | null };
const mockConCodigo = { mutate: jest.fn(), isPending: false, error: null as Error | null };

jest.mock('@/hooks/use-auth-actions', () => ({
  useDeleteAccount: () => ({ mutate: mockMutate, isPending: false, error: mockError }),
  useHasPassword: () => mockTieneContrasena,
  useDeleteAccountWithCode: () => ({ send: mockEnviarCodigo, remove: mockConCodigo }),
}));
jest.mock('@/providers', () => ({ useSnackbar: () => mockSnackbar }));

beforeEach(() => {
  mockMutate.mockReset();
  mockSnackbar.mockReset();
  mockError = null;
  mockTieneContrasena = true;
  mockEnviarCodigo.mutate.mockReset();
  mockEnviarCodigo.isSuccess = false;
  mockConCodigo.mutate.mockReset();
});

const boton = () => screen.getByRole('button', { name: d.deleteForever });
const deshabilitado = () => boton().props.accessibilityState?.disabled === true;

it('el botón solo se activa con contraseña y "Entiendo…"', async () => {
  await render(<DeleteAccountSheet visible email="a@b.c" onClose={jest.fn()} />);
  expect(deshabilitado()).toBe(true);

  await fireEvent.press(screen.getByRole('switch', { name: d.iUnderstand }));
  expect(deshabilitado()).toBe(true); // falta la contraseña

  await fireEvent.changeText(screen.getByLabelText(d.yourPassword), 'secreta');
  expect(deshabilitado()).toBe(false);

  await fireEvent.press(screen.getByRole('switch', { name: d.iUnderstand }));
  expect(deshabilitado()).toBe(true); // apagar el interruptor la vuelve a bloquear
  await fireEvent.press(boton());
  expect(mockMutate).not.toHaveBeenCalled();
});

it('al confirmar manda correo y contraseña; si sale bien cierra y avisa', async () => {
  const onClose = jest.fn();
  mockMutate.mockImplementation((_v, opts: { onSuccess: () => void }) => opts.onSuccess());
  await render(<DeleteAccountSheet visible email="a@b.c" onClose={onClose} />);
  await fireEvent.changeText(screen.getByLabelText(d.yourPassword), 'secreta');
  await fireEvent.press(screen.getByRole('switch', { name: d.iUnderstand }));
  await fireEvent.press(boton());
  expect(mockMutate).toHaveBeenCalledWith({ email: 'a@b.c', password: 'secreta' }, expect.anything());
  expect(onClose).toHaveBeenCalled();
  expect(mockSnackbar).toHaveBeenCalledWith({ message: d.deleted });
});

it('muestra el error del servidor', async () => {
  mockError = new Error('Credenciales incorrectas');
  await render(<DeleteAccountSheet visible email="a@b.c" onClose={jest.fn()} />);
  expect(screen.getByText('Credenciales incorrectas')).toBeTruthy();
});

describe('sin contraseña: con un código al correo (RF-A14)', () => {
  it('quien solo entra con Google confirma con el código, y el botón se activa con los 6 dígitos y "Entiendo…"', async () => {
    mockTieneContrasena = false;
    const { rerender } = await render(<DeleteAccountSheet visible email="a@gmail.com" onClose={jest.fn()} />);
    expect(screen.queryByLabelText(d.yourPassword)).toBeNull();
    expect(screen.getByText(d.codeHint('a@gmail.com'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: d.sendCode }));
    expect(mockEnviarCodigo.mutate).toHaveBeenCalledWith('a@gmail.com');

    mockEnviarCodigo.isSuccess = true;
    await rerender(<DeleteAccountSheet visible email="a@gmail.com" onClose={jest.fn()} />);
    await fireEvent.press(screen.getByRole('switch', { name: d.iUnderstand }));
    await fireEvent.changeText(screen.getByLabelText(es.auth.code), '123');
    expect(deshabilitado()).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(es.auth.code), '123456');
    expect(deshabilitado()).toBe(false);
    await fireEvent.press(boton());
    expect(mockConCodigo.mutate).toHaveBeenCalledWith({ email: 'a@gmail.com', code: '123456' }, expect.anything());
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('con contraseña también se puede cambiar al código, y volver', async () => {
    await render(<DeleteAccountSheet visible email="a@b.c" onClose={jest.fn()} />);
    expect(screen.getByLabelText(d.yourPassword)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: d.useCodeInstead }));
    expect(screen.queryByLabelText(d.yourPassword)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: d.usePasswordInstead }));
    expect(screen.getByLabelText(d.yourPassword)).toBeTruthy();
  });
});
