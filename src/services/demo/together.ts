/**
 * Fitness Together en memoria (spec 14, T413). Mismo contrato y mismas reglas que la base: solo contactos, retos de
 * dos, cambios de estado válidos, días cerrados para registrar, una vez por entreno y reacciones solo a lo del pal.
 * Trae un reto con Ana ya andando y una invitación de Pedro para recorrer la pantalla sin backend.
 */
import { addDays, startOfWeek, subWeeks } from 'date-fns';

import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';
import { fromDayKey, toDayKey } from '@/lib/dates';
import { estadoBingo } from '@/lib/together/bingo';
import { TOPE_DE_EMPUJONCITOS, empujoncitosDeHoy } from '@/lib/together/cheers';
import { ajustesDeOmision } from '@/lib/together/notifications';
import { valorEn } from '@/lib/together/progress';
import type { TogetherApi } from '@/services/contracts';
import { DEMO_CONTACTS, DEMO_USER, delay, demoState, emitDataChange, nextId } from '@/services/demo/store';
import type {
  BingoBoard,
  BingoSquare,
  Challenge,
  ChallengeCheckin,
  ChallengeParticipant,
  ChallengePause,
  ChallengeWithPeople,
  ChallengeNudge,
  CheckinReaction,
  MissionSwap,
  ParticipantStatus,
  TogetherNotification,
  TogetherNotificationKind,
  TogetherSettings,
} from '@/types/domain';

const challenges: Challenge[] = [];
const participants: ChallengeParticipant[] = [];
const pauses: ChallengePause[] = [];
const checkins: ChallengeCheckin[] = [];
const reactions: CheckinReaction[] = [];
const nudges: ChallengeNudge[] = [];
const swaps: MissionSwap[] = [];
const boards: Omit<BingoBoard, 'squares'>[] = [];
const squares: BingoSquare[] = [];
const avisos: TogetherNotification[] = [];
const ajustesDe = new Map<string, TogetherSettings>();
/** Teléfonos para el push: en el demo no sale nada, solo se recuerda de quién es cada token. */
const telefonos = new Map<string, { userId: string; platform: 'android' | 'ios'; locale: 'es' | 'en' }>();

function ahora(): string {
  return new Date().toISOString();
}

function conectados(a: string, b: string): boolean {
  return demoState.connections.some(
    (c) => c.status === 'accepted' && ((c.requester_id === a && c.addressee_id === b) || (c.requester_id === b && c.addressee_id === a)),
  );
}

function esMiembro(userId: string, challengeId: string): boolean {
  return participants.some((p) => p.challenge_id === challengeId && p.user_id === userId && p.status !== 'declined');
}

function retoDe(challengeId: string): Challenge {
  const reto = challenges.find((c) => c.id === challengeId);
  if (!reto) throw new AuthUiError(t().errors.togetherGone);
  return reto;
}

/** La misma ventana que `can_check_in` en la base: activa, en un reto activo, dentro de sus fechas y no muy atrás. */
function puedeRegistrar(userId: string, challengeId: string, day: string): boolean {
  const reto = challenges.find((c) => c.id === challengeId);
  const yo = participants.find((p) => p.challenge_id === challengeId && p.user_id === userId);
  if (!reto || !yo || reto.status !== 'active' || yo.status !== 'active') return false;
  if (day < reto.starts_on || (reto.ends_on && day > reto.ends_on)) return false;
  const hoy = new Date();
  return day >= toDayKey(addDays(hoy, -2)) && day <= toDayKey(addDays(hoy, 1));
}

const TRANSICIONES: Record<ParticipantStatus, readonly ParticipantStatus[]> = {
  invited: ['active', 'declined'],
  active: ['paused', 'left'],
  paused: ['active', 'left'],
  left: [],
  declined: [],
};

