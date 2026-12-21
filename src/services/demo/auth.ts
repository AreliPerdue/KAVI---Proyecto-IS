import { DEMO_OTP } from '@/constants/demo';
import { AUTH_MESSAGES, AuthUiError } from '@/lib/auth-errors';
import type { AuthApi } from '@/services/contracts';
import { demoLibrary } from '@/services/demo/library';
import { delay, demoState, nextId, setCurrentUser } from '@/services/demo/store';

/** Altas a medias: correo verificado pero sin contraseña todavía. */
const pendingSignUps = new Map<string, { displayName: string; username: string }>();
/** Correos que pidieron un código para cambiar la contraseña (RF-A7). */
const pendingRecoveries = new Set<string>();

/** Auth demo: cualquier cuenta creada en la sesión, más demo@kavi.app / demo1234. */
export const demoAuth: AuthApi = {
  async isUsernameAvailable(username) {
    await delay(100);
    return !demoState.accounts.some((a) => a.profile.username === username.toLowerCase());
  },

  async signUp({ email, password, username, displayName }) {
    await delay();
    const normalized = username.toLowerCase();
    if (demoState.accounts.some((a) => a.profile.username === normalized)) {
      throw new AuthUiError(AUTH_MESSAGES.usernameTaken);
    }
    if (demoState.accounts.some((a) => a.user.email === email.toLowerCase())) {
      throw new AuthUiError(AUTH_MESSAGES.emailTaken);
    }
    const user = { id: nextId('user'), email: email.toLowerCase() };
    demoState.accounts.push({
      user,
      password,
      profile: {
        id: user.id,
        username: normalized,
        display_name: displayName ?? null,
        avatar_url: null, birthday: null,
        created_at: new Date().toISOString(),
        role: 'user',
      },
    });
    setCurrentUser(user);
    return { user, sessionCreated: true };
  },

  async startEmailSignUp(email, displayName, username) {
    await delay();
    const normalized = email.trim().toLowerCase();
    if (demoState.accounts.some((a) => a.user.email === normalized)) {
      throw new AuthUiError(AUTH_MESSAGES.emailTaken);
    }
    const desired = username.trim().toLowerCase();
    if (!(await demoAuth.isUsernameAvailable(desired))) {
      throw new AuthUiError(AUTH_MESSAGES.usernameTaken);
    }
    pendingSignUps.set(normalized, { displayName: displayName.trim(), username: desired });
  },

  async verifyEmailOtp(email, code) {
    await delay();
    const normalized = email.trim().toLowerCase();
    const pending = pendingSignUps.get(normalized);
    if (!pending) throw new AuthUiError(AUTH_MESSAGES.expiredCode);
    if (code.trim() !== DEMO_OTP) throw new AuthUiError(AUTH_MESSAGES.invalidCode);

    const user = { id: nextId('user'), email: normalized };
    const username = pending.username;
    demoState.accounts.push({
      user,
      // Sin contraseña hasta el último paso: el alta se completa con `setPassword`.
      password: '',
      profile: {
        id: user.id,
        username,
        display_name: pending.displayName || null,
        avatar_url: null, birthday: null,
        created_at: new Date().toISOString(),
        role: 'user',
      },
    });
    pendingSignUps.delete(normalized);
    setCurrentUser(user);
    return user;
  },

  async setPassword(newPassword) {
    await delay();
    const current = demoState.currentUser;
    const account = current ? demoState.accounts.find((a) => a.user.id === current.id) : undefined;
    if (!account) throw new AuthUiError(AUTH_MESSAGES.generic);
    account.password = newPassword;
  },

  async changePassword(email, currentPassword, newPassword) {
    await delay();
    const normalized = email.trim().toLowerCase();
    const account = demoState.accounts.find((a) => a.user.email === normalized);
    if (!account || account.password !== currentPassword) {
      throw new AuthUiError(AUTH_MESSAGES.invalidCredentials);
    }
    if (account.password === newPassword) throw new AuthUiError(AUTH_MESSAGES.samePassword);
    account.password = newPassword;
  },

  async signIn(email, password) {
    await delay();
    const normalizedEmail = email.toLowerCase();
    const existing = demoState.accounts.find((a) => a.user.email === normalizedEmail);
    if (existing) {
      if (!existing.password || existing.password !== password) {
        throw new AuthUiError(AUTH_MESSAGES.invalidCredentials);
      }
      setCurrentUser(existing.user);
      return existing.user;
    }
    // Modo demo: cualquier correo nuevo entra directo (se crea la cuenta al vuelo).
    if (password.length < 8) throw new AuthUiError(AUTH_MESSAGES.invalidCredentials);
    const user = { id: nextId('user'), email: normalizedEmail };
    const base = normalizedEmail.split('@')[0]?.replace(/[^a-z0-9_]/g, '_') ?? 'usuario';
    demoState.accounts.push({
      user,
      password,
      profile: {
        id: user.id,
        username: base.slice(0, 30).padEnd(3, '_'),
        display_name: null,
        avatar_url: null, birthday: null,
        created_at: new Date().toISOString(),
        role: 'user',
      },
    });
    setCurrentUser(user);
    return user;
  },

  async signOut() {
    await delay(100);
    setCurrentUser(null);
  },

  /**
   * RF-A12 en el demo: la cuenta deja de existir. Sus datos siguen en memoria pero nadie los
   * alcanza, y recargar la página reinicia el demo de todos modos. Ojo al probar: el demo deja
   * entrar con cualquier correo y crea la cuenta al vuelo, así que volver a entrar con el mismo
   * correo da una cuenta **nueva y vacía**, no la eliminada.
   */
  async deleteAccount(email, password) {
    await delay();
    const normalized = email.trim().toLowerCase();
    const account = demoState.accounts.find((a) => a.user.email === normalized);
    if (!account || account.password !== password) throw new AuthUiError(AUTH_MESSAGES.invalidCredentials);
    demoState.accounts = demoState.accounts.filter((a) => a !== account);
    // Igual que en Supabase: los archivos de la biblioteca se van con la cuenta (T275).
    await demoLibrary.removeAllFiles(account.user.id);
    setCurrentUser(null);
  },

  async resetPassword(email) {
    await delay();
    // Como Supabase: no dice si el correo tiene cuenta.
    const normalized = email.trim().toLowerCase();
    if (demoState.accounts.some((a) => a.user.email === normalized)) pendingRecoveries.add(normalized);
  },

  async verifyRecoveryCode(email, code) {
    await delay();
    const normalized = email.trim().toLowerCase();
    const account = demoState.accounts.find((a) => a.user.email === normalized);
    if (!account || !pendingRecoveries.has(normalized)) throw new AuthUiError(AUTH_MESSAGES.expiredCode);
    if (code.trim() !== DEMO_OTP) throw new AuthUiError(AUTH_MESSAGES.invalidCode);
    pendingRecoveries.delete(normalized);
    setCurrentUser(account.user);
    return account.user;
  },

  async googleAvailable() {
    return true;
  },

  /** En el demo, "Google" entra siempre con la misma cuenta de Gmail, sin contraseña (RF-A14). */
  async signInWithGoogle() {
    await delay();
    const email = 'demo.google@gmail.com';
    let cuenta = demoState.accounts.find((a) => a.user.email === email);
    if (!cuenta) {
      const user = { id: nextId('user'), email };
      cuenta = {
        user,
        password: '',
        profile: {
          id: user.id,
          username: (await demoAuth.isUsernameAvailable('demo_google')) ? 'demo_google' : `demo_google${nextId('n').slice(-3)}`,
          display_name: 'Demo Google',
          avatar_url: null, birthday: null,
          created_at: new Date().toISOString(),
          role: 'user',
        },
      };
      demoState.accounts.push(cuenta);
    }
    setCurrentUser(cuenta.user);
    return cuenta.user;
  },

  async hasPassword() {
    const current = demoState.currentUser;
    const account = current ? demoState.accounts.find((a) => a.user.id === current.id) : undefined;
    return !!account?.password;
  },

  async sendDeleteCode() {
    await delay();
  },

  async deleteAccountWithCode(email, code) {
    await delay();
    const normalized = email.trim().toLowerCase();
    const account = demoState.accounts.find((a) => a.user.email === normalized);
    if (!account) throw new AuthUiError(AUTH_MESSAGES.generic);
    if (code.trim() !== DEMO_OTP) throw new AuthUiError(AUTH_MESSAGES.invalidCode);
    demoState.accounts = demoState.accounts.filter((a) => a !== account);
    await demoLibrary.removeAllFiles(account.user.id);
    setCurrentUser(null);
  },

  async getSession() {
    return demoState.currentUser;
  },

  onAuthStateChange(callback) {
    demoState.listeners.add(callback);
    return () => {
      demoState.listeners.delete(callback);
    };
  },
};
