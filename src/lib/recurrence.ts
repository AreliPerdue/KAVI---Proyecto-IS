/**
 * Recurrencia simplificada (RF-C8, plan §4): DAILY / WEEKLY(BYDAY) / MONTHLY + UNTIL.
 * Se guarda como texto RRULE (RFC 5545 reducido) y se materializa a 90 días.
 */
import { addDays, addMonths, differenceInMinutes, getDay, isAfter, startOfDay } from 'date-fns';

import { fromDayKey, fromIso, toDayKey, toIso } from '@/lib/dates';
import { getLanguage, t, type Language } from '@/i18n';

export type RecurrenceFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type RecurrenceRule = {
  freq: RecurrenceFreq;
  /** Solo WEEKLY: días 0=lunes … 6=domingo. */
  byDay: number[];
  /** 'yyyy-MM-dd' inclusive, o null = nunca (horizonte). */
  until: string | null;
};

export const RECURRENCE_HORIZON_DAYS = 90;
export const RECURRENCE_EXTEND_THRESHOLD_DAYS = 60;
/** Tope de una serie con fecha de fin: así una diaria a varios años no crea miles de filas de golpe. */
export const RECURRENCE_MAX_DAYS = 366;

const BYDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;

export function toRRule(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.freq}`];
  if (rule.freq === 'WEEKLY' && rule.byDay.length > 0) {
    parts.push(`BYDAY=${[...rule.byDay].sort((a, b) => a - b).map((d) => BYDAY_CODES[d]).join(',')}`);
  }
  if (rule.until) parts.push(`UNTIL=${rule.until.replace(/-/g, '')}`);
  return parts.join(';');
}

export function parseRRule(text: string | null | undefined): RecurrenceRule | null {
  if (!text) return null;
  const map = new Map<string, string>();
  for (const part of text.split(';')) {
    const [k, v] = part.split('=');
    if (k && v) map.set(k.toUpperCase(), v);
  }
  const freq = map.get('FREQ');
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY') return null;
  const byDay = (map.get('BYDAY') ?? '')
    .split(',')
    .map((code) => BYDAY_CODES.indexOf(code as (typeof BYDAY_CODES)[number]))
    .filter((i) => i >= 0);
  const untilRaw = map.get('UNTIL');
  const until = untilRaw && /^\d{8}/.test(untilRaw) ? `${untilRaw.slice(0, 4)}-${untilRaw.slice(4, 6)}-${untilRaw.slice(6, 8)}` : null;
  return { freq, byDay, until };
}

/** Lunes = 0 … domingo = 6. */
function mondayIndex(date: Date): number {
  return (getDay(date) + 6) % 7;
}

/**
 * Fechas de inicio de las ocurrencias (excluyendo la madre) entre `after` (exclusivo)
 * y `horizonEnd` (inclusive), respetando UNTIL.
 */
export function expandOccurrences(
  rule: RecurrenceRule,
  baseStartIso: string,
  after: Date,
  horizonEnd: Date,
): Date[] {
  const base = fromIso(baseStartIso);
  const untilEnd = rule.until ? addDays(startOfDay(fromDayKey(rule.until)), 1) : null;
  const limit = untilEnd && untilEnd < horizonEnd ? untilEnd : horizonEnd;
  const result: Date[] = [];
  const timeOfDay = differenceInMinutes(base, startOfDay(base));

  if (rule.freq === 'MONTHLY') {
    for (let i = 1; i < 120; i += 1) {
      const candidate = addMonths(base, i);
      if (candidate.getDate() !== base.getDate()) continue; // meses sin ese día
      if (candidate >= limit) break;
      if (isAfter(candidate, after) && isAfter(candidate, base)) result.push(candidate);
    }
    return result;
  }

  const days = rule.freq === 'WEEKLY' && rule.byDay.length > 0 ? rule.byDay : rule.freq === 'WEEKLY' ? [mondayIndex(base)] : null;
  for (let day = startOfDay(base); day < limit; day = addDays(day, 1)) {
    const candidate = new Date(day.getTime() + timeOfDay * 60_000);
    if (candidate <= base || !isAfter(candidate, after)) continue;
    if (candidate >= limit) break;
    if (days && !days.includes(mondayIndex(day))) continue;
    result.push(candidate);
  }
  return result;
}

/**
 * ¿La regla cae en este día? (RF-L19)
 *
 * Las listas preguntan otra cosa que las actividades: no "dame las próximas ocurrencias con
 * su hora" sino "¿hoy toca?". Comparte la semántica de `expandOccurrences` —misma frecuencia,
 * mismos días, mismo `until`— pero sobre días sueltos, porque una rutina ocupa un día y no
 * un instante.
 */
export function occursOn(rule: RecurrenceRule, startDay: string, day: Date): boolean {
  const inicio = startOfDay(fromDayKey(startDay));
  const d = startOfDay(day);
  if (d < inicio) return false;
  if (rule.until && d > startOfDay(fromDayKey(rule.until))) return false;

  if (rule.freq === 'DAILY') return true;
  if (rule.freq === 'WEEKLY') {
    const dias = rule.byDay.length > 0 ? rule.byDay : [mondayIndex(inicio)];
    return dias.includes(mondayIndex(d));
  }
  // MONTHLY: el mismo día del mes. Los meses que no lo tienen simplemente no caen.
  return d.getDate() === inicio.getDate();
}

/** "Cada semana: lun, mié" / "Every week: Mon, Wed" — en el idioma activo o el indicado (spec 12). */
export function describeRecurrence(rule: RecurrenceRule | null, lang: Language = getLanguage()): string {
  const r = t(lang).calendar.recurrence;
  if (!rule) return r.none;
  const names = t(lang).dates.weekdayShort;
  let text =
    rule.freq === 'DAILY'
      ? r.daily
      : rule.freq === 'MONTHLY'
        ? r.monthly
        : rule.byDay.length > 0
          ? r.weeklyOn([...rule.byDay].sort((a, b) => a - b).map((d) => names[d]).join(', '))
          : r.weekly;
  if (rule.until) {
    const [y, m, d] = rule.until.split('-');
    text += r.until(lang === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`);
  }
  return text;
}