function cambiarEstado(userId: string, challengeId: string, status: ParticipantStatus): void {
  const fila = participants.find((p) => p.challenge_id === challengeId && p.user_id === userId);
  if (!fila) throw new AuthUiError(t().errors.togetherGone);
  if (!TRANSICIONES[fila.status].includes(status)) throw new AuthUiError(t().errors.togetherStatus);
  if (status === 'paused') pauses.push({ id: nextId('pausa'), challenge_id: challengeId, user_id: userId, from_at: ahora(), to_at: null });
  if (fila.status === 'paused') {
    for (const p of pauses) if (p.challenge_id === challengeId && p.user_id === userId && !p.to_at) p.to_at = ahora();
  }
  if (status === 'active' && !fila.joined_at) fila.joined_at = ahora();
  fila.status = status;
}

function conGente(reto: Challenge): ChallengeWithPeople {
  return {
    ...reto,
    exercise_ids: [...reto.exercise_ids],
    participants: participants.filter((p) => p.challenge_id === reto.id).map((p) => ({ ...p })),
    pauses: pauses.filter((p) => p.challenge_id === reto.id).map((p) => ({ ...p })),
  };
}

/**
 * Lo mismo que `together_notify` en la base: nunca a quien lo provocó, solo a quien sigue en el reto y respetando
 * lo que silenció (la invitación siempre llega).
 */
function avisar(
  recipient: string,
  actor: string | null,
  kind: TogetherNotificationKind,
  challengeId: string,
  extra: { checkinId?: string | null; payload?: Record<string, unknown>; at?: string; read?: boolean } = {},
): void {
  if (recipient === actor) return;
  const fila = participants.find((p) => p.challenge_id === challengeId && p.user_id === recipient);
  if (!fila || fila.status === 'declined' || fila.status === 'left') return;
  const ajustes = ajustesDe.get(recipient);
  if (
    ajustes &&
    kind !== 'invited' &&
    ((actor && ajustes.muted_pals.includes(actor)) || ajustes.muted_challenges.includes(challengeId) || (kind === 'nudge' && !ajustes.nudges))
  )
    return;
  const at = extra.at ?? ahora();
  avisos.push({
    id: nextId('aviso'),
    recipient_id: recipient,
    actor_id: actor,
    kind,
    challenge_id: challengeId,
    checkin_id: extra.checkinId ?? null,
    payload: extra.payload ?? {},
    read_at: extra.read ? at : null,
    created_at: at,
  });
}

function avisarAlPal(challengeId: string, actor: string, kind: TogetherNotificationKind, extra?: Parameters<typeof avisar>[4]): void {
  for (const p of participants) if (p.challenge_id === challengeId && p.user_id !== actor) avisar(p.user_id, actor, kind, challengeId, extra);
}

/** Lunes y domingo (claves de día) de la semana de ese día. */
function semanaDe(day: string): [string, string] {
  const lunes = startOfWeek(fromDayKey(day), { weekStartsOn: 1 });
  return [toDayKey(lunes), toDayKey(addDays(lunes, 6))];
}

/** Como `together_notify_week_goal`: el check-in nuevo que hace cruzar la meta semanal avisa al pal. */
function revisarMetaSemanal(nuevo: ChallengeCheckin): void {
  const reto = challenges.find((c) => c.id === nuevo.challenge_id);
  const meta = participants.find((p) => p.challenge_id === nuevo.challenge_id && p.user_id === nuevo.user_id)?.target;
  if (!reto || reto.cadence !== 'week' || reto.mode !== 'personal' || !meta) return;
  const [desde, hasta] = semanaDe(nuevo.day);
  const semana = checkins.filter((c) => c.challenge_id === reto.id && c.user_id === nuevo.user_id && c.day >= desde && c.day <= hasta);
  const antes = valorEn(reto.unit, semana.filter((c) => c.id !== nuevo.id));
  const despues = valorEn(reto.unit, semana);
  if (antes < meta && despues >= meta) avisarAlPal(reto.id, nuevo.user_id, 'pal_week_goal', { checkinId: nuevo.id, payload: { week: desde } });
}

/** Como `can_cheer`: sigue jugando (activa o en pausa) un reto activo. */
function puedeAnimar(userId: string, challengeId: string): boolean {
  const reto = challenges.find((c) => c.id === challengeId);
  const yo = participants.find((p) => p.challenge_id === challengeId && p.user_id === userId);
  return !!reto && !!yo && reto.status === 'active' && (yo.status === 'active' || yo.status === 'paused');
}

// ── Escenario de ejemplo ──

