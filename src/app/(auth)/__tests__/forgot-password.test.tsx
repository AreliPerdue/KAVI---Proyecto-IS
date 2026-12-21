/**
 * Pantalla de recuperacion de contrasena (RF-A7): correo → codigo (cuadritos, reenviar al minuto) → contrasena nueva.
 *
 * El mensaje tras pedir el codigo no dice si el correo tiene cuenta: eso convertiria esta pantalla en una forma de
 * comprobar quien esta registrado.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Pantalla from '@/app/(auth)/forgot-password';
import { RESEND_SECONDS } from '@/lib/schemas/auth';

type Opciones = { onSuccess?: () => void; onError?: () => void };
type Estado = { error: Error | null; isPending: boolean };
const mockEnviar = jest.fn();
const mockVerificar = jest.fn();
const mockFijar = jest.fn();
const mockCerrarSesion = jest.fn();
const mockPendiente = jest.fn();
let mockEstado: Record<'send' | 'verify' | 'finish', Estado>;
let mockFalla: Partial<Record<'send' | 'verify' | 'finish', boolean>> = {};
let mockParams: Record<string, string> = {};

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

afterEach(() => {
  jest.useRealTimers();
});

async function pedirCodigo(correo = 'areli@kavi.app') {
  await fireEvent.changeText(screen.getByLabelText('Correo'), correo);
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
  await screen.findByText('Revisa tu correo');
}

async function escribirCodigo(codigo: string) {
  await fireEvent.changeText(screen.getByLabelText('Código'), codigo);
}

async function ponerContrasena(nueva = 'otraClave99', otra = nueva) {
  await fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), nueva);
  await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), otra);
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));
}

describe('paso 1: el correo', () => {
  it('muestra el titulo, el campo y volver a iniciar sesion', async () => {
    await render(<Pantalla />);
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
    expect(screen.getByLabelText('Correo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volver a iniciar sesión' })).toBeTruthy();
  });

  it('envia el correo escrito y pasa a la pantalla del codigo', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    expect(mockEnviar).toHaveBeenCalledWith('areli@kavi.app');
    expect(screen.getByText('Escribe el código de 6 dígitos que enviamos a areli@kavi.app.')).toBeTruthy();
    // Solo el codigo: la contrasena nueva va en su propia pantalla, despues.
    expect(screen.queryByLabelText('Contraseña nueva')).toBeNull();
  });

  it('no envia si el correo no es valido o esta vacio', async () => {
    await render(<Pantalla />);
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await fireEvent.changeText(screen.getByLabelText('Correo'), 'no-es-un-correo');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await waitFor(() => expect(screen.getByText('Recupera tu contraseña')).toBeTruthy());
    expect(mockEnviar).not.toHaveBeenCalled();
  });

  it('muestra el error del backend y el boton ocupado mientras envia', async () => {
    mockEstado.send = { error: new Error('Demasiados intentos. Espera un momento.'), isPending: true };
    await render(<Pantalla />);
    expect(screen.getByText('Demasiados intentos. Espera un momento.')).toBeTruthy();
    expect(screen.getAllByRole('button').some((b) => b.props.accessibilityState?.busy)).toBe(true);
  });
});

describe('paso 2: el codigo', () => {
  it('al completar los 6 digitos se verifica solo y pasa a la contrasena nueva', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await escribirCodigo('123');
    expect(mockVerificar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Verificar código' }).props.accessibilityState.disabled).toBe(true);

    await escribirCodigo('123456');
    expect(mockVerificar).toHaveBeenCalledWith({ email: 'areli@kavi.app', code: '123456' });
    await screen.findByText('Elige tu contraseña nueva');
    // Mientras hay sesion sin contrasena nueva, el guard no entra a la app.
    expect(mockPendiente).toHaveBeenLastCalledWith(true);
  });

  it('solo acepta digitos', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await escribirCodigo('12a4-5');
    expect(screen.getByLabelText('Código').props.value).toBe('1245');
  });

  it('un codigo equivocado se queda en esta pantalla y suelta el guard', async () => {
    mockFalla = { verify: true };
    await render(<Pantalla />);
    await pedirCodigo();
    await escribirCodigo('000000');
    expect(mockPendiente.mock.calls.map(([v]) => v)).toEqual([true, false]);
    expect(screen.getByText('Revisa tu correo')).toBeTruthy();
  });

  it('reenviar se habilita al minuto y vuelve a contar', async () => {
    jest.useFakeTimers();
    await render(<Pantalla />);
    await pedirCodigo();
    const boton = () => screen.getByRole('button', { name: /Reenviar código en|No recibí ningún código/ });
    expect(boton().props.accessibilityLabel).toBe('Reenviar código en 1:00');
    expect(boton().props.accessibilityState.disabled).toBe(true);

    for (let i = 0; i < RESEND_SECONDS; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(boton().props.accessibilityLabel).toBe('No recibí ningún código, reenviar');
    expect(boton().props.accessibilityState.disabled).toBe(false);

    await fireEvent.press(boton());
    expect(mockEnviar).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Te enviamos un código nuevo. El anterior ya no sirve.')).toBeTruthy();
    expect(boton().props.accessibilityLabel).toBe('Reenviar código en 1:00');
  });

  it('usar otro correo vuelve al primer paso', async () => {
    await render(<Pantalla />);
    await pedirCodigo();
    await fireEvent.press(screen.getByRole('button', { name: 'Usar otro correo' }));
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
  });
});

describe('paso 3: la contrasena nueva', () => {
  async function llegar() {
    const vista = await render(<Pantalla />);
    await pedirCodigo();
    await escribirCodigo('123456');
    await screen.findByText('Elige tu contraseña nueva');
    return vista;
  }

  it('la fija y deja entrar', async () => {
    await llegar();
    await ponerContrasena();
    await waitFor(() => expect(mockFijar).toHaveBeenCalledWith('otraClave99'));
    expect(mockPendiente).toHaveBeenLastCalledWith(false);
  });

  it('contrasenas distintas no se mandan', async () => {
    await llegar();
    await ponerContrasena('otraClave99', 'otraClave98');
    await screen.findByText('Las contraseñas no coinciden.');
    expect(mockFijar).not.toHaveBeenCalled();
  });

  it('si falla, se reintenta solo la contrasena (el codigo ya se uso)', async () => {
    mockFalla = { finish: true };
    await llegar();
    await ponerContrasena();
    await waitFor(() => expect(mockFijar).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(mockFijar).toHaveBeenCalledTimes(2));
    expect(mockVerificar).toHaveBeenCalledTimes(1);
  });

  it('cancelar cierra la sesion y vuelve al principio', async () => {
    await llegar();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(mockCerrarSesion).toHaveBeenCalled();
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
  });

  it('salir de la pantalla con el codigo usado y sin contrasena nueva cierra la sesion', async () => {
    const vista = await llegar();
    await vista.unmount();
    expect(mockCerrarSesion).toHaveBeenCalled();
  });
});

describe('desde el boton del correo', () => {
  it('abre con el correo y el codigo y lo verifica sin tocar nada', async () => {
    mockParams = { email: 'Areli@kavi.app', code: '654321' };
    await render(<Pantalla />);
    await waitFor(() => expect(mockVerificar).toHaveBeenCalledWith({ email: 'areli@kavi.app', code: '654321' }));
    await screen.findByText('Elige tu contraseña nueva');
  });

  it('con un codigo vencido se queda en la pantalla del codigo', async () => {
    mockParams = { email: 'areli@kavi.app', code: '654321' };
    mockFalla = { verify: true };
    await render(<Pantalla />);
    await waitFor(() => expect(mockVerificar).toHaveBeenCalled());
    expect(screen.getByText('Revisa tu correo')).toBeTruthy();
  });

  it('con un correo que no es correo, empieza desde el principio', async () => {
    mockParams = { email: 'no-es-correo', code: '654321' };
    await render(<Pantalla />);
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
    expect(mockVerificar).not.toHaveBeenCalled();
  });
});
