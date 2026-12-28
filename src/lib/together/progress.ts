import { addDays, addWeeks, format } from 'date-fns';

import { fromDayKey, toDayKey } from '@/lib/dates';
import { weekKey } from '@/lib/gym/streak';
import type { ChallengeCheckin, ChallengeParticipant, ChallengeUnit, ChallengeWithPeople } from '@/types/domain';

/**
 * Cálculos de Fitness Together (spec 14, RF-TG6, RF-TG13 – RF-TG16). Todo sale de los check-ins: nada de esto se
 * guarda. Las fechas son claves de día locales (`yyyy-MM-dd`) tal como las guardó cada quien en su zona, así que la
 * semana de cada persona es lunes a domingo de **su** calendario sin convertir zonas.
 */

/** Cuánto vale un conjunto de check-ins en la unidad del reto. */
export function valorEn(unit: ChallengeUnit, checkins: readonly ChallengeCheckin[]): number {
  switch (unit) {
    case 'days':
      return new Set(checkins.map((c) => c.day)).size;
    case 'workouts':
      return checkins.length;
    case 'minutes':
      return checkins.reduce((s, c) => s + (c.minutes ?? 0), 0);
    case 'reps':
      return checkins.reduce((s, c) => s + (c.reps ?? 0), 0);
  }
}

/** Quien llegó a entrar (aceptó o creó). Los invitados y quien rechazó no cuentan. */
export function quienesJuegan(reto: ChallengeWithPeople): ChallengeParticipant[] {
  return reto.participants.filter((p) => p.joined_at && p.status !== 'declined');
}

function enSemana(semana: string, c: ChallengeCheckin): boolean {
  return weekKey(fromDayKey(c.day)) === semana;
}

/** Último día que cuenta: el fin del reto, el día que se terminó, u hoy. */
function ultimoDia(reto: ChallengeWithPeople, hoy: string): string {
  const candidatos = [hoy];
  if (reto.ends_on) candidatos.push(reto.ends_on);
  if (reto.ended_at) candidatos.push(toDayKey(new Date(reto.ended_at)));
  return candidatos.sort()[0];
}

/** Primer día que cuenta para la racha juntos: cuando ya estaban los dos. */
function primerDiaJuntos(reto: ChallengeWithPeople): string {
  const unidos = quienesJuegan(reto).map((p) => toDayKey(new Date(p.joined_at as string)));
  return [reto.starts_on, ...unidos].sort().at(-1) as string;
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
export function semanasEntre(desde: string, hasta: string): string[] {
  if (hasta < desde) return [];
  const fin = weekKey(fromDayKey(hasta));
  const semanas: string[] = [];
  for (let s = weekKey(fromDayKey(desde)); s <= fin; s = format(addWeeks(fromDayKey(s), 1), 'yyyy-MM-dd')) semanas.push(s);
  return semanas;
}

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

export type EstadoSemana = 'cumplida' | 'gracia' | 'rota' | 'pausa' | 'parcial' | 'en_curso';

export type RachaJuntos = {
  /** Semanas seguidas que lleva. */
  actual: number;
  mejor: number;
  semanas: { semana: string; estado: EstadoSemana }[];
};

/** ¿Alguna pausa toca esa semana? Entonces se congela: no suma ni rompe (RF-TG8). */
function semanaPausada(reto: ChallengeWithPeople, semana: string): boolean {
  const inicio = semana;
  const fin = toDayKey(addDays(fromDayKey(semana), 6));
  return reto.pauses.some((p) => {
    const desde = toDayKey(new Date(p.from_at));
    const hasta = p.to_at ? toDayKey(new Date(p.to_at)) : '9999-12-31';
    return desde <= fin && hasta >= inicio;
  });
}

/** ¿Cumplieron esa semana? Juntos: la suma llega a la meta compartida. Metas personales: las dos personas. */
function semanaCumplida(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], semana: string, jugadores: ChallengeParticipant[]): boolean {
  const deLaSemana = checkins.filter((c) => c.challenge_id === reto.id && enSemana(semana, c));
  if (reto.mode === 'together') {
    const total = jugadores.reduce((s, p) => s + valorEn(reto.unit, deLaSemana.filter((c) => c.user_id === p.user_id)), 0);
    return total >= (reto.shared_target ?? Infinity);
  }
  return jugadores.every((p) => p.target !== null && valorEn(reto.unit, deLaSemana.filter((c) => c.user_id === p.user_id)) >= p.target);
}

/**
 * Racha juntos por semanas (RF-TG14 – RF-TG16). Una semana suma cuando cumplieron; la semana en curso solo suma si
 * ya cumplieron (si no, todavía no rompe). Una semana con pausa se congela. Las semanas incompletas del principio o
 * del final suman si cumplen y no rompen si no. La primera semana fallida de cada mes usa la gracia y la racha sigue;
 * sin gracia vuelve a cero, pero la mejor racha queda. Solo aplica a metas semanales.
 */
export function rachaJuntos(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): RachaJuntos | null {
  if (reto.cadence !== 'week') return null;
  const jugadores = quienesJuegan(reto);
  if (jugadores.length < 2) return { actual: 0, mejor: 0, semanas: [] };
  const desde = primerDiaJuntos(reto);
  const hasta = ultimoDia(reto, hoy);
  const semanaDeHoy = weekKey(fromDayKey(hoy));
  const graciaPorMes = new Set<string>();
  let actual = 0;
  let mejor = 0;
  const semanas: RachaJuntos['semanas'] = [];
  for (const semana of semanasEntre(desde, hasta)) {
    const domingo = toDayKey(addDays(fromDayKey(semana), 6));
    const incompleta = semana < desde || domingo > hasta;
    const cumplida = semanaCumplida(reto, checkins, semana, jugadores);
    let estado: EstadoSemana;
    if (cumplida) {
      estado = 'cumplida';
      actual += 1;
    } else if (semanaPausada(reto, semana)) {
      estado = 'pausa';
    } else if (semana === semanaDeHoy && domingo >= hoy) {
      estado = 'en_curso';
    } else if (incompleta) {
      estado = 'parcial';
    } else if (!graciaPorMes.has(semana.slice(0, 7))) {
      graciaPorMes.add(semana.slice(0, 7));
      estado = 'gracia';
    } else {
      estado = 'rota';
      actual = 0;
    }
    mejor = Math.max(mejor, actual);
    semanas.push({ semana, estado });
  }
  return { actual, mejor, semanas };
}