function sembrar(): void {
  const lunes = startOfWeek(new Date(), { weekStartsOn: 1 });
  const inicio = subWeeks(lunes, 3);
  const creado = inicio.toISOString();
  challenges.push({
    id: 'reto-ana',
    created_by: DEMO_USER.id,
    name: 'Moverse juntas',
    description: null,
    kind: 'active_days',
    unit: 'days',
    cadence: 'week',
    mode: 'personal',
    vs: false,
    game: 'mission',
    shared_target: null,
    exercise_ids: [],
    starts_on: toDayKey(inicio),
    ends_on: null,
    bingo_size: null,
    bingo_win: null,
    bingo_shared: null,
    status: 'active',
    ended_at: null,
    created_at: creado,
  });
  participants.push(
    { challenge_id: 'reto-ana', user_id: DEMO_USER.id, role: 'owner', status: 'active', target: 3, joined_at: creado, created_at: creado },
    { challenge_id: 'reto-ana', user_id: DEMO_CONTACTS.ana.id, role: 'member', status: 'active', target: 3, joined_at: creado, created_at: creado },
  );
  // Tres semanas cumplidas por las dos, y esta semana en curso.
  const dias: [string, number, string, number][] = [];
  for (let semana = 0; semana < 3; semana += 1) {
    for (const d of [0, 2, 4]) dias.push([DEMO_USER.id, semana * 7 + d, 'gym', 55]);
    for (const d of [1, 3, 5]) dias.push([DEMO_CONTACTS.ana.id, semana * 7 + d, d === 3 ? 'yoga' : 'walk', 35]);
  }
  const estaSemana = Math.floor((Date.now() - lunes.getTime()) / 86_400_000);
  if (estaSemana >= 1) dias.push([DEMO_CONTACTS.ana.id, 21, 'walk', 40]);
  for (const [user, offset, tipo, minutos] of dias) {
    const dia = addDays(inicio, offset);
    if (dia > new Date()) continue;
    checkins.push({
      id: nextId('chk'),
      challenge_id: 'reto-ana',
      user_id: user,
      day: toDayKey(dia),
      activity_type: tipo,
      minutes: minutos,
      reps: null,
      note: null,
      source: tipo === 'gym' ? 'kavi' : 'manual',
      source_id: nextId('fuente'),
      created_at: dia.toISOString(),
      updated_at: dia.toISOString(),
    });
  }
  const deAna = checkins.find((c) => c.user_id === DEMO_CONTACTS.ana.id);
  const mio = checkins.find((c) => c.user_id === DEMO_USER.id);
  if (deAna) reactions.push({ checkin_id: deAna.id, user_id: DEMO_USER.id, reaction: 'orgullo', created_at: creado });
  if (mio) reactions.push({ checkin_id: mio.id, user_id: DEMO_CONTACTS.ana.id, reaction: 'vamos', created_at: creado });

  // Pedro invita a sumar minutos juntos.
  const hoy = toDayKey(new Date());
  challenges.push({
    id: 'reto-pedro',
    created_by: DEMO_CONTACTS.pedro.id,
    name: '600 minutos en equipo',
    description: null,
    kind: 'minutes',
    unit: 'minutes',
    cadence: 'total',
    mode: 'together',
    vs: false,
    game: 'none',
    shared_target: 600,
    exercise_ids: [],
    starts_on: hoy,
    ends_on: toDayKey(addDays(new Date(), 30)),
    bingo_size: null,
    bingo_win: null,
    bingo_shared: null,
    status: 'active',
    ended_at: null,
    created_at: ahora(),
  });
  participants.push(
    { challenge_id: 'reto-pedro', user_id: DEMO_CONTACTS.pedro.id, role: 'owner', status: 'active', target: null, joined_at: ahora(), created_at: ahora() },
    { challenge_id: 'reto-pedro', user_id: DEMO_USER.id, role: 'member', status: 'invited', target: null, joined_at: null, created_at: ahora() },
  );

  // Un Bingo 4×4 con Ana, cada quien con su tablero: el de Ana ya lleva marcas; el mío falta armarlo.
  const haceUnaSemana = addDays(new Date(), -7);
  challenges.push({
    id: 'reto-bingo',
    created_by: DEMO_CONTACTS.ana.id,
    name: 'Bingo de movimiento',
    description: null,
    kind: 'active_days',
    unit: 'days',
    cadence: 'total',
    mode: 'personal',
    vs: true,
    game: 'bingo',
    shared_target: null,
    exercise_ids: [],
    starts_on: toDayKey(haceUnaSemana),
    ends_on: toDayKey(addDays(new Date(), 21)),
    bingo_size: 4,
    bingo_win: 'line',
    bingo_shared: false,
    status: 'active',
    ended_at: null,
    created_at: haceUnaSemana.toISOString(),
  });
  participants.push(
    { challenge_id: 'reto-bingo', user_id: DEMO_CONTACTS.ana.id, role: 'owner', status: 'active', target: 8, joined_at: haceUnaSemana.toISOString(), created_at: haceUnaSemana.toISOString() },
    { challenge_id: 'reto-bingo', user_id: DEMO_USER.id, role: 'member', status: 'active', target: 8, joined_at: haceUnaSemana.toISOString(), created_at: haceUnaSemana.toISOString() },
  );
  const tableroAna = { id: 'bingo-ana', challenge_id: 'reto-bingo', owner_id: DEMO_CONTACTS.ana.id, created_by: DEMO_CONTACTS.ana.id, started_at: null as string | null, created_at: haceUnaSemana.toISOString() };
  boards.push(tableroAna);
  const casillasAna = ['walk_20', 'yoga_15', 'stairs', 'dance_two_songs', 'stretch_10', 'bike_20', 'walk_no_phone', 'balance', 'outdoor_workout', 'swim_20', 'mobility_morning', 'play_sport', 'active_break', 'easy_jog', 'gentle_core', 'nature_walk'];
  casillasAna.forEach((activity_id, position) =>
    squares.push({ id: `casilla-ana-${position}`, board_id: tableroAna.id, position, activity_id, checkin_id: null, marked_by: null, marked_at: null }),
  );
  // Ana marcó tres casillas con sus registros de la semana.
  [0, 5, 10].forEach((position, i) => {
    const dia = addDays(haceUnaSemana, i * 2 + 1);
    const chk: ChallengeCheckin = {
      id: nextId('chk'), challenge_id: 'reto-bingo', user_id: DEMO_CONTACTS.ana.id, day: toDayKey(dia), activity_type: 'walk', minutes: 25,
      reps: null, note: null, source: 'manual', source_id: nextId('fuente'), created_at: dia.toISOString(), updated_at: dia.toISOString(),
    };
    checkins.push(chk);
    Object.assign(squares[squares.length - 16 + position], { checkin_id: chk.id, marked_by: DEMO_CONTACTS.ana.id, marked_at: dia.toISOString() });
    tableroAna.started_at ??= dia.toISOString();
  });

  // Avisos de ejemplo: Ana aceptó hace semanas (leído), cumplió la semana pasada y Pedro acaba de invitar.
  avisar(DEMO_USER.id, DEMO_CONTACTS.ana.id, 'accepted', 'reto-ana', { at: creado, read: true });
  avisar(DEMO_USER.id, DEMO_CONTACTS.ana.id, 'pal_week_goal', 'reto-ana', {
    at: addDays(lunes, -2).toISOString(),
    payload: { week: toDayKey(subWeeks(lunes, 1)) },
  });
  if (mio) avisar(DEMO_USER.id, DEMO_CONTACTS.ana.id, 'reaction', 'reto-ana', { checkinId: mio.id, payload: { reaction: 'vamos' }, at: creado, read: true });
  avisar(DEMO_USER.id, DEMO_CONTACTS.ana.id, 'nudge', 'reto-ana', { payload: { phrase: 'racha' }, at: addDays(lunes, -1).toISOString(), read: true });
  // La revisión de cada hora (T423) celebró el lunes las tres semanas seguidas.
  avisar(DEMO_USER.id, DEMO_CONTACTS.ana.id, 'streak', 'reto-ana', { payload: { weeks: 3, milestone: false }, at: lunes.toISOString(), read: true });
  avisar(DEMO_USER.id, DEMO_CONTACTS.pedro.id, 'invited', 'reto-pedro');
}

