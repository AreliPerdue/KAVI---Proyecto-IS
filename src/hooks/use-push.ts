import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { t, useLanguage, type Language } from '@/i18n';
import { ensureNotificationPermission, expoPushToken, onTogetherPushTap } from '@/lib/notifications';
import { useAuth } from '@/providers';
import { registerPushToken, unregisterPushToken } from '@/services/together';

/** El teléfono registrado en esta sesión, para olvidarlo al cerrarla. */
let registrado: { userId: string; token: string } | null = null;

function projectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  return typeof extra?.eas?.projectId === 'string' ? extra.eas.projectId : null;
}

/**
 * Registra este teléfono para el push de Together si ya hay permiso (spec 14, RF-TG26). No pide permiso: eso se
 * hace en contexto, desde Ajustes → Together. Devuelve si quedó registrado.
 */
export async function registrarEsteTelefono(userId: string, lang: Language): Promise<boolean> {
  const id = projectId();
  if (!id) return false;
  const token = await expoPushToken(id, t(lang).together.push.channel);
  if (!token) return false;
  await registerPushToken(userId, token, 'android', lang === 'en' ? 'en' : 'es');
  registrado = { userId, token };
  return true;
}

/** Al cerrar sesión: este teléfono deja de recibir los avisos de esa cuenta. Nunca impide cerrar sesión. */
export async function olvidarEsteTelefono(): Promise<void> {
  const actual = registrado;
  registrado = null;
  if (!actual) return;
  await unregisterPushToken(actual.userId, actual.token).catch(() => undefined);
}

/**
 * En el área con sesión: registra el teléfono (si ya hay permiso) y, al tocar un push de Together, abre su reto o la
 * lista de avisos.
 */
export function usePushRegistration() {
  const { userId } = useAuth();
  const lang = useLanguage();
  const router = useRouter();

  useEffect(() => {
    if (!userId) return;
    // Sin conexión o sin servicio de push no pasa nada: el aviso sigue llegando a la lista.
    void registrarEsteTelefono(userId, lang).catch(() => false);
  }, [userId, lang]);

  useEffect(
    () =>
      onTogetherPushTap((challengeId) => {
        if (challengeId) router.push({ pathname: '/(app)/challenge/[id]', params: { id: challengeId } });
        else router.push('/(app)/together-notices');
      }),
    [router],
  );
}

/** "Activar" en Ajustes → Together: pide el permiso en ese momento y registra el teléfono. */
export function useEnablePush(): () => Promise<boolean> {
  const { userId } = useAuth();
  const lang = useLanguage();
  return useCallback(async () => {
    if (!userId) return false;
    if (!(await ensureNotificationPermission())) return false;
    return registrarEsteTelefono(userId, lang).catch(() => false);
  }, [userId, lang]);
}
