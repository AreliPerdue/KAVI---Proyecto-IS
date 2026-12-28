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

// ── Cómo se ve el avance (RF-TG32 – RF-TG37) ──

export type DiaEnCirculo = {
  dia: string;
  /** `hecho`: hay registro; `pausa`: en pausa ese día; `fuera`: antes de empezar o después de terminar el reto. */
  estado: 'hecho' | 'pausa' | 'vacio' | 'fuera';
  hoy: boolean;
  futuro: boolean;
};

/** Días en pausa de una persona: de su `from_at` a su `to_at` (o hasta hoy si sigue en pausa). */
function enPausa(reto: ChallengeWithPeople, userId: string, dia: string): boolean {
  return reto.pauses.some((p) => p.user_id === userId && diaLocal(p.from_at) <= dia && (p.to_at === null || diaLocal(p.to_at) >= dia));
}

/** La semana de `hoy` (lunes a domingo) de una persona, para los círculos (RF-TG32). Un día vacío no es un regaño. */
export function semanaEnCirculos(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], userId: string, hoy: string): DiaEnCirculo[] {
  const lunes = nucleo.lunesDe(hoy);
  const fin = reto.ends_on ?? (reto.ended_at ? diaLocal(reto.ended_at) : null);
  const conRegistro = new Set(checkins.filter((c) => c.challenge_id === reto.id && c.user_id === userId).map((c) => c.day));
  return Array.from({ length: 7 }, (_, i) => {
    const dia = nucleo.sumarDias(lunes, i);
    const estado: DiaEnCirculo['estado'] = conRegistro.has(dia)
      ? 'hecho'
      : dia < reto.starts_on || (fin !== null && dia > fin)
        ? 'fuera'
        : enPausa(reto, userId, dia) && dia <= hoy
          ? 'pausa'
          : 'vacio';
    return { dia, estado, hoy: dia === hoy, futuro: dia > hoy };
  });
}

export type DiaDelReto = { dia: number; total: number | null; fraccion: number | null };

/** "Día 22 de 60" (RF-TG34). `null` si el reto todavía no empieza. */
export function diaDelReto(reto: ChallengeWithPeople, hoy: string): DiaDelReto | null {
  if (hoy < reto.starts_on) return null;
  const total = reto.ends_on ? nucleo.diasEntre(reto.starts_on, reto.ends_on) + 1 : null;
  const dia = nucleo.diasEntre(reto.starts_on, ultimoDia(reto, hoy)) + 1;
  return { dia, total, fraccion: total ? Math.min(1, dia / total) : null };
}

export type ResumenDeRacha = {
  /** Semanas de racha juntos; `null` si todavía no juegan los dos. */
  racha: number | null;
  mejor: number | null;
  /** Días que se movieron los dos el mismo día; si juega una sola persona, sus días con registro. */
  dias: number;
  juntos: boolean;
};

/** Racha · Total · Mejor (RF-TG33). */
export function resumenDeRacha(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], yo: string, hoy: string): ResumenDeRacha {
  const juntos = quienesJuegan(reto).length === 2;
  if (!juntos) {
    const mios = new Set(checkins.filter((c) => c.challenge_id === reto.id && c.user_id === yo).map((c) => c.day));
    return { racha: null, mejor: null, dias: mios.size, juntos };
  }
  const r = rachaJuntos(reto, checkins, hoy);
  return { racha: r?.actual ?? 0, mejor: r?.mejor ?? 0, dias: nucleo.diasJuntos(reto, checkins), juntos };
}

/** Mis registros de hoy en el reto, para "Hoy ya te moviste" (RF-TG35). */
export function misRegistrosDeHoy(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], yo: string, hoy: string): ChallengeCheckin[] {
  return checkins.filter((c) => c.challenge_id === reto.id && c.user_id === yo && c.day === hoy);
}

export type RegistrosDeAlguien = { user_id: string; total: number; semana: number };

/** Cuántos registros lleva cada quien en el reto y en la semana de `hoy` (RF-TG36). */
export function registrosDeCadaQuien(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): RegistrosDeAlguien[] {
  const lunes = nucleo.lunesDe(hoy);
  const domingo = nucleo.sumarDias(lunes, 6);
  return quienesJuegan(reto).map((p) => {
    const suyos = checkins.filter((c) => c.challenge_id === reto.id && c.user_id === p.user_id);
    return { user_id: p.user_id, total: suyos.length, semana: suyos.filter((c) => c.day >= lunes && c.day <= domingo).length };
  });
}

/** Quién va arriba en VS por porcentaje de su meta (RF-TG36). `null` si van parejo o nadie ha sumado. */
export function quienVaArriba(marcador: MarcadorVs | null): string | null {
  if (!marcador || marcador.length < 2) return null;
  const ordenado = [...marcador].sort((a, b) => b.puntos - a.puntos);
  const [primero, segundo] = ordenado;
  return primero.puntos > 0 && primero.puntos - segundo.puntos > 1e-9 ? primero.user_id : null;
}

export type MinutosDelDia = { dia: string; porPersona: { user_id: string; minutos: number }[]; total: number };

/** Minutos de cada día de la semana de `hoy`, de cada quien, para las barras apiladas (RF-TG37). */
export function minutosDeLaSemana(reto: ChallengeWithPeople, checkins: readonly ChallengeCheckin[], hoy: string): MinutosDelDia[] {
  const lunes = nucleo.lunesDe(hoy);
  const jugadores = quienesJuegan(reto);
  return Array.from({ length: 7 }, (_, i) => {
    const dia = nucleo.sumarDias(lunes, i);
    const porPersona = jugadores.map((p) => ({
      user_id: p.user_id,
      minutos: checkins.filter((c) => c.challenge_id === reto.id && c.user_id === p.user_id && c.day === dia).reduce((s, c) => s + (c.minutes ?? 0), 0),
    }));
    return { dia, porPersona, total: porPersona.reduce((s, p) => s + p.minutos, 0) };
  });
}