sembrar();

/** ¿Juego activo en este Bingo? Igual que `bingo_can_play` en la base. */
function puedoJugarBingo(userId: string, challengeId: string): boolean {
  const reto = challenges.find((c) => c.id === challengeId);
  const yo = participants.find((p) => p.challenge_id === challengeId && p.user_id === userId);
  return !!reto && reto.status === 'active' && reto.game === 'bingo' && yo?.status === 'active';
}

function tableroDe(boardId: string) {
  const b = boards.find((x) => x.id === boardId);
  if (!b) throw new AuthUiError(t().errors.togetherGone);
  return b;
}

function puedoMover(userId: string, boardId: string) {
  const b = tableroDe(boardId);
  if ((b.owner_id !== null && b.owner_id !== userId) || !puedoJugarBingo(userId, b.challenge_id)) throw new AuthUiError(t().errors.noPermission);
  return b;
}


const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function copiaDeAjustes(a: TogetherSettings): TogetherSettings {
  return { ...a, muted_pals: [...a.muted_pals], muted_challenges: [...a.muted_challenges] };
}

function conCasillas(b: Omit<BingoBoard, 'squares'>): BingoBoard {
  return { ...b, squares: squares.filter((q) => q.board_id === b.id).sort((x, y) => x.position - y.position).map((q) => ({ ...q })) };
}

