import type { User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { AUTH_MESSAGES, AuthUiError, toAuthMessage } from '@/lib/auth-errors';
import { env } from '@/lib/env';
import { getSupabase } from '@/lib/supabase';
import { supabaseLibrary } from '@/services/supabase/library';
import type { AuthApi } from '@/services/contracts';
import type { AuthUser } from '@/types/domain';
import { t } from '@/i18n';

function toAuthUser(user: User | null | undefined): AuthUser | null {
  if (!user) return null;
  return { id: user.id, email: user.email ?? '' };
}

/** A dónde vuelve Google en el teléfono (RF-A14): la ruta `auth/callback` solo regresa al inicio. */
const REGRESO_DE_GOOGLE = 'auth/callback';

/** Lo que trae la dirección de regreso de Google, en el fragmento (`#…`) o en la consulta (`?…`). */
export function datosDelRegreso(url: string): Record<string, string> {
  const datos: Record<string, string> = {};
  const [antes, fragmento = ''] = url.split('#');
  const consulta = antes?.split('?')[1] ?? '';
  for (const parte of [consulta, fragmento]) {
    for (const [k, v] of new URLSearchParams(parte)) datos[k] = v;
  }
  return datos;
}

/**
 * Borra el usuario y lo suyo (RF-A12) con la sesión ya confirmada: primero los archivos de la biblioteca, que no caen en
 * cascada (viven en Storage, T275), luego la cuenta, y se olvida la sesión en este dispositivo.
 */
async function borrarCuentaConfirmada() {
  const db = getSupabase();
  const { data: sesion } = await db.auth.getSession();
  if (sesion.session) await supabaseLibrary.removeAllFiles(sesion.session.user.id);
  const { error } = await db.rpc('delete_my_account');
  if (error) throw new AuthUiError(t().errors.myAccountDeleteFailed, error);
  // El usuario ya no existe en el servidor: solo queda olvidar la sesión en este dispositivo.
  await db.auth.signOut({ scope: 'local' });
}

export const supabaseAuth: AuthApi = {
  async isUsernameAvailable(username) {
    const { data, error } = await getSupabase().rpc('is_username_available', {
      p_username: username.toLowerCase(),
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    return data === true;
  },

  /** Registro con email + contraseña + username único (RF-A1, RF-A2). */
  async signUp({ email, password, username, displayName }) {
    const normalized = username.toLowerCase();
    const available = await supabaseAuth.isUsernameAvailable(normalized);
    if (!available) throw new AuthUiError(AUTH_MESSAGES.usernameTaken);

    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: { data: { username: normalized, display_name: displayName ?? null } },
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    return { user: toAuthUser(data.user), sessionCreated: !!data.session };
  },

  /**
   * Alta por pasos, paso 1 (RF-A8): OTP de 6 dígitos al correo. Supabase crea el usuario
   * al verificar, así que el username y el nombre viajan como metadata para el trigger
   * `handle_new_user`. Si el correo ya tiene cuenta se corta aquí: es el identificador único.
   */
  async startEmailSignUp(email, displayName, username) {
    const normalized = email.trim().toLowerCase();
    const desired = username.trim().toLowerCase();
    // Otra persona pudo tomarlo entre que se eligió y se envía el código.
    if (!(await supabaseAuth.isUsernameAvailable(desired))) {
      throw new AuthUiError(AUTH_MESSAGES.usernameTaken);
    }
    const { error } = await getSupabase().auth.signInWithOtp({
      email: normalized,
      options: {
        shouldCreateUser: true,
        data: { username: desired, display_name: displayName.trim() || null },
      },
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  /** Paso 2: verificar el código deja sesión abierta, todavía sin contraseña (RF-A8). */
  async verifyEmailOtp(email, code) {
    const { data, error } = await getSupabase().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    const user = toAuthUser(data.user);
    if (!user) throw new AuthUiError(AUTH_MESSAGES.generic);
    return user;
  },

  /** Paso 3: fija la contraseña de la sesión ya verificada (RF-A8). */
  async setPassword(newPassword) {
    const { error } = await getSupabase().auth.updateUser({ password: newPassword });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  /**
   * Cambio de contraseña (RF-A9). `updateUser` no comprueba la actual, así que primero
   * se reautentica: sin eso, cualquiera con el móvil desbloqueado podría cambiarla.
   */
  async changePassword(email, currentPassword, newPassword) {
    const { error: signInError } = await getSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: currentPassword,
    });
    if (signInError) throw new AuthUiError(AUTH_MESSAGES.invalidCredentials, signInError);
    const { error } = await getSupabase().auth.updateUser({ password: newPassword });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  /** Eliminar cuenta (RF-A12): la función de la base borra el usuario y todo cae en cascada. */
  async deleteAccount(email, password) {
    const db = getSupabase();
    const { error: signInError } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (signInError) throw new AuthUiError(AUTH_MESSAGES.invalidCredentials, signInError);
    await borrarCuentaConfirmada();
  },

  async sendDeleteCode(email) {
    const { error } = await getSupabase().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: false },
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  async deleteAccountWithCode(email, code) {
    const { error } = await getSupabase().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    await borrarCuentaConfirmada();
  },

  async googleAvailable() {
    try {
      const res = await fetch(`${env.supabaseUrl}/auth/v1/settings`, { headers: { apikey: env.supabaseAnonKey } });
      if (!res.ok) return false;
      const ajustes = (await res.json()) as { external?: { google?: boolean } };
      return ajustes.external?.google === true;
    } catch {
      // Sin red: el botón no se muestra; con correo y contraseña se sigue pudiendo entrar.
      return false;
    }
  },

  async signInWithGoogle() {
    const db = getSupabase();
    if (Platform.OS === 'web') {
      // Se va a Google y vuelve a esta misma página; `detectSessionInUrl` toma la sesión al regresar.
      const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } });
      if (error) throw new AuthUiError(toAuthMessage(error), error);
      return null;
    }
    const redirectTo = Linking.createURL(REGRESO_DE_GOOGLE);
    const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- carga perezosa de módulo nativo
    const WebBrowser = require('expo-web-browser') as typeof import('expo-web-browser');
    const resultado = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (resultado.type !== 'success') return null;
    const datos = datosDelRegreso(resultado.url);
    if (datos.error) {
      // Cancelar en la pantalla de Google no es un error que haya que mostrar.
      if (datos.error === 'access_denied') return null;
      throw new AuthUiError(AUTH_MESSAGES.generic);
    }
    if (!datos.access_token || !datos.refresh_token) throw new AuthUiError(AUTH_MESSAGES.generic);
    const { data: sesion, error: errorDeSesion } = await db.auth.setSession({
      access_token: datos.access_token,
      refresh_token: datos.refresh_token,
    });
    if (errorDeSesion) throw new AuthUiError(toAuthMessage(errorDeSesion), errorDeSesion);
    return toAuthUser(sesion.user);
  },

  async hasPassword() {
    const { data } = await getSupabase().auth.getUser();
    const proveedores = data.user?.app_metadata?.providers;
    // Quien se dio de alta con correo tiene la identidad `email` (y contraseña); quien solo entró con Google, no.
    return !Array.isArray(proveedores) || proveedores.includes('email');
  },

  /** Inicio de sesión (RF-A3). */
  async signIn(email, password) {
    const { data, error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    const user = toAuthUser(data.user);
    if (!user) throw new AuthUiError(AUTH_MESSAGES.generic);
    return user;
  },

  async signOut() {
    const { error } = await getSupabase().auth.signOut();
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  /**
   * Recuperación de contraseña (RF-A7) con el código de 6 dígitos del correo, como el alta. Antes mandaba un enlace a
   * `/reset-password`, una página que no existía y un regreso que la app del teléfono no sabía abrir (20 dic 2026).
   */
  async resetPassword(email) {
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) throw new AuthUiError(toAuthMessage(error), error);
  },

  async verifyRecoveryCode(email, code) {
    const { data, error } = await getSupabase().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'recovery',
    });
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    const user = toAuthUser(data.user);
    if (!user) throw new AuthUiError(AUTH_MESSAGES.generic);
    return user;
  },

  async getSession() {
    const { data, error } = await getSupabase().auth.getSession();
    if (error) throw new AuthUiError(toAuthMessage(error), error);
    return toAuthUser(data.session?.user);
  },

  onAuthStateChange(callback) {
    const { data } = getSupabase().auth.onAuthStateChange((_event, session) => {
      callback(toAuthUser(session?.user));
    });
    return () => data.subscription.unsubscribe();
  },
};
