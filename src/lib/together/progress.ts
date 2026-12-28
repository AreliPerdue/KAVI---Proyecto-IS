import { fromDayKey, toDayKey } from '@/lib/dates';
import { weekKey } from '@/lib/gym/streak';
import type { ChallengeCheckin, ChallengeWithPeople } from '@/types/domain';

import * as nucleo from '../../../supabase/functions/_shared/together-streak';
import { quienesJuegan, valorEn } from '../../../supabase/functions/_shared/together-streak';

/**
 * Cálculos de Fitness Together (spec 14, RF-TG6, RF-TG13 – RF-TG16). Todo sale de los check-ins: nada de esto se
 * guarda. Las fechas son claves de día locales (`yyyy-MM-dd`) tal como las guardó cada quien en su zona, así que la
 * semana de cada persona es lunes a domingo de **su** calendario sin convertir zonas.
 */

export { diasJuntos, quienesJuegan, valorEn } from '../../../supabase/functions/_shared/together-streak';

/** Un instante (cuándo entró alguien, una pausa) como día de este dispositivo. */
const diaLocal = (iso: string) => toDayKey(new Date(iso));

function enSemana(semana: string, c: ChallengeCheckin): boolean {
  return weekKey(fromDayKey(c.day)) === semana;
}

function ultimoDia(reto: ChallengeWithPeople, hoy: string): string {
  return nucleo.ultimoDia(reto, hoy, diaLocal);
}

export type Avance = {
  /** Lo hecho en el periodo (la semana actual o todo el reto). */
  valor: number;
  meta: number | null;
  /** 0 – 1, tope en 1. `null` sin meta. */
  fraccion: number | null;
};

function avance(valor: number, meta: number | null): Avance {
  return { valor, meta, fraccion: meta && meta > 0 ? Math.min(1, valor / meta) : null };
}

/** Avance de una persona en el periodo vigente: la semana de `hoy` o el reto completo si la meta es total. */
export function avanceDe(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], userId: string, hoy: string): Avance {
  const meta = reto.participants.find((p) => p.user_id === userId)?.target ?? null;
  const mios = checkins.filter((c) => c.challenge_id === reto.id && c.user_id === userId);
  const periodo = reto.cadence === 'week' ? mios.filter((c) => enSemana(weekKey(fromDayKey(hoy)), c)) : mios;
  return avance(valorEn(reto.unit, periodo), meta);
}

export type Medidor = {
  total: number;
  meta: number;
  fraccion: number;
  /** Lo que puso cada quien, en el orden de los participantes. */
  aportes: { user_id: string; valor: number }[];
};

/** El Medidor compartido del modo Juntos (RF-TG20). En retos semanales, solo la semana de `hoy`. */
export function medidor(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): Medidor | null {
  if (reto.mode !== 'together' || !reto.shared_target) return null;
  const semana = weekKey(fromDayKey(hoy));
  const delReto = checkins.filter((c) => c.challenge_id === reto.id && (reto.cadence === 'total' || enSemana(semana, c)));
  const aportes = quienesJuegan(reto).map((p) => ({
    user_id: p.user_id,
    valor: valorEn(
      reto.unit,
      delReto.filter((c) => c.user_id === p.user_id),
    ),
  }));
  // Los días se cuentan por persona: dos personas el mismo día son dos días de movimiento.
  const total = aportes.reduce((s, a) => s + a.valor, 0);
  return { total, meta: reto.shared_target, fraccion: Math.min(1, total / reto.shared_target), aportes };
}

/** Lunes de cada semana entre dos días, ambos incluidos. */
export const semanasEntre = nucleo.semanasEntre;

export type MarcadorVs = { user_id: string; puntos: number }[];

/**
 * VS por porcentaje de la meta propia (RF-TG6): cada semana vale hasta 100 % y el puntaje es el promedio de las
 * semanas jugadas (la actual incluida). Con meta total, el porcentaje de esa meta. Hacer más que la meta no da
 * ventaja: así compiten parejo niveles distintos.
 */
export function marcadorVs(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): MarcadorVs | null {
  if (!reto.vs) return null;
  const semanas = reto.cadence === 'week' ? semanasEntre(reto.starts_on, ultimoDia(reto, hoy)) : [];
  return quienesJuegan(reto).map((p) => {
    const mios = checkins.filter((c) => c.challenge_id === reto.id && c.user_id === p.user_id);
    const meta = p.target ?? 0;
    if (meta <= 0) return { user_id: p.user_id, puntos: 0 };
    if (reto.cadence === 'total') return { user_id: p.user_id, puntos: Math.min(1, valorEn(reto.unit, mios) / meta) };
    if (semanas.length === 0) return { user_id: p.user_id, puntos: 0 };
    const suma = semanas.reduce((s, sem) => s + Math.min(1, valorEn(reto.unit, mios.filter((c) => enSemana(sem, c))) / meta), 0);
    return { user_id: p.user_id, puntos: suma / semanas.length };
  });
}

export type EstadoSemana = nucleo.EstadoSemana;

export type RachaJuntos = nucleo.Racha;

/** Racha juntos por semanas (RF-TG14 – RF-TG16); el cálculo vive en el núcleo compartido con el servidor. */
export function rachaJuntos(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): RachaJuntos | null {
  return nucleo.rachaJuntos(reto, checkins, hoy, diaLocal);
}
