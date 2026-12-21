/**
 * Pantalla de recuperacion de contrasena (RF-A7): correo → codigo de 6 digitos → contrasena nueva.
 *
 * El mensaje de exito es deliberadamente ambiguo ("si el correo tiene cuenta"): decir
 * si una direccion esta registrada convertiria esta pantalla en una forma de
 * comprobar quien tiene cuenta.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Pantalla from '@/app/(auth)/forgot-password';

type Opciones = { onSuccess?: () => void; onError?: () => void };
type Estado = { error: Error | null; isPending: boolean; isSuccess?: boolean };
const mockEnviar = jest.fn();
const mockVerificar = jest.fn();
const mockFijar = jest.fn();
const mockCerrarSesion = jest.fn();
const mockPendiente = jest.fn();
let mockEstado: Record<'send' | 'verify' | 'finish', Estado>;
let mockFalla: Partial<Record<'send' | 'verify' | 'finish', boolean>> = {};

const mutacion = (nombre: 'send' | 'verify' | 'finish', fn: jest.Mock) => ({
  mutate: (valor: unknown, opciones?: Opciones) => {
    fn(valor);
    if (mockFalla[nombre]) opciones?.onError?.();
    else opciones?.onSuccess?.();
  },
  reset: jest.fn(),
  ...mockEstado[nombre],
});

jest.mock('@/hooks/use-auth-actions', () => ({
  useResetPassword: () => ({ send: mutacion('send', mockEnviar), verify: mutacion('verify', mockVerificar), finish: mutacion('finish', mockFijar) }),
  useSignOut: () => ({ mutate: mockCerrarSesion }),
}));

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: unknown }) => children,
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/providers', () => ({
  useAuth: () => ({ setSignUpPending: mockPendiente }),
}));

const libre = (): Estado => ({ error: null, isPending: false });

beforeEach(() => {
  for (const f of [mockEnviar, mockVerificar, mockFijar, mockCerrarSesion, mockPendiente]) f.mockReset();
  mockEstado = { send: libre(), verify: libre(), finish: libre() };
  mockFalla = {};
  mockParams = {};
});

async function pedirCodigo(correo = 'areli@kavi.app') {
  await fireEvent.changeText(screen.getByLabelText('Correo'), correo);
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
  await screen.findByText('Elige tu contraseña nueva');
}

describe('ForgotPasswordScreen', () => {
  it('muestra el titulo y el campo de correo', async () => {
    await render(<Pantalla />);
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
    expect(screen.getByLabelText('Correo')).toBeTruthy();
  });

  it('ofrece volver a iniciar sesion', async () => {
    await render(<Pantalla />);
    expect(screen.getByRole('button', { name: 'Volver a iniciar sesión' })).toBeTruthy();
  });

  it('envia el correo escrito y pasa a pedir el codigo', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    expect(mockEnviar).toHaveBeenCalledWith('areli@kavi.app');
    expect(screen.getByText('Escribe el código de 6 dígitos que enviamos a areli@kavi.app.')).toBeTruthy();
  });

  it('no envia si el correo no es valido', async () => {
    await render(<Pantalla />);

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'no-es-un-correo');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));

    await waitFor(() => expect(screen.queryByText('Enviar código')).toBeTruthy());
    expect(mockEnviar).not.toHaveBeenCalled();
  });

  it('no envia con el campo vacio', async () => {
    await render(<Pantalla />);
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await waitFor(() => expect(mockEnviar).not.toHaveBeenCalled());
  });

  it('muestra el error del backend', async () => {
    mockEstado.send = { error: new Error('Demasiados intentos. Espera un momento.'), isPending: false };
    await render(<Pantalla />);
    expect(screen.getByText('Demasiados intentos. Espera un momento.')).toBeTruthy();
  });

  it('el mensaje de exito no revela si el correo existe', async () => {
    mockEstado.send = { error: null, isPending: false, isSuccess: true };
    await render(<Pantalla />);
    await pedirCodigo();
    expect(screen.getByText(/si el correo tiene cuenta/i)).toBeTruthy();
  });

  it('durante el envio el boton queda ocupado', async () => {
    mockEstado.send = { error: null, isPending: true };
    await render(<Pantalla />);
    const botones = screen.getAllByRole('button');
    expect(botones.some((b) => b.props.accessibilityState?.busy)).toBe(true);
  });

  it('con el codigo y la contrasena nueva verifica, la fija y deja entrar', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código'), '123456');
    await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'otraClave99');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otraClave99');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));

    await waitFor(() => expect(mockFijar).toHaveBeenCalledWith('otraClave99'));
    expect(mockVerificar).toHaveBeenCalledWith({ email: 'areli@kavi.app', code: '123456' });
    // Mientras verifica, el guard no entra a la app; con la contraseña ya fijada, sí.
    expect(mockPendiente.mock.calls.map(([v]) => v)).toEqual([true, false]);
  });

  it('un codigo incompleto o contrasenas distintas no se mandan', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código'), '123');
    await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'otraClave99');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otraClave98');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));

    await screen.findByText('Las contraseñas no coinciden.');
    expect(mockVerificar).not.toHaveBeenCalled();
  });

  it('un codigo equivocado no deja la sesion marcada como pendiente', async () => {
    mockFalla = { verify: true };
    await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código'), '000000');
    await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'otraClave99');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otraClave99');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));

    await waitFor(() => expect(mockPendiente).toHaveBeenLastCalledWith(false));
    expect(mockFijar).not.toHaveBeenCalled();
  });

  it('si sale con el codigo usado pero sin contrasena nueva, cierra la sesion', async () => {
    mockFalla = { finish: true };
    const { unmount } = await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código'), '123456');
    await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'otraClave99');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otraClave99');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(mockFijar).toHaveBeenCalled());

    // Reintentar no vuelve a usar el código (ya se gastó): solo fija la contraseña.
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(mockFijar).toHaveBeenCalledTimes(2));
    expect(mockVerificar).toHaveBeenCalledTimes(1);

    await unmount();
    expect(mockCerrarSesion).toHaveBeenCalled();
  });

  it('usar otro correo vuelve al primer paso', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.press(screen.getByRole('button', { name: 'Usar otro correo' }));
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
  });

  it('el boton del correo abre el segundo paso con el correo y el codigo puestos', async () => {
    mockParams = { email: 'Areli@kavi.app', code: '654321' };
    await render(<Pantalla />);
    expect(screen.getByText('Elige tu contraseña nueva')).toBeTruthy();
    expect(screen.getByText('Escribe el código de 6 dígitos que enviamos a areli@kavi.app.')).toBeTruthy();
    expect(screen.getByLabelText('Código').props.value).toBe('654321');
    // No dice "el código llega en unos minutos": ya llegó.
    expect(screen.queryByText(/si el correo tiene cuenta/i)).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'otraClave99');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otraClave99');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(mockVerificar).toHaveBeenCalledWith({ email: 'areli@kavi.app', code: '654321' }));
  });

  it('con un correo que no es correo en la direccion, empieza desde el principio', async () => {
    mockParams = { email: 'no-es-correo', code: '654321' };
    await render(<Pantalla />);
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
  });
});
