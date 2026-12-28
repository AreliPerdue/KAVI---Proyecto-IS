import { ACTIVIDADES_DE_MISION, type ActividadSegura } from '@/constants/together-activities';
import { uuidFrom } from '@/lib/gym/ids';
import type { ChallengeCheckin, MissionSwap } from '@/types/domain';

/**
 * Misión del día (spec 14, RF-TG21). La misión sale de una fórmula fija con el reto y el día, así que los dos ven la
 * misma sin guardarla; si alguien la cambió ese día, se toma otra distinta, también fija. Nada de esto castiga: no
 * hacerla no cuenta en contra.
 */

/** FNV-1a de 32 bits: reparte parejo y da siempre lo mismo para el mismo texto. */
function hash(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** La misión de ese día en ese reto; con `cambiada`, otra distinta de la original. */
export function misionDelDia(challengeId: string, day: string, cambiada: boolean, lista: readonly ActividadSegura[] = ACTIVIDADES_DE_MISION): ActividadSegura {
  const original = hash(`${challengeId}|${day}`) % lista.length;
  if (!cambiada || lista.length < 2) return lista[original];
  // Se elige entre las demás y se salta la original, así nunca "cambia" a la misma.
  const otra = hash(`${challengeId}|${day}|cambio`) % (lista.length - 1);
  return lista[otra >= original ? otra + 1 : otra];
}

export function cambioDelDia(swaps: readonly MissionSwap[], challengeId: string, day: string): MissionSwap | null {
  return swaps.find((s) => s.challenge_id === challengeId && s.day === day) ?? null;
}

/**
 * Id del "la hice" de una persona: uno por reto, día y persona. Hace que marcarla dos veces no cuente doble
 * (RF-TG12) y deja saber si ya está hecha buscando ese id entre los check-ins.
 */
export function idDeMision(challengeId: string, day: string, userId: string): string {
  return uuidFrom(`mision|${challengeId}|${day}|${userId}`);
}

export function misionHecha(checkins: readonly ChallengeCheckin[], challengeId: string, day: string, userId: string): boolean {
  const id = idDeMision(challengeId, day, userId);
  return checkins.some((c) => c.challenge_id === challengeId && c.user_id === userId && c.source_id === id);
}
