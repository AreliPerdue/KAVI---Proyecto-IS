/**
 * Push de Together en el teléfono (spec 14, RF-TG26; T422): registrar este teléfono solo con permiso, olvidarlo al
 * cerrar sesión y abrir el reto al tocar el aviso.
 */
import { renderHook } from '@testing-library/react-native';

const mockToken = jest.fn();
const mockPermiso = jest.fn();
const mockRegistrar = jest.fn();
const mockOlvidar = jest.fn();
const mockPush = jest.fn();
let mockTocar: ((id: string | null) => void) | null = null;

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'proyecto-1' } } } } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }) }));
jest.mock('@/lib/notifications', () => ({
  expoPushToken: (...a: unknown[]) => mockToken(...a),
  ensureNotificationPermission: () => mockPermiso(),
  onTogetherPushTap: (cb: (id: string | null) => void) => {
    mockTocar = cb;
    return () => undefined;
  },
}));
jest.mock('@/services/together', () => ({
  registerPushToken: (...a: unknown[]) => mockRegistrar(...a),
  unregisterPushToken: (...a: unknown[]) => mockOlvidar(...a),
}));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const push = require('@/hooks/use-push') as typeof import('@/hooks/use-push');

beforeEach(() => {
  for (const m of [mockToken, mockPermiso, mockRegistrar, mockOlvidar, mockPush]) m.mockReset();
  mockRegistrar.mockResolvedValue(undefined);
  mockOlvidar.mockResolvedValue(undefined);
});

it('sin permiso (sin token) no registra nada', async () => {
  mockToken.mockResolvedValue(null);
  expect(await push.registrarEsteTelefono('yo', 'es')).toBe(false);
  expect(mockRegistrar).not.toHaveBeenCalled();
});

it('con token lo registra con el idioma y al cerrar sesión lo olvida una vez', async () => {
  mockToken.mockResolvedValue('ExponentPushToken[abc]');
  expect(await push.registrarEsteTelefono('yo', 'en')).toBe(true);
  expect(mockToken).toHaveBeenCalledWith('proyecto-1', 'Together notices');
  expect(mockRegistrar).toHaveBeenCalledWith('yo', 'ExponentPushToken[abc]', 'android', 'en');
  await push.olvidarEsteTelefono();
  await push.olvidarEsteTelefono();
  expect(mockOlvidar).toHaveBeenCalledTimes(1);
  expect(mockOlvidar).toHaveBeenCalledWith('yo', 'ExponentPushToken[abc]');
});

it('olvidar nunca impide cerrar sesión', async () => {
  mockToken.mockResolvedValue('ExponentPushToken[abc]');
  await push.registrarEsteTelefono('yo', 'es');
  mockOlvidar.mockRejectedValue(new Error('sin conexión'));
  await expect(push.olvidarEsteTelefono()).resolves.toBeUndefined();
});

it('"Activar" pide permiso en ese momento; si lo niegan, no registra', async () => {
  mockPermiso.mockResolvedValue(false);
  const { result } = await renderHook(() => push.useEnablePush());
  expect(await result.current()).toBe(false);
  expect(mockToken).not.toHaveBeenCalled();
  mockPermiso.mockResolvedValue(true);
  mockToken.mockResolvedValue('ExponentPushToken[xyz]');
  expect(await result.current()).toBe(true);
  expect(mockRegistrar).toHaveBeenCalledWith('yo', 'ExponentPushToken[xyz]', 'android', 'es');
});

it('tocar el aviso abre su reto, o la lista si no tiene', async () => {
  mockToken.mockResolvedValue(null);
  await renderHook(() => push.usePushRegistration());
  mockTocar?.('r1');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/(app)/challenge/[id]', params: { id: 'r1' } });
  mockTocar?.(null);
  expect(mockPush).toHaveBeenLastCalledWith('/(app)/together-notices');
});