export function horizonEnd(from = new Date()): Date {
  return addDays(startOfDay(from), RECURRENCE_HORIZON_DAYS);
}

/**
 * Hasta dónde se materializa una serie (RF-C8): con fecha de fin, hasta esa fecha (con tope de un año, que se
 * recorre solo al pasar el tiempo); sin fin, el horizonte de 90 días. Antes toda serie se cortaba a 90 días, así
 * que una que terminaba en mayo se veía solo hasta marzo.
 */
export function seriesEnd(rule: RecurrenceRule, from = new Date()): Date {
  if (!rule.until) return horizonEnd(from);
  const tope = addDays(startOfDay(from), RECURRENCE_MAX_DAYS);
  const fin = addDays(startOfDay(fromDayKey(rule.until)), 1);
  return fin < tope ? fin : tope;
}

/** ¿Le faltan fechas a la serie? Sin fin, cuando se acerca el horizonte; con fin, mientras no llegue a él. */
export function needsMoreOccurrences(rule: RecurrenceRule, lastStartIso: string, now = new Date()): boolean {
  const last = fromIso(lastStartIso);
  if (!rule.until) return last < addDays(now, RECURRENCE_EXTEND_THRESHOLD_DAYS);
  return toDayKey(last) < rule.until && last < addDays(startOfDay(now), RECURRENCE_MAX_DAYS - 1);
}

/**
 * Las ocurrencias que hay que crear para completar una serie (T249).
 *
 * Se salta cada día que ya tiene instancia —aunque se le haya cambiado la hora: el día
 * cuenta, no el instante— y cada día excluido (`recurrence_exdates`, el `EXDATE` de la
 * madre). Sin esto, borrar o mover la última ocurrencia hacía que el calendario la volviera
 * a crear al abrirse. Es la misma regla en Supabase y en el demo.
 */
export function missingOccurrences(
  rule: RecurrenceRule,
  baseStartIso: string,
  after: Date,
  horizon: Date,
  existingStartsIso: readonly string[],
  exdates: readonly string[] = [],
): Date[] {
  const ocupados = new Set([...existingStartsIso.map((s) => toDayKey(fromIso(s))), ...exdates]);
  return expandOccurrences(rule, baseStartIso, after, horizon).filter((d) => !ocupados.has(toDayKey(d)));
}

/** Agrega un día a los excluidos de la serie, sin repetirlo. */
export function withExdate(exdates: readonly string[] | undefined, startIso: string): string[] {
  const dia = toDayKey(fromIso(startIso));
  return [...new Set([...(exdates ?? []), dia])].sort();
}

export { toDayKey, toIso };
