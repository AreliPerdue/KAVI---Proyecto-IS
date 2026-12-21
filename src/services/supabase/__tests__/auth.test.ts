/**
 * Autenticacion contra Supabase (spec 03).
 *
 * Lo mas importante que fija este archivo es `changePassword`: `updateUser` de
 * Supabase NO comprueba la contrasena actual, asi que el servicio reautentica
 * primero. Sin ese paso, cualquiera con el telefono desbloqueado podria
 * cambiarla (RF-A9).
 */
import { AUTH_MESSAGES } from '@/lib/auth-errors';

const mockAuth = {
  signUp: jest.fn(),
  signInWithOtp: jest.fn(),
  verifyOtp: jest.fn(),
  updateUser: jest.fn(),
  signInWithPassword: jest.fn(),
  signOut: jest.fn(),
  resetPasswordForEmail: jest.fn(),
  getSession: jest.fn(),
  getUser: jest.fn(),
  setSession: jest.fn(),
  signInWithOAuth: jest.fn(),
  onAuthStateChange: jest.fn(),
};
const mockAbrirSesion = jest.fn();
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: (...a: unknown[]) => mockAbrirSesion(...a) }));
jest.mock('expo-linking', () => ({ createURL: (ruta: string) => `kavi://${ruta}` }));
const mockRpc = jest.fn();

jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({ auth: mockAuth, rpc: (...a: unknown[]) => mockRpc(...a) }),
}));
const mockBorrarArchivos = jest.fn();
jest.mock('@/services/supabase/library', () => ({ supabaseLibrary: { removeAllFiles: (...a: unknown[]) => mockBorrarArchivos(...a) } }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras el mock */
const { datosDelRegreso, supabaseAuth } = require('@/services/supabase/auth') as typeof import('@/services/supabase/auth');

const USUARIO = { id: 'u1', email: 'areli@kavi.app' };
const ok = (data: unknown) => ({ data, error: null });
/**
 * Los errores de autenticacion de supabase-js son instancias de `AuthError`,
 * que extiende `Error`. Importa para las pruebas: la traduccion lee `.message`
 * solo cuando el valor es un `Error`; con un objeto plano caeria al mensaje
 * generico. (Los errores de PostgREST si son objetos planos, y ese caso esta
 * cubierto aparte en errors.test.ts.)
 */
const falla = (message: string) => ({ data: {}, error: new Error(message) });

beforeEach(() => {
  for (const fn of Object.values(mockAuth)) fn.mockReset();
  mockRpc.mockReset();
  mockRpc.mockResolvedValue(ok(true));
});

describe('isUsernameAvailable (RF-A1)', () => {
  it('consulta la RPC en minusculas', async () => {
    await supabaseAuth.isUsernameAvailable('Areli');
    expect(mockRpc).toHaveBeenCalledWith('is_username_available', { p_username: 'areli' });
  });

  it('solo true significa disponible', async () => {
    mockRpc.mockResolvedValue(ok(true));
    expect(await supabaseAuth.isUsernameAvailable('libre')).toBe(true);

    mockRpc.mockResolvedValue(ok(false));
    expect(await supabaseAuth.isUsernameAvailable('ocupado')).toBe(false);
  });

  it('una respuesta nula se trata como no disponible', async () => {
    mockRpc.mockResolvedValue(ok(null));
    expect(await supabaseAuth.isUsernameAvailable('x')).toBe(false);
  });

  it('traduce el error al espanol', async () => {
    mockRpc.mockResolvedValue({ data: null, error: new Error('boom') });
    await expect(supabaseAuth.isUsernameAvailable('x')).rejects.toThrow(AUTH_MESSAGES.generic);
  });
});

describe('signUp (RF-A2)', () => {
  const alta = { email: 'areli@kavi.app', password: 'secreta123', username: 'Areli', displayName: 'Areli' };

  it('comprueba el username antes de crear la cuenta', async () => {
    mockRpc.mockResolvedValue(ok(false));

    await expect(supabaseAuth.signUp(alta)).rejects.toThrow(AUTH_MESSAGES.usernameTaken);
    expect(mockAuth.signUp).not.toHaveBeenCalled();
  });

  it('manda username y nombre como metadatos para el trigger', async () => {
    mockAuth.signUp.mockResolvedValue(ok({ user: USUARIO, session: {} }));

    await supabaseAuth.signUp(alta);

    expect(mockAuth.signUp.mock.calls[0][0].options.data).toEqual({ username: 'areli', display_name: 'Areli' });
  });

  it('informa si Supabase no abrio sesion (correo por confirmar)', async () => {
    mockAuth.signUp.mockResolvedValue(ok({ user: USUARIO, session: null }));

    expect((await supabaseAuth.signUp(alta)).sessionCreated).toBe(false);
  });

  it('traduce un correo ya registrado', async () => {
    mockAuth.signUp.mockResolvedValue(falla('User already registered'));
    await expect(supabaseAuth.signUp(alta)).rejects.toThrow(AUTH_MESSAGES.emailTaken);
  });
});

describe('alta por pasos (RF-A8)', () => {
  it('revalida el username justo antes de enviar el codigo', async () => {
    mockRpc.mockResolvedValue(ok(false));

    await expect(supabaseAuth.startEmailSignUp('a@kavi.app', 'Areli', 'areli')).rejects.toThrow(
      AUTH_MESSAGES.usernameTaken,
    );
    expect(mockAuth.signInWithOtp).not.toHaveBeenCalled();
  });

  it('normaliza correo y username, y permite crear la cuenta', async () => {
    mockAuth.signInWithOtp.mockResolvedValue({ error: null });

    await supabaseAuth.startEmailSignUp('  Areli@Kavi.app ', '  Areli  ', ' Areli ');

    const arg = mockAuth.signInWithOtp.mock.calls[0][0];
    expect(arg.email).toBe('areli@kavi.app');
    expect(arg.options.shouldCreateUser).toBe(true);
    expect(arg.options.data).toEqual({ username: 'areli', display_name: 'Areli' });
  });

  it('un nombre vacio viaja como null, no como cadena vacia', async () => {
    mockAuth.signInWithOtp.mockResolvedValue({ error: null });

    await supabaseAuth.startEmailSignUp('a@kavi.app', '   ', 'areli');

    expect(mockAuth.signInWithOtp.mock.calls[0][0].options.data.display_name).toBeNull();
  });

  it('verificar el codigo devuelve la persona', async () => {
    mockAuth.verifyOtp.mockResolvedValue(ok({ user: USUARIO }));

    expect(await supabaseAuth.verifyEmailOtp(' Areli@Kavi.app ', ' 123456 ')).toEqual(USUARIO);
    expect(mockAuth.verifyOtp.mock.calls[0][0]).toMatchObject({ email: 'areli@kavi.app', token: '123456', type: 'email' });
  });

  it('un codigo caducado se distingue de uno invalido', async () => {
    mockAuth.verifyOtp.mockResolvedValue(falla('Token has expired'));
    await expect(supabaseAuth.verifyEmailOtp('a@kavi.app', '1')).rejects.toThrow(AUTH_MESSAGES.expiredCode);

    mockAuth.verifyOtp.mockResolvedValue(falla('invalid_otp'));
    await expect(supabaseAuth.verifyEmailOtp('a@kavi.app', '1')).rejects.toThrow(AUTH_MESSAGES.invalidCode);
  });

  it('sin usuario en la respuesta tambien falla', async () => {
    mockAuth.verifyOtp.mockResolvedValue(ok({ user: null }));
    await expect(supabaseAuth.verifyEmailOtp('a@kavi.app', '1')).rejects.toThrow(AUTH_MESSAGES.generic);
  });

  it('setPassword actualiza la sesion ya verificada', async () => {
    mockAuth.updateUser.mockResolvedValue({ error: null });

    await supabaseAuth.setPassword('secreta123');

    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'secreta123' });
  });
});

