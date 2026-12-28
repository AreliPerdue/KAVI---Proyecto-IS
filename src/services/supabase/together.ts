/**
 * Fitness Together contra Supabase (spec 14, T413). Las reglas viven en la base (RLS y triggers de
 * `20261227100000_together_challenges.sql`); aquí solo se arman las consultas y se traducen los errores.
 */
import { getSupabase } from '@/lib/supabase';
import type { TogetherApi } from '@/services/contracts';
import { toError, unwrap } from '@/services/supabase/errors';
import { ajustesDeOmision, horaCorta } from '@/lib/together/notifications';
import type {
  BingoBoard,
  ChallengeCheckin,
  ChallengeWithPeople,
  ChallengeNudge,
  CheckinReaction,
  MissionSwap,
  TogetherNotification,
  TogetherSettings,
} from '@/types/domain';

const COLUMNAS_RETO =
  'id, created_by, name, description, kind, unit, cadence, mode, vs, game, shared_target, exercise_ids, starts_on, ends_on, bingo_size, bingo_win, bingo_shared, status, ended_at, created_at';
const COLUMNAS_PARTICIPANTE = 'challenge_id, user_id, role, status, target, joined_at, created_at';
const COLUMNAS_PAUSA = 'id, challenge_id, user_id, from_at, to_at';
const SELECT_RETO = `${COLUMNAS_RETO}, participants:challenge_participants(${COLUMNAS_PARTICIPANTE}), pauses:challenge_pauses(${COLUMNAS_PAUSA})`;
const COLUMNAS_CHECKIN =
  'id, challenge_id, user_id, day, activity_type, minutes, reps, note, source, source_id, created_at, updated_at';
const COLUMNAS_REACCION = 'checkin_id, user_id, reaction, created_at';
const COLUMNAS_EMPUJON = 'id, challenge_id, sender_id, recipient_id, phrase, created_at';
const COLUMNAS_CAMBIO = 'challenge_id, day, swapped_by, created_at';
const COLUMNAS_CASILLA = 'id, board_id, position, activity_id, checkin_id, marked_by, marked_at';
const COLUMNAS_AVISO = 'id, recipient_id, actor_id, kind, challenge_id, checkin_id, payload, read_at, created_at';
const COLUMNAS_AJUSTES = 'muted_pals, muted_challenges, nudges, quiet_start, quiet_end, time_zone';
const SELECT_TABLERO = `id, challenge_id, owner_id, created_by, started_at, created_at, squares:bingo_squares(${COLUMNAS_CASILLA})`;

function ajustes(fila: TogetherSettings | null): TogetherSettings {
  if (!fila) return ajustesDeOmision();
  return {
    muted_pals: fila.muted_pals ?? [],
    muted_challenges: fila.muted_challenges ?? [],
    nudges: fila.nudges,
    quiet_start: horaCorta(fila.quiet_start),
    quiet_end: horaCorta(fila.quiet_end),
    time_zone: fila.time_zone,
  };
}

function tablero(fila: BingoBoard): BingoBoard {
  return { ...fila, squares: [...(fila.squares ?? [])].sort((a, b) => a.position - b.position) };
}

