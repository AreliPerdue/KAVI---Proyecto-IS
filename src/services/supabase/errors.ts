import { AUTH_MESSAGES, AuthUiError, isOfflineError } from '@/lib/auth-errors';
import { t } from '@/i18n';
import { getSupabase } from '@/lib/supabase';

/**
 * Traduce un error de PostgREST al mensaje en español que ve la persona (NFR-13).
 *
 * Además lo deja crudo en la consola. El mensaje traducido está para que la persona sepa
 * qué pasó, no para depurar: "no tienes permiso" cubre una política mal puesta, una sesión
 * caducada y una columna que no existe, y sin el original no hay cómo distinguirlas. Pasó
 * exactamente eso con el alta de listas.
 */
const AVISOS_DE_CLUB: Record<string, 'clubFull' | 'clubSource' | 'clubAlready' | 'clubHostLeaves' | 'clubNotHost' | 'clubNotMember' | 'clubCopy' | 'clubAnnotation'> = {
  library_club_full: 'clubFull',
  library_club_source: 'clubSource',
  library_club_already: 'clubAlready',
  library_club_host_leaves: 'clubHostLeaves',
  library_club_not_host: 'clubNotHost',
  library_club_not_member: 'clubNotMember',
  library_club_copy: 'clubCopy',
  library_club_annotation: 'clubAnnotation',
};

const AVISOS_DE_RETO: Record<string, 'togetherTwoPeople' | 'togetherStatus' | 'togetherRules' | 'bingoRules' | 'bingoStarted' | 'bingoCheckin' | 'togetherNudgeLimit'> = {
  together_two_people: 'togetherTwoPeople',
  together_status: 'togetherStatus',
  together_rules: 'togetherRules',
  bingo_rules: 'bingoRules',
  bingo_started: 'bingoStarted',
  bingo_checkin: 'bingoCheckin',
  together_nudge_limit: 'togetherNudgeLimit',
};

export function toError(error: { message: string; code?: string; details?: string; hint?: string }): AuthUiError {
   
  console.error('[supabase]', error.code ?? 'sin código', error.message, error.details ?? '', error.hint ?? '');
  if (isOfflineError(error)) return new AuthUiError(AUTH_MESSAGES.offline, error);
  /*
   * 42501 lo devuelve la RLS, y hay dos motivos muy distintos detrás:
   *
   *  - La operación de verdad no te corresponde (editar la lista de alguien más).
   *  - **La sesión caducó.** Sin token, el servidor te ve como anónima, ninguna política
   *    `to authenticated` aplica, y Postgres contesta exactamente lo mismo.
   *
   * El segundo caso parecía el primero y costó media tarde: la app seguía mostrando los
   * datos en caché, así que por fuera estabas dentro, pero toda escritura nueva se
   * rechazaba. Aquí se comprueba cuál de los dos es y, si no hay sesión, se cierra para
   * que el guard lleve a iniciar sesión en vez de dejar un mensaje que no se puede obedecer.
   */
  if (error.code === '42501') {
    void cerrarSiNoHaySesion();
    // Invitar a un club a quien no es contacto lo rechaza la RLS de sus miembros (13f, T305).
    if (/library_club_members/.test(error.message)) return new AuthUiError(t().errors.clubOnlyContacts, error);
    // Invitar a un reto a quien no es contacto, o registrar en un día cerrado (spec 14, T413).
    if (/challenge_participants/.test(error.message)) return new AuthUiError(t().errors.togetherOnlyContacts, error);
    if (/challenge_checkins|challenge_mission_swaps/.test(error.message)) return new AuthUiError(t().errors.togetherClosedDay, error);
    // Reaccionar o mandar ánimo cuando ya no se juega el reto, o a un pal en pausa (T421).
    if (/checkin_reactions|challenge_nudges/.test(error.message)) return new AuthUiError(t().errors.togetherCheerClosed, error);
    return new AuthUiError(t().errors.noPermission, error);
  }
  // 22023 lo usan las funciones de la base que ya traen el mensaje en español para la persona
  // (consentimiento, RF-A13): se muestra tal cual.
  if (error.code === '22023') {
    return new AuthUiError(traducirDeLaBase(error.message), error);
  }
  if (error.code === '23505') {
    // Misión del día (RF-TG21): solo un cambio por reto y día.
    if (/challenge_mission_swaps/.test(error.message)) return new AuthUiError(t().errors.togetherMissionSwapped, error);
    return new AuthUiError(t().errors.alreadyExists, error);
  }
  // El tope de 500 MB por persona de KAVI Library (B2) lo impone la base con este aviso.
  if (error.hint === 'library_quota' || error.message === 'library_quota') {
    return new AuthUiError(t().errors.libraryQuota, error);
  }
  // Club de lectura (13f, T305): las reglas de la base llegan con su aviso.
  const club = AVISOS_DE_CLUB[error.hint ?? ''] ?? AVISOS_DE_CLUB[error.message];
  if (club) return new AuthUiError(t().errors[club], error);
  // Fitness Together (spec 14, T413): las reglas de los retos llegan con su aviso.
  const reto = AVISOS_DE_RETO[error.hint ?? ''] ?? AVISOS_DE_RETO[error.message];
  if (reto) return new AuthUiError(t().errors[reto], error);
  return new AuthUiError(AUTH_MESSAGES.generic, error);
}

/**
 * La base y la función de correo escriben sus mensajes en español (spec 12). Si el texto está en el diccionario de
 * errores, se devuelve en el idioma activo; si no, tal cual.
 */
export function traducirDeLaBase(mensaje: string): string {
  const es = t('es').errors as Record<string, unknown>;
  const clave = Object.keys(es).find((k) => es[k] === mensaje);
  const activo = t().errors as Record<string, unknown>;
  const traducido = clave ? activo[clave] : undefined;
  return typeof traducido === 'string' ? traducido : mensaje;
}

/** Lanza si hubo error; si no, devuelve los datos ya tipados. */
export function unwrap<T>(result: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (result.error) throw toError(result.error);
  if (result.data === null) throw new AuthUiError(AUTH_MESSAGES.generic);
  return result.data;
}

/** Comprueba la sesión tras un rechazo de RLS y la cierra si ya no existe. */
async function cerrarSiNoHaySesion(): Promise<void> {
  try {
    const { data } = await getSupabase().auth.getSession();
    if (!data.session) await getSupabase().auth.signOut();
  } catch {
    // Si ni siquiera se puede preguntar, no hay nada mejor que hacer aquí.
  }
}