describe('changePassword (RF-A9)', () => {
  it('reautentica antes de cambiar: updateUser no comprueba la actual', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    mockAuth.updateUser.mockResolvedValue({ error: null });

    await supabaseAuth.changePassword('areli@kavi.app', 'vieja123', 'nueva123');

    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'areli@kavi.app', password: 'vieja123' });
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'nueva123' });
  });

  it('si la actual no coincide, no toca la contrasena', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(falla('Invalid login credentials'));

    await expect(supabaseAuth.changePassword('a@kavi.app', 'mala', 'nueva123')).rejects.toThrow(
      AUTH_MESSAGES.invalidCredentials,
    );
    expect(mockAuth.updateUser).not.toHaveBeenCalled();
  });

  it('traduce el rechazo de repetir la misma contrasena', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    mockAuth.updateUser.mockResolvedValue({ error: new Error('New password should be different from the old password') });

    await expect(supabaseAuth.changePassword('a@kavi.app', 'x', 'x')).rejects.toThrow(AUTH_MESSAGES.samePassword);
  });
});

describe('signIn / signOut (RF-A3)', () => {
  it('devuelve la persona al entrar', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    expect(await supabaseAuth.signIn('areli@kavi.app', 'secreta123')).toEqual(USUARIO);
  });

  it('traduce credenciales incorrectas', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(falla('Invalid login credentials'));
    await expect(supabaseAuth.signIn('a@kavi.app', 'x')).rejects.toThrow(AUTH_MESSAGES.invalidCredentials);
  });

  it('un fallo de red no se confunde con credenciales incorrectas', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(falla('Network request failed'));
    await expect(supabaseAuth.signIn('a@kavi.app', 'x')).rejects.toThrow(AUTH_MESSAGES.offline);
  });

  it('signOut propaga su error', async () => {
    mockAuth.signOut.mockResolvedValue({ error: new Error('boom') });
    await expect(supabaseAuth.signOut()).rejects.toThrow(AUTH_MESSAGES.generic);
  });

  it('signOut sin error resuelve', async () => {
    mockAuth.signOut.mockResolvedValue({ error: null });
    await expect(supabaseAuth.signOut()).resolves.toBeUndefined();
  });
});

describe('resetPassword (RF-A7)', () => {
  it('pide el codigo para el correo, sin enlace de retorno', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ error: null });

    await supabaseAuth.resetPassword(' Areli@kavi.app ');

    expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('areli@kavi.app');
  });

  it('el codigo se verifica como recuperacion y abre sesion', async () => {
    mockAuth.verifyOtp.mockResolvedValue(ok({ user: USUARIO }));
    expect(await supabaseAuth.verifyRecoveryCode('Areli@kavi.app', ' 123456 ')).toEqual(USUARIO);
    expect(mockAuth.verifyOtp.mock.calls[0][0]).toEqual({ email: 'areli@kavi.app', token: '123456', type: 'recovery' });
  });

  it('un codigo vencido da su mensaje', async () => {
    mockAuth.verifyOtp.mockResolvedValue(falla('Token has expired'));
    await expect(supabaseAuth.verifyRecoveryCode('a@kavi.app', '123456')).rejects.toThrow();
  });

  it('propaga el error traducido', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ error: new Error('Too many requests') });
    await expect(supabaseAuth.resetPassword('a@kavi.app')).rejects.toThrow(AUTH_MESSAGES.tooManyRequests);
  });
});

describe('sesion', () => {
  it('getSession devuelve la persona si hay sesion', async () => {
    mockAuth.getSession.mockResolvedValue(ok({ session: { user: USUARIO } }));
    expect(await supabaseAuth.getSession()).toEqual(USUARIO);
  });

  it('getSession devuelve null sin sesion', async () => {
    mockAuth.getSession.mockResolvedValue(ok({ session: null }));
    expect(await supabaseAuth.getSession()).toBeNull();
  });

  it('un usuario sin correo no rompe: se normaliza a cadena vacia', async () => {
    mockAuth.getSession.mockResolvedValue(ok({ session: { user: { id: 'u1' } } }));
    expect(await supabaseAuth.getSession()).toEqual({ id: 'u1', email: '' });
  });

  it('onAuthStateChange traduce la sesion a la persona', async () => {
    const desuscribir = jest.fn();
    mockAuth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: desuscribir } } });
    const avisos: unknown[] = [];

    const cancelar = supabaseAuth.onAuthStateChange((u) => avisos.push(u));
    const interno = mockAuth.onAuthStateChange.mock.calls[0][0];
    interno('SIGNED_IN', { user: USUARIO });
    interno('SIGNED_OUT', null);

    expect(avisos).toEqual([USUARIO, null]);

    cancelar();
    expect(desuscribir).toHaveBeenCalledTimes(1);
  });
});