/** `numeric` llega como número o como texto según el driver; se normaliza. */
function aNumero(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizar(fila: ChallengeWithPeople): ChallengeWithPeople {
  return {
    ...fila,
    shared_target: aNumero(fila.shared_target),
    exercise_ids: fila.exercise_ids ?? [],
    participants: (fila.participants ?? []).map((p) => ({ ...p, target: aNumero(p.target) })),
    pauses: fila.pauses ?? [],
  };
}

async function retoPorId(id: string): Promise<ChallengeWithPeople> {
  const fila = unwrap(await getSupabase().from('challenges').select(SELECT_RETO).eq('id', id).single());
  return normalizar(fila as unknown as ChallengeWithPeople);
}

async function miFila(userId: string, challengeId: string, cambios: Record<string, unknown>): Promise<void> {
  const { error } = await getSupabase()
    .from('challenge_participants')
    .update(cambios)
    .eq('challenge_id', challengeId)
    .eq('user_id', userId);
  if (error) throw toError(error);
}

export const supabaseTogether: TogetherApi = {
  async listChallenges(userId) {
    const filas = unwrap(
      await getSupabase().from('challenges').select(SELECT_RETO).order('created_at', { ascending: false }),
    ) as unknown as ChallengeWithPeople[];
    // Un reto sin mi fila (la invitación falló a medias) o que rechacé no se muestra.
    return filas
      .map(normalizar)
      .filter((r) => r.participants.some((p) => p.user_id === userId && p.status !== 'declined'));
  },

  async createChallenge(userId, input) {
    const juntos = input.mode === 'together';
    const reto = unwrap(
      await getSupabase()
        .from('challenges')
        .insert({
          created_by: userId,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          kind: input.kind,
          unit: input.unit,
          cadence: input.cadence,
          mode: input.mode,
          vs: input.vs,
          game: input.game,
          shared_target: juntos ? (input.shared_target ?? null) : null,
          exercise_ids: input.exercise_ids ?? [],
          starts_on: input.starts_on,
          ends_on: input.ends_on ?? null,
          bingo_size: input.game === 'bingo' ? (input.bingo?.size ?? null) : null,
          bingo_win: input.game === 'bingo' ? (input.bingo?.win ?? null) : null,
          bingo_shared: input.game === 'bingo' ? (input.bingo?.shared ?? null) : null,
        })
        .select('id')
        .single(),
    ) as { id: string };
    // Las dos filas van en una sola instrucción: si la del pal no pasa la RLS, no entra ninguna.
    const { error } = await getSupabase()
      .from('challenge_participants')
      .insert([
        { challenge_id: reto.id, user_id: userId, role: 'owner', status: 'active', target: juntos ? null : (input.my_target ?? null) },
        { challenge_id: reto.id, user_id: input.pal_id, role: 'member', status: 'invited', target: juntos ? null : (input.pal_target ?? null) },
      ]);
    if (error) {
      // Sin participantes, el reto quedó huérfano: se borra (la RLS deja porque nadie entró).
      await getSupabase().from('challenges').delete().eq('id', reto.id);
      throw toError(error);
    }
    return retoPorId(reto.id);
  },

  async respondToInvitation(userId, challengeId, accept) {
    await miFila(userId, challengeId, { status: accept ? 'active' : 'declined' });
  },

  async setMyStatus(userId, challengeId, status) {
    await miFila(userId, challengeId, { status });
  },

  async setMyTarget(userId, challengeId, target) {
    await miFila(userId, challengeId, { target });
  },

  async endChallenge(userId, challengeId) {
    const { error } = await getSupabase()
      .from('challenges')
      .update({ status: 'ended' })
      .eq('id', challengeId)
      .eq('created_by', userId);
    if (error) throw toError(error);
  },

  async cancelChallenge(userId, challengeId) {
    const { error } = await getSupabase().from('challenges').delete().eq('id', challengeId).eq('created_by', userId);
    if (error) throw toError(error);
  },

  async listCheckins(_userId, challengeIds) {
    if (challengeIds.length === 0) return [];
    const filas = unwrap(
      await getSupabase()
        .from('challenge_checkins')
        .select(COLUMNAS_CHECKIN)
        .in('challenge_id', [...challengeIds])
        .order('day', { ascending: true }),
    );
    return filas as unknown as ChallengeCheckin[];
  },

  async saveCheckins(userId, inputs) {
    if (inputs.length === 0) return [];
    const filas = unwrap(
      await getSupabase()
        .from('challenge_checkins')
        .upsert(
          inputs.map((i) => ({
            challenge_id: i.challenge_id,
            user_id: userId,
            day: i.day,
            activity_type: i.activity_type,
            minutes: i.minutes ?? null,
            reps: i.reps ?? null,
            note: i.note?.trim() || null,
            source: i.source,
            source_id: i.source_id,
          })),
          { onConflict: 'challenge_id,source_id' },
        )
        .select(COLUMNAS_CHECKIN),
    );
    return filas as unknown as ChallengeCheckin[];
  },

  async deleteCheckin(userId, checkinId) {
    const { error } = await getSupabase().from('challenge_checkins').delete().eq('id', checkinId).eq('user_id', userId);
    if (error) throw toError(error);
  },

  async listReactions(_userId, checkinIds) {
    if (checkinIds.length === 0) return [];
    const filas = unwrap(
      await getSupabase().from('checkin_reactions').select(COLUMNAS_REACCION).in('checkin_id', [...checkinIds]),
    );
    return filas as unknown as CheckinReaction[];
  },

  async setReaction(userId, checkinId, reaction) {
    const db = getSupabase().from('checkin_reactions');
    const { error } =
      reaction === null
        ? await db.delete().eq('checkin_id', checkinId).eq('user_id', userId)
        : await db.upsert({ checkin_id: checkinId, user_id: userId, reaction }, { onConflict: 'checkin_id,user_id' });
    if (error) throw toError(error);
  },

  async listNudges(userId, challengeIds) {
    if (challengeIds.length === 0) return [];
    // Desde hace dos días basta para contar "hoy" en cualquier zona horaria.
    const desde = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const filas = unwrap(
      await getSupabase()
        .from('challenge_nudges')
        .select(COLUMNAS_EMPUJON)
        .eq('sender_id', userId)
        .in('challenge_id', [...challengeIds])
        .gte('created_at', desde)
        .order('created_at', { ascending: false }),
    );
    return filas as unknown as ChallengeNudge[];
  },

  async sendNudge(_userId, challengeId, recipientId, phrase) {
    const fila = unwrap(
      await getSupabase()
        .from('challenge_nudges')
        .insert({ challenge_id: challengeId, recipient_id: recipientId, phrase })
        .select(COLUMNAS_EMPUJON)
        .single(),
    );
    return fila as unknown as ChallengeNudge;
  },

  async listMissionSwaps(_userId, challengeIds) {
    if (challengeIds.length === 0) return [];
    const filas = unwrap(
      await getSupabase().from('challenge_mission_swaps').select(COLUMNAS_CAMBIO).in('challenge_id', [...challengeIds]),
    );
    return filas as unknown as MissionSwap[];
  },

  async swapMission(userId, challengeId, day) {
    const fila = unwrap(
      await getSupabase()
        .from('challenge_mission_swaps')
        .insert({ challenge_id: challengeId, day, swapped_by: userId })
        .select(COLUMNAS_CAMBIO)
        .single(),
    );
    return fila as unknown as MissionSwap;
  },

  async listBingoBoards(_userId, challengeIds) {
    if (challengeIds.length === 0) return [];
    const filas = unwrap(await getSupabase().from('bingo_boards').select(SELECT_TABLERO).in('challenge_id', [...challengeIds]));
    return (filas as unknown as BingoBoard[]).map(tablero);
  },

  async createBingoBoard(userId, challengeId, shared, activities) {
    const fila = unwrap(
      await getSupabase()
        .from('bingo_boards')
        .insert({ challenge_id: challengeId, owner_id: shared ? null : userId, created_by: userId })
        .select('id')
        .single(),
    ) as { id: string };
    const { error } = await getSupabase()
      .from('bingo_squares')
      .insert(activities.map((activity_id, position) => ({ board_id: fila.id, position, activity_id })));
    if (error) {
      // Sin casillas el tablero no sirve; como no ha empezado, la RLS deja tirarlo.
      await getSupabase().from('bingo_boards').delete().eq('id', fila.id);
      throw toError(error);
    }
    const creado = unwrap(await getSupabase().from('bingo_boards').select(SELECT_TABLERO).eq('id', fila.id).single());
    return tablero(creado as unknown as BingoBoard);
  },

  async deleteBingoBoard(_userId, boardId) {
    const { error } = await getSupabase().from('bingo_boards').delete().eq('id', boardId);
    if (error) throw toError(error);
  },

  async setBingoSquare(_userId, squareId, activityId) {
    const { error } = await getSupabase().from('bingo_squares').update({ activity_id: activityId }).eq('id', squareId);
    if (error) throw toError(error);
  },

  async markBingoSquare(_userId, squareId, checkinId) {
    // Quién y cuándo los pone la base (trigger `bingo_square_rules`).
    const { error } = await getSupabase().from('bingo_squares').update({ checkin_id: checkinId }).eq('id', squareId);
    if (error) throw toError(error);
  },

  async listNotifications(_userId) {
    const filas = unwrap(
      await getSupabase().from('notifications').select(COLUMNAS_AVISO).order('created_at', { ascending: false }).limit(100),
    );
    return filas as unknown as TogetherNotification[];
  },

  async markNotificationsRead(_userId, ids) {
    if (ids.length === 0) return;
    // La base solo deja tocar `read_at` y solo de los avisos propios.
    const { error } = await getSupabase()
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', [...ids])
      .is('read_at', null);
    if (error) throw toError(error);
  },

  async getTogetherSettings(userId) {
    // Sin fila todavía (nunca se guardó nada) no es error: valen los de omisión.
    const { data, error } = await getSupabase().from('together_settings').select(COLUMNAS_AJUSTES).eq('user_id', userId).maybeSingle();
    if (error) throw toError(error);
    return ajustes(data as unknown as TogetherSettings | null);
  },

  async saveTogetherSettings(userId, cambios) {
    const actuales = await supabaseTogether.getTogetherSettings(userId);
    const fila = unwrap(
      await getSupabase()
        .from('together_settings')
        .upsert({ ...actuales, ...cambios, user_id: userId, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
        .select(COLUMNAS_AJUSTES)
        .single(),
    );
    return ajustes(fila as unknown as TogetherSettings);
  },

  async registerPushToken(_userId, token, platform, locale) {
    const { error } = await getSupabase().rpc('register_push_token', { p_token: token, p_platform: platform, p_locale: locale });
    if (error) throw toError(error);
  },

  async unregisterPushToken(userId, token) {
    const { error } = await getSupabase().from('push_tokens').delete().eq('token', token).eq('user_id', userId);
    if (error) throw toError(error);
  },
};
