/**
 * Fitness Together en memoria (spec 14, T413). Mismo contrato y mismas reglas que la base: solo contactos, retos de
 * dos, cambios de estado válidos, días cerrados para registrar, una vez por entreno y reacciones solo a lo del pal.
 * Trae un reto con Ana ya andando y una invitación de Pedro para recorrer la pantalla sin backend.
 */
import { addDays, startOfWeek, subWeeks } from 'date-fns';

import { t } from '@/i18n';
import { AuthUiError } from '@/lib/auth-errors';
import { toDayKey } from '@/lib/dates';
import type { TogetherApi } from '@/services/contracts';
import { DEMO_CONTACTS, DEMO_USER, delay, demoState, emitDataChange, nextId } from '@/services/demo/store';
import type {
  Challenge,
  ChallengeCheckin,
  ChallengeParticipant,
  ChallengePause,
  ChallengeWithPeople,
  CheckinReaction,
  MissionSwap,
  ParticipantStatus,
} from '@/types/domain';

const challenges: Challenge[] = [];
const participants: ChallengeParticipant[] = [];
const pauses: ChallengePause[] = [];
const checkins: ChallengeCheckin[] = [];
const reactions: CheckinReaction[] = [];
const swaps: MissionSwap[] = [];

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
    status: 'active',
    ended_at: null,
    created_at: ahora(),
  });
  participants.push(
    { challenge_id: 'reto-pedro', user_id: DEMO_CONTACTS.pedro.id, role: 'owner', status: 'active', target: null, joined_at: ahora(), created_at: ahora() },
    { challenge_id: 'reto-pedro', user_id: DEMO_USER.id, role: 'member', status: 'invited', target: null, joined_at: null, created_at: ahora() },
  );
}

sembrar();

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
      status: 'active',
      ended_at: null,
      created_at: creado,
    };
    challenges.push(reto);
    participants.push(
      { challenge_id: reto.id, user_id: userId, role: 'owner', status: 'active', target: juntos ? null : (input.my_target ?? null), joined_at: creado, created_at: creado },
      { challenge_id: reto.id, user_id: input.pal_id, role: 'member', status: 'invited', target: juntos ? null : (input.pal_target ?? null), joined_at: null, created_at: creado },
    );
    emitDataChange();
    return conGente(reto);
  },

  async respondToInvitation(userId, challengeId, accept) {
    await delay(100);
    cambiarEstado(userId, challengeId, accept ? 'active' : 'declined');
    emitDataChange();
  },

  async setMyStatus(userId, challengeId, status) {
    await delay(100);
    cambiarEstado(userId, challengeId, status);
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
    if (reaction === null) {
      if (i >= 0) reactions.splice(i, 1);
    } else if (i >= 0) {
      reactions[i] = { ...reactions[i], reaction };
    } else {
      reactions.push({ checkin_id: checkinId, user_id: userId, reaction, created_at: ahora() });
    }
    emitDataChange();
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
};