describe('eliminar la cuenta (T263)', () => {
  beforeEach(() => {
    mockAuth.signInWithPassword.mockReset();
    mockAuth.signOut.mockReset();
    mockRpc.mockReset();
    mockBorrarArchivos.mockReset().mockResolvedValue(undefined);
    mockAuth.getSession.mockReset().mockResolvedValue({ data: { session: { user: USUARIO } } });
  });

  it('con la contraseña equivocada no borra nada', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: {}, error: new Error('Invalid login credentials') });
    await expect(supabaseAuth.deleteAccount('areli@kavi.app', 'mala')).rejects.toThrow(AUTH_MESSAGES.invalidCredentials);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('confirma la contraseña, llama la función de la base y olvida la sesión local', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    mockRpc.mockResolvedValue({ error: null });
    mockAuth.signOut.mockResolvedValue({ error: null });
    await supabaseAuth.deleteAccount('  Areli@KAVI.app ', 'buena1234');
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'areli@kavi.app', password: 'buena1234' });
    expect(mockRpc).toHaveBeenCalledWith('delete_my_account');
    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('borra los archivos de la biblioteca antes que la cuenta (Storage no se borra en cascada)', async () => {
    const orden: string[] = [];
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    mockBorrarArchivos.mockImplementation(async () => { orden.push('archivos'); });
    mockRpc.mockImplementation(async () => { orden.push('cuenta'); return { error: null }; });
    mockAuth.signOut.mockResolvedValue({ error: null });
    await supabaseAuth.deleteAccount('areli@kavi.app', 'buena1234');
    expect(mockBorrarArchivos).toHaveBeenCalledWith('u1');
    expect(orden).toEqual(['archivos', 'cuenta']);
  });

  it('si la base no pudo borrar, lo dice y no cierra la sesión', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(ok({ user: USUARIO }));
    mockRpc.mockResolvedValue({ error: { message: 'x' } });
    await expect(supabaseAuth.deleteAccount('areli@kavi.app', 'buena1234')).rejects.toThrow();
    expect(mockAuth.signOut).not.toHaveBeenCalled();
  });
});