export const demoTogether: TogetherApi = {
  async listChallenges(userId) {
    await delay(120);
    return challenges
      .filter((c) => esMiembro(userId, c.id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(conGente);
  },

  async createChallenge(userId, input) {
    await delay(150);
    if (input.pal_id === userId || !conectados(userId, input.pal_id)) throw new AuthUiError(t().errors.togetherOnlyContacts);
    const juntos = input.mode === 'together';
    if (juntos && (!input.shared_target || input.vs)) throw new AuthUiError(t().errors.togetherRules);
    const bingo = input.game === 'bingo' ? input.bingo : null;
    if (input.game === 'bingo' && !bingo) throw new AuthUiError(t().errors.togetherRules);
    const creado = ahora();
    const reto: Challenge = {
      id: nextId('reto'),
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
      exercise_ids: [...(input.exercise_ids ?? [])],
      starts_on: input.starts_on,
      ends_on: input.ends_on ?? null,
      bingo_size: bingo?.size ?? null,
      bingo_win: bingo?.win ?? null,
      bingo_shared: bingo?.shared ?? null,
      status: 'active',
      ended_at: null,
      created_at: creado,
    };
    challenges.push(reto);
    participants.push(
      { challenge_id: reto.id, user_id: userId, role: 'owner', status: 'active', target: juntos ? null : (input.my_target ?? null), joined_at: creado, created_at: creado },
      { challenge_id: reto.id, user_id: input.pal_id, role: 'member', status: 'invited', target: juntos ? null : (input.pal_target ?? null), joined_at: null, created_at: creado },
    );
    avisar(input.pal_id, userId, 'invited', reto.id);
    emitDataChange();
    return conGente(reto);
  },

  async respondToInvitation(userId, challengeId, accept) {
    await delay(100);
    cambiarEstado(userId, challengeId, accept ? 'active' : 'declined');
    if (accept) avisarAlPal(challengeId, userId, 'accepted');
    emitDataChange();
  },

  async setMyStatus(userId, challengeId, status) {
    await delay(100);
    cambiarEstado(userId, challengeId, status);
    if (status === 'left') avisarAlPal(challengeId, userId, 'left');
    emitDataChange();
  },

  async setMyTarget(userId, challengeId, target) {
    await delay(80);
    const fila = participants.find((p) => p.challenge_id === challengeId && p.user_id === userId);
    if (!fila) throw new AuthUiError(t().errors.togetherGone);
    fila.target = target;
    emitDataChange();
  },

  async endChallenge(userId, challengeId) {
    await delay(100);
    const reto = retoDe(challengeId);
    if (reto.created_by !== userId) throw new AuthUiError(t().errors.noPermission);
    if (reto.status === 'ended') return;
    reto.status = 'ended';
    reto.ended_at = ahora();
    avisarAlPal(challengeId, userId, 'ended');
    emitDataChange();
  },

  async cancelChallenge(userId, challengeId) {
    await delay(100);
    const reto = retoDe(challengeId);
    const palEntro = participants.some((p) => p.challenge_id === challengeId && p.user_id !== reto.created_by && p.joined_at);
    if (reto.created_by !== userId || palEntro) throw new AuthUiError(t().errors.togetherStatus);
    for (const lista of [participants, pauses, checkins] as { challenge_id: string }[][]) {
      for (let i = lista.length - 1; i >= 0; i -= 1) if (lista[i].challenge_id === challengeId) lista.splice(i, 1);
    }
    challenges.splice(challenges.indexOf(reto), 1);
    emitDataChange();
  },

  async listCheckins(userId, challengeIds) {
    await delay(80);
    const visibles = challengeIds.filter((id) => esMiembro(userId, id));
    return checkins.filter((c) => visibles.includes(c.challenge_id)).map((c) => ({ ...c }));
  },

  async saveCheckins(userId, inputs) {
    await delay(100);
    for (const i of inputs) {
      if (!puedeRegistrar(userId, i.challenge_id, i.day)) throw new AuthUiError(t().errors.togetherClosedDay);
      const otro = checkins.find((c) => c.challenge_id === i.challenge_id && c.source_id === i.source_id);
      if (otro && otro.user_id !== userId) throw new AuthUiError(t().errors.alreadyExists);
    }
    const guardados = inputs.map((i) => {
      const existente = checkins.find((c) => c.challenge_id === i.challenge_id && c.source_id === i.source_id);
      const datos = {
        day: i.day,
        activity_type: i.activity_type,
        minutes: i.minutes ?? null,
        reps: i.reps ?? null,
        note: i.note?.trim() || null,
        source: i.source,
      };
      if (existente) {
        Object.assign(existente, datos, { updated_at: ahora() });
        return { ...existente };
      }
      const nuevo: ChallengeCheckin = {
        id: nextId('chk'),
        challenge_id: i.challenge_id,
        user_id: userId,
        source_id: i.source_id,
        created_at: ahora(),
        updated_at: ahora(),
        ...datos,
      };
      checkins.push(nuevo);
      revisarMetaSemanal(nuevo);
      return { ...nuevo };
    });
    emitDataChange();
    return guardados;
  },

  async deleteCheckin(userId, checkinId) {
    await delay(80);
    const i = checkins.findIndex((c) => c.id === checkinId);
    if (i < 0) return;
    const c = checkins[i];
    if (c.user_id !== userId || !puedeRegistrar(userId, c.challenge_id, c.day)) throw new AuthUiError(t().errors.togetherClosedDay);
    checkins.splice(i, 1);
    for (let r = reactions.length - 1; r >= 0; r -= 1) if (reactions[r].checkin_id === checkinId) reactions.splice(r, 1);
    // Como `on delete set null` en la base: la casilla que respaldaba se desmarca.
    for (const q of squares) if (q.checkin_id === checkinId) Object.assign(q, { checkin_id: null, marked_by: null, marked_at: null });
    emitDataChange();
  },

  async listReactions(userId, checkinIds) {
    await delay(60);
    return reactions
      .filter((r) => checkinIds.includes(r.checkin_id))
      .filter((r) => {
        const c = checkins.find((x) => x.id === r.checkin_id);
        return !!c && esMiembro(userId, c.challenge_id);
      })
      .map((r) => ({ ...r }));
  },

  async setReaction(userId, checkinId, reaction) {
    await delay(60);
    const c = checkins.find((x) => x.id === checkinId);
    if (!c || !esMiembro(userId, c.challenge_id) || c.user_id === userId) throw new AuthUiError(t().errors.noPermission);
    const i = reactions.findIndex((r) => r.checkin_id === checkinId && r.user_id === userId);
    // Quitarla siempre se puede (como la política de borrado); poner o cambiar, solo mientras se juega.
    if (reaction !== null && !puedeAnimar(userId, c.challenge_id)) throw new AuthUiError(t().errors.togetherCheerClosed);
    if (reaction === null) {
      if (i >= 0) reactions.splice(i, 1);
    } else if (i >= 0) {
      reactions[i] = { ...reactions[i], reaction };
    } else {
      reactions.push({ checkin_id: checkinId, user_id: userId, reaction, created_at: ahora() });
    }
    // Como `together_notify_reaction`: un aviso por persona y check-in; cambiar de reacción solo lo actualiza.
    if (reaction !== null) {
      const aviso = avisos.find((a) => a.kind === 'reaction' && a.actor_id === userId && a.checkin_id === checkinId && a.recipient_id === c.user_id);
      if (aviso) aviso.payload = { reaction };
      else avisar(c.user_id, userId, 'reaction', c.challenge_id, { checkinId, payload: { reaction } });
    }
    emitDataChange();
  },

  async listNudges(userId, challengeIds) {
    await delay(60);
    const desde = addDays(new Date(), -2).toISOString();
    return nudges
      .filter((n) => n.sender_id === userId && challengeIds.includes(n.challenge_id) && n.created_at >= desde)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((n) => ({ ...n }));
  },

  async sendNudge(userId, challengeId, recipientId, phrase) {
    await delay(80);
    const pal = participants.find((p) => p.challenge_id === challengeId && p.user_id === recipientId);
    if (recipientId === userId || !puedeAnimar(userId, challengeId) || pal?.status !== 'active') {
      throw new AuthUiError(t().errors.togetherCheerClosed);
    }
    if (empujoncitosDeHoy(nudges, challengeId, userId, toDayKey(new Date())) >= TOPE_DE_EMPUJONCITOS) throw new AuthUiError(t().errors.togetherNudgeLimit);
    const nuevo: ChallengeNudge = { id: nextId('empujon'), challenge_id: challengeId, sender_id: userId, recipient_id: recipientId, phrase, created_at: ahora() };
    nudges.push(nuevo);
    avisar(recipientId, userId, 'nudge', challengeId, { payload: { phrase } });
    emitDataChange();
    return { ...nuevo };
  },

  async listMissionSwaps(userId, challengeIds) {
    await delay(60);
    return swaps.filter((s) => challengeIds.includes(s.challenge_id) && esMiembro(userId, s.challenge_id)).map((s) => ({ ...s }));
  },

  async swapMission(userId, challengeId, day) {
    await delay(80);
    if (retoDe(challengeId).game !== 'mission' || !puedeRegistrar(userId, challengeId, day)) throw new AuthUiError(t().errors.togetherClosedDay);
    if (swaps.some((s) => s.challenge_id === challengeId && s.day === day)) throw new AuthUiError(t().errors.togetherMissionSwapped);
    const nuevo: MissionSwap = { challenge_id: challengeId, day, swapped_by: userId, created_at: ahora() };
    swaps.push(nuevo);
    emitDataChange();
    return { ...nuevo };
  },

  async listBingoBoards(userId, challengeIds) {
    await delay(60);
    return boards.filter((b) => challengeIds.includes(b.challenge_id) && esMiembro(userId, b.challenge_id)).map(conCasillas);
  },

  async createBingoBoard(userId, challengeId, shared, activities) {
    await delay(100);
    const reto = retoDe(challengeId);
    if (!puedoJugarBingo(userId, challengeId) || reto.bingo_shared !== shared) throw new AuthUiError(t().errors.noPermission);
    const owner = shared ? null : userId;
    if (boards.some((b) => b.challenge_id === challengeId && b.owner_id === owner)) throw new AuthUiError(t().errors.alreadyExists);
    const lado = reto.bingo_size ?? 0;
    const centro = lado % 2 === 1 ? (lado * lado - 1) / 2 : -1;
    if (activities.length !== lado * lado || activities.some((a, i) => (a === null) !== (i === centro))) throw new AuthUiError(t().errors.bingoRules);
    const b = { id: nextId('bingo'), challenge_id: challengeId, owner_id: owner, created_by: userId, started_at: null, created_at: ahora() };
    boards.push(b);
    activities.forEach((activity_id, position) =>
      squares.push({ id: nextId('casilla'), board_id: b.id, position, activity_id, checkin_id: null, marked_by: null, marked_at: null }),
    );
    emitDataChange();
    return conCasillas(b);
  },

  async deleteBingoBoard(userId, boardId) {
    await delay(60);
    const b = puedoMover(userId, boardId);
    if (b.started_at) throw new AuthUiError(t().errors.bingoStarted);
    boards.splice(boards.indexOf(b), 1);
    for (let i = squares.length - 1; i >= 0; i -= 1) if (squares[i].board_id === boardId) squares.splice(i, 1);
    emitDataChange();
  },

  async setBingoSquare(userId, squareId, activityId) {
    await delay(60);
    const q = squares.find((x) => x.id === squareId);
    if (!q) throw new AuthUiError(t().errors.togetherGone);
    const b = puedoMover(userId, q.board_id);
    if (q.activity_id === null) throw new AuthUiError(t().errors.bingoRules);
    if (b.started_at) throw new AuthUiError(t().errors.bingoStarted);
    q.activity_id = activityId;
    emitDataChange();
  },

  async markBingoSquare(userId, squareId, checkinId) {
    await delay(60);
    const q = squares.find((x) => x.id === squareId);
    if (!q) throw new AuthUiError(t().errors.togetherGone);
    const b = puedoMover(userId, q.board_id);
    if (q.activity_id === null || (q.checkin_id && q.marked_by !== userId)) throw new AuthUiError(t().errors.bingoRules);
    if (checkinId === null) {
      Object.assign(q, { checkin_id: null, marked_by: null, marked_at: null });
    } else {
      const c = checkins.find((x) => x.id === checkinId);
      if (!c || c.user_id !== userId || c.challenge_id !== b.challenge_id) throw new AuthUiError(t().errors.bingoCheckin);
      if (squares.some((x) => x.board_id === b.id && x.checkin_id === checkinId && x.id !== q.id)) throw new AuthUiError(t().errors.alreadyExists);
      const reto = retoDe(b.challenge_id);
      const lado = reto.bingo_size;
      const regla = reto.bingo_win;
      const faltaban = lado && regla ? estadoBingo(conCasillas(b), lado, regla).faltan : 1;
      Object.assign(q, { checkin_id: checkinId, marked_by: userId, marked_at: ahora() });
      if (!b.started_at) b.started_at = ahora();
      // Como `together_notify_bingo`: la marca que completa avisa al pal; en el compartido, también a mí.
      if (lado && regla && faltaban > 0 && estadoBingo(conCasillas(b), lado, regla).faltan === 0) {
        const compartido = b.owner_id === null;
        const extra = { checkinId, payload: { board: b.id, shared: compartido } };
        avisarAlPal(reto.id, userId, 'bingo_won', extra);
        if (compartido) avisar(userId, null, 'bingo_won', reto.id, extra);
      }
    }
    emitDataChange();
  },

  async listNotifications(userId) {
    await delay(60);
    return avisos
      .filter((a) => a.recipient_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 100)
      .map((a) => ({ ...a, payload: { ...a.payload } }));
  },

  async markNotificationsRead(userId, ids) {
    await delay(40);
    const cuando = ahora();
    let cambio = false;
    for (const a of avisos) {
      if (a.recipient_id === userId && !a.read_at && ids.includes(a.id)) {
        a.read_at = cuando;
        cambio = true;
      }
    }
    if (cambio) emitDataChange();
  },

  async getTogetherSettings(userId) {
    await delay(40);
    return copiaDeAjustes(ajustesDe.get(userId) ?? ajustesDeOmision());
  },

  async saveTogetherSettings(userId, cambios) {
    await delay(60);
    const nuevos = { ...(ajustesDe.get(userId) ?? ajustesDeOmision()), ...cambios };
    if (!HORA.test(nuevos.quiet_start) || !HORA.test(nuevos.quiet_end)) throw new AuthUiError(t().errors.togetherRules);
    ajustesDe.set(userId, copiaDeAjustes(nuevos));
    emitDataChange();
    return copiaDeAjustes(nuevos);
  },

  async registerPushToken(userId, token, platform, locale) {
    await delay(40);
    telefonos.set(token, { userId, platform, locale });
  },

  async unregisterPushToken(userId, token) {
    await delay(40);
    if (telefonos.get(token)?.userId === userId) telefonos.delete(token);
  },
};
