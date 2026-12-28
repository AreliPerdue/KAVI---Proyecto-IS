/**
 * Reacciones y empujoncitos de Fitness Together (spec 14, RF-TG23, RF-TG24). Sin React: las mismas reglas que la
 * base (`can_cheer`, `can_nudge`, `challenge_nudge_limit`) para que la pantalla explique antes de intentar.
 */
import { toDayKey } from '@/lib/dates';
import type { ChallengeNudge, ChallengeParticipant, ChallengeWithPeople, CheckinReaction, CheckinReactionKind, NudgePhrase } from '@/types/domain';

/** Máximo de empujoncitos por persona, reto y día. */
export const TOPE_DE_EMPUJONCITOS = 3;

export const REACCIONES: readonly CheckinReactionKind[] = ['bien', 'orgullo', 'vamos', 'choca'];
export const FRASES: readonly NudgePhrase[] = ['tu_puedes', 'movimiento', 'racha'];

export function esReaccion(valor: unknown): valor is CheckinReactionKind {
  return typeof valor === 'string' && (REACCIONES as readonly string[]).includes(valor);
}

export function esFrase(valor: unknown): valor is NudgePhrase {
  return typeof valor === 'string' && (FRASES as readonly string[]).includes(valor);
}

/** ¿Sigo jugando este reto? Activa o en pausa, con el reto activo. Así puedo reaccionar y mandar ánimo. */
export function sigoJugando(reto: ChallengeWithPeople, yo: string): boolean {
  const mio = reto.participants.find((p) => p.user_id === yo);
  return reto.status === 'active' && (mio?.status === 'active' || mio?.status === 'paused');
}

/** El pal al que le puedo mandar ánimo: activo (a quien se tomó una pausa no se le presiona). */
export function palParaAnimar(reto: ChallengeWithPeople, yo: string): ChallengeParticipant | null {
  if (!sigoJugando(reto, yo)) return null;
  return reto.participants.find((p) => p.user_id !== yo && p.status === 'active') ?? null;
}

/** Cuántos empujoncitos mandé hoy (mi día local) en ese reto. */
export function empujoncitosDeHoy(nudges: readonly ChallengeNudge[], challengeId: string, yo: string, hoy: string): number {
  return nudges.filter((n) => n.challenge_id === challengeId && n.sender_id === yo && toDayKey(new Date(n.created_at)) === hoy).length;
}

export function quedanHoy(nudges: readonly ChallengeNudge[], challengeId: string, yo: string, hoy: string): number {
  return Math.max(0, TOPE_DE_EMPUJONCITOS - empujoncitosDeHoy(nudges, challengeId, yo, hoy));
}

/** Las reacciones agrupadas por check-in, para no buscarlas en cada fila. */
export function reaccionesPorCheckin(reacciones: readonly CheckinReaction[]): Map<string, CheckinReaction[]> {
  const mapa = new Map<string, CheckinReaction[]>();
  for (const r of reacciones) {
    const lista = mapa.get(r.checkin_id);
    if (lista) lista.push(r);
    else mapa.set(r.checkin_id, [r]);
  }
  return mapa;
}
