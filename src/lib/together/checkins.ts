import { addDays } from 'date-fns';

import { fromDayKey, toDayKey } from '@/lib/dates';
import { segmentReps } from '@/lib/gym/volume';
import type { WorkoutDetail } from '@/services/contracts';
import type { ChallengeCheckin, ChallengeWithPeople, CheckinInput, Workout } from '@/types/domain';

/**
 * Lo que cuenta en un reto (spec 14, RF-TG9 – RF-TG13). Funciones puras: la pantalla y la sincronización con el
 * Gym Tracker solo deciden cuándo llamarlas.
 */

/** Se registra o corrige hasta el día siguiente (RF-TG13): hoy y ayer, en el calendario de cada quien. */
export function diaAbierto(day: string, hoy: string): boolean {
  return day === hoy || day === toDayKey(addDays(fromDayKey(hoy), -1));
}

/** Retos donde lo de `day` cuenta para mí: activos, conmigo jugando (no en pausa) y dentro de sus fechas. */
export function retosDondeCuenta(retos: readonly ChallengeWithPeople[], userId: string, day: string): ChallengeWithPeople[] {
  return retos.filter((r) => {
    const yo = r.participants.find((p) => p.user_id === userId);
    if (r.status !== 'active' || yo?.status !== 'active') return false;
    return day >= r.starts_on && (!r.ends_on || day <= r.ends_on);
  });
}

/** Minutos de una sesión: de inicio a fin si se cronometró (v2), o la suma anotada de sus ejercicios. */
export function minutosDeEntreno(w: Pick<Workout, 'performed_at' | 'ended_at' | 'duration_minutes'>): number | null {
  if (w.ended_at) {
    const min = Math.round((new Date(w.ended_at).getTime() - new Date(w.performed_at).getTime()) / 60_000);
    if (min > 0) return min;
  }
  return w.duration_minutes;
}

/** Repeticiones hechas (series completas, sin calentamiento) de los ejercicios que suman; sin lista, todas. */
export function repsDeEntreno(w: WorkoutDetail, exerciseIds: readonly string[]): number {
  let total = 0;
  for (const e of w.exercises) {
    if (exerciseIds.length > 0 && !(e.exercise_id && exerciseIds.includes(e.exercise_id))) continue;
    for (const s of e.workout_sets) {
      if (!s.completed_at || s.set_type === 'warmup') continue;
      for (const seg of s.segments) total += segmentReps(seg);
    }
  }
  return total;
}

/**
 * Los check-ins que pide un entreno terminado (RF-TG9, RF-TG12): uno por reto donde cuenta, con `source_id` = el
 * id del entreno para que nunca sume dos veces en el mismo reto. Solo lleva el resumen (RF-TG11): día, tipo,
 * minutos y las repeticiones si el reto las suma; jamás series, pesos ni notas del entreno.
 */
export function checkinsDeEntreno(w: WorkoutDetail, retos: readonly ChallengeWithPeople[], userId: string, hoy: string): CheckinInput[] {
  if (w.status !== 'completed') return [];
  const day = toDayKey(new Date(w.performed_at));
  if (!diaAbierto(day, hoy)) return [];
  const minutos = minutosDeEntreno(w);
  return retosDondeCuenta(retos, userId, day).map((r) => ({
    challenge_id: r.id,
    day,
    activity_type: 'gym',
    minutes: minutos,
    reps: r.unit === 'reps' ? repsDeEntreno(w, r.exercise_ids) : null,
    source: 'kavi' as const,
    source_id: w.id,
  }));
}

export type Movimiento = { tipo: string; minutos: number; reps?: number | null; nota?: string | null; day: string };

/** Un "Me moví" en todos los retos donde cuenta ese día, con un solo `source_id` compartido (RF-TG10, RF-TG12). */
export function checkinsDeMovimiento(m: Movimiento, retos: readonly ChallengeWithPeople[], userId: string, sourceId: string): CheckinInput[] {
  return retosDondeCuenta(retos, userId, m.day).map((r) => ({
    challenge_id: r.id,
    day: m.day,
    activity_type: m.tipo,
    minutes: m.minutos,
    reps: r.unit === 'reps' ? (m.reps ?? null) : null,
    note: m.nota?.trim() || null,
    source: 'manual' as const,
    source_id: sourceId,
  }));
}

export type PlanDeEntrenos = { guardar: CheckinInput[]; borrar: string[] };

/**
 * Pone al día los check-ins que vienen del Gym Tracker en los días abiertos. Crea los que faltan, corrige los que
 * cambiaron (minutos o repeticiones, porque la sesión se editó) conservando la nota que les haya puesto la persona,
 * y quita los de entrenos que ya no están terminados o se borraron. Fuera de los días abiertos no toca nada: el día
 * ya cerró para el reto (RF-TG13). `entrenos` son las sesiones de la persona de hoy y ayer.
 */
export function planDeEntrenos(
  entrenos: readonly WorkoutDetail[],
  retos: readonly ChallengeWithPeople[],
  existentes: readonly ChallengeCheckin[],
  userId: string,
  hoy: string,
): PlanDeEntrenos {
  const mios = existentes.filter((c) => c.user_id === userId && c.source === 'kavi');
  const clave = (challengeId: string, sourceId: string) => `${challengeId}|${sourceId}`;
  const previo = new Map(mios.map((c) => [clave(c.challenge_id, c.source_id), c]));
  const deseados = new Set<string>();
  const guardar: CheckinInput[] = [];

  for (const w of entrenos) {
    for (const input of checkinsDeEntreno(w, retos, userId, hoy)) {
      const k = clave(input.challenge_id, input.source_id);
      deseados.add(k);
      const antes = previo.get(k);
      if (antes && antes.day === input.day && antes.minutes === (input.minutes ?? null) && antes.reps === (input.reps ?? null)) continue;
      guardar.push({ ...input, note: antes?.note ?? null });
    }
  }
  const borrar = mios
    .filter((c) => diaAbierto(c.day, hoy) && !deseados.has(clave(c.challenge_id, c.source_id)))
    .filter((c) => retosDondeCuenta(retos, userId, c.day).some((r) => r.id === c.challenge_id))
    .map((c) => c.id);
  return { guardar, borrar };
}
