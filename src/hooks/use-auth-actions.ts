import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { clearOutbox } from '@/lib/gym/outbox';
import { borrarTodas } from '@/lib/library/offline/copies';
import { vaciarCola } from '@/lib/library/offline/outbox';
import { borrarPacks } from '@/lib/library/offline/sticker-packs';
import { borrarCopias as borrarStickersPropios } from '@/lib/library/offline/user-stickers';
import { olvidarLista } from '@/lib/library/offline/snapshot';
import { syncNotifications } from '@/lib/notifications';
import { olvidarEsteTelefono } from '@/hooks/use-push';
import type { LoginValues, RegisterValues } from '@/lib/schemas/auth';
import { useGymStore } from '@/store/gym-store';
import { useOutboxStore } from '@/store/outbox-store';
import {
  changePassword,
  deleteAccount,
  deleteAccountWithCode,
  hasPassword,
  sendDeleteCode,
  resetPassword,
  setPassword,
  signIn,
  signOut,
  signUp,
  startEmailSignUp,
  verifyEmailOtp,
  verifyRecoveryCode,
} from '@/services/auth';

export function useSignIn() {
  return useMutation({
    mutationFn: ({ email, password }: LoginValues) => signIn(email, password),
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: (values: RegisterValues) => signUp(values),
  });
}

/** Alta por pasos (RF-A8): enviar código, verificarlo y fijar la contraseña. */
export function useEmailSignUp() {
  return {
    start: useMutation({
      mutationFn: ({ email, displayName, username }: { email: string; displayName: string; username: string }) =>
        startEmailSignUp(email, displayName, username),
    }),
    verify: useMutation({
      mutationFn: ({ email, code }: { email: string; code: string }) => verifyEmailOtp(email, code),
    }),
    finish: useMutation({
      mutationFn: (password: string) => setPassword(password),
    }),
  };
}

/** Cambio de contraseña desde Perfil (RF-A9). */
export function useChangePassword() {
  return useMutation({
    mutationFn: ({ email, currentPassword, newPassword }: { email: string; currentPassword: string; newPassword: string }) =>
      changePassword(email, currentPassword, newPassword),
  });
}

/** Recuperar la contraseña (RF-A7): mandar el código, verificarlo y fijar la nueva. */
export function useResetPassword() {
  return {
    send: useMutation({
      mutationFn: (email: string) => resetPassword(email),
    }),
    verify: useMutation({
      mutationFn: ({ email, code }: { email: string; code: string }) => verifyRecoveryCode(email, code),
    }),
    finish: useMutation({
      mutationFn: (password: string) => setPassword(password),
    }),
  };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    // Antes de cerrar (con la sesión todavía abierta): este teléfono deja de recibir el push de Together.
    mutationFn: async () => {
      await olvidarEsteTelefono();
      await signOut();
    },
    onSuccess: () => queryClient.clear(),
  });
}

/**
 * Lo que este dispositivo guardaba de la persona: la cola de series pendientes, el descanso en
 * curso, los avisos programados, la caché de datos y, de KAVI Library, los libros guardados en el
 * teléfono, su lista, la cola del avance (T285) y los packs de stickers descargados (T338). Las preferencias del aparato (formato de
 * hora, tema) se quedan. Se usa al eliminar la cuenta (RF-A12, RF-A13).
 */
export async function olvidarDatosDelDispositivo(queryClient: QueryClient): Promise<void> {
  useGymStore.getState().stopRest();
  useOutboxStore.getState().setEntries(() => []);
  borrarTodas();
  borrarStickersPropios();
  await Promise.allSettled([clearOutbox(), syncNotifications([]), vaciarCola(), olvidarLista(), borrarPacks()]);
  queryClient.clear();
}

/** Si la cuenta tiene contraseña (RF-A14): quien solo entra con Google, no. Mientras no se sabe, `undefined`. */
export function useHasPassword() {
  return useQuery({ queryKey: ['auth', 'has-password'], queryFn: hasPassword, staleTime: 5 * 60_000 }).data;
}

/** Eliminar la cuenta sin contraseña (RF-A14): el código al correo y, con él, el borrado de siempre (RF-A12). */
export function useDeleteAccountWithCode() {
  const queryClient = useQueryClient();
  return {
    send: useMutation({ mutationFn: (email: string) => sendDeleteCode(email) }),
    remove: useMutation({
      mutationFn: ({ email, code }: { email: string; code: string }) => deleteAccountWithCode(email, code),
      onSuccess: () => olvidarDatosDelDispositivo(queryClient),
    }),
  };
}

/** Eliminar cuenta (RF-A12). Además del servidor, se limpia lo que guardaba este dispositivo. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => deleteAccount(email, password),
    onSuccess: () => olvidarDatosDelDispositivo(queryClient),
  });
}