/** Continuar con Google (spec 03, RF-A14; T400 – T401). */
describe('Google (RF-A14)', () => {
  beforeEach(() => {
    mockAbrirSesion.mockReset();
  });

  it('lee el regreso de Google en el fragmento o en la consulta', () => {
    expect(datosDelRegreso('kavi://auth/callback#access_token=a&refresh_token=b')).toEqual({ access_token: 'a', refresh_token: 'b' });
    expect(datosDelRegreso('kavi://auth/callback?error=access_denied')).toEqual({ error: 'access_denied' });
  });

  it('googleAvailable pregunta a los ajustes del servidor y sin red dice que no', async () => {
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ external: { google: true } }) })) as unknown as typeof fetch;
    expect(await supabaseAuth.googleAvailable()).toBe(true);
    globalThis.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ external: { google: false } }) })) as unknown as typeof fetch;
    expect(await supabaseAuth.googleAvailable()).toBe(false);
    globalThis.fetch = jest.fn(async () => {
      throw new Error('sin red');
    }) as unknown as typeof fetch;
    expect(await supabaseAuth.googleAvailable()).toBe(false);
    globalThis.fetch = fetchOriginal;
  });

  it('en el teléfono abre Google, vuelve por kavi://auth/callback y abre la sesión con lo que trae', async () => {
    mockAuth.signInWithOAuth.mockResolvedValue(ok({ url: 'https://supabase/authorize?google' }));
    mockAbrirSesion.mockResolvedValue({ type: 'success', url: 'kavi://auth/callback#access_token=AT&refresh_token=RT' });
    mockAuth.setSession.mockResolvedValue(ok({ user: USUARIO }));

    expect(await supabaseAuth.signInWithGoogle()).toEqual(USUARIO);
    expect(mockAuth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'kavi://auth/callback', skipBrowserRedirect: true } });
    expect(mockAbrirSesion).toHaveBeenCalledWith('https://supabase/authorize?google', 'kavi://auth/callback');
    expect(mockAuth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
  });

  it('en la web se va a Google y vuelve a la misma página (la sesión la toma el cliente al regresar)', async () => {
    const { Platform } = jest.requireActual<typeof import('react-native')>('react-native');
    jest.replaceProperty(Platform, 'OS', 'web');
    const ventana = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', { value: { location: { origin: 'https://kavi-proyecto-is.vercel.app' } }, configurable: true });
    mockAuth.signInWithOAuth.mockResolvedValue(ok({ url: 'https://supabase/authorize' }));
    try {
      expect(await supabaseAuth.signInWithGoogle()).toBeNull();
      expect(mockAuth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'https://kavi-proyecto-is.vercel.app/' } });
      expect(mockAbrirSesion).not.toHaveBeenCalled();
    } finally {
      if (ventana) Object.defineProperty(globalThis, 'window', ventana);
      jest.restoreAllMocks();
    }
  });

  it('cerrar la pestaña o cancelar en Google no es un error', async () => {
    mockAuth.signInWithOAuth.mockResolvedValue(ok({ url: 'https://supabase/authorize' }));
    mockAbrirSesion.mockResolvedValue({ type: 'cancel' });
    expect(await supabaseAuth.signInWithGoogle()).toBeNull();
    mockAbrirSesion.mockResolvedValue({ type: 'success', url: 'kavi://auth/callback#error=access_denied' });
    expect(await supabaseAuth.signInWithGoogle()).toBeNull();
    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });

  it('un regreso sin sesión da el error genérico', async () => {
    mockAuth.signInWithOAuth.mockResolvedValue(ok({ url: 'https://supabase/authorize' }));
    mockAbrirSesion.mockResolvedValue({ type: 'success', url: 'kavi://auth/callback#error=server_error' });
    await expect(supabaseAuth.signInWithGoogle()).rejects.toThrow(AUTH_MESSAGES.generic);
  });

  it('hasPassword: quien solo entró con Google no tiene; quien se dio de alta con correo, sí', async () => {
    mockAuth.getUser.mockResolvedValue(ok({ user: { app_metadata: { providers: ['google'] } } }));
    expect(await supabaseAuth.hasPassword()).toBe(false);
    mockAuth.getUser.mockResolvedValue(ok({ user: { app_metadata: { providers: ['email', 'google'] } } }));
    expect(await supabaseAuth.hasPassword()).toBe(true);
  });

  it('sin contraseña, el código del correo confirma y borra la cuenta como siempre', async () => {
    mockAuth.signInWithOtp.mockResolvedValue({ error: null });
    await supabaseAuth.sendDeleteCode(' Areli@kavi.app ');
    expect(mockAuth.signInWithOtp).toHaveBeenCalledWith({ email: 'areli@kavi.app', options: { shouldCreateUser: false } });

    mockAuth.verifyOtp.mockResolvedValue(ok({ user: USUARIO }));
    mockAuth.getSession.mockResolvedValue(ok({ session: { user: USUARIO } }));
    mockRpc.mockResolvedValue({ error: null });
    mockAuth.signOut.mockResolvedValue({ error: null });
    await supabaseAuth.deleteAccountWithCode('areli@kavi.app', '123456');
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: 'areli@kavi.app', token: '123456', type: 'email' });
    expect(mockBorrarArchivos).toHaveBeenCalledWith('u1');
    expect(mockRpc).toHaveBeenCalledWith('delete_my_account');
  });

  it('con un código equivocado no borra nada', async () => {
    mockAuth.verifyOtp.mockResolvedValue(falla('invalid_otp'));
    mockRpc.mockReset();
    await expect(supabaseAuth.deleteAccountWithCode('areli@kavi.app', '000000')).rejects.toThrow();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
