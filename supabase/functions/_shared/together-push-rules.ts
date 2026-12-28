/**
 * Reglas del push de Together (spec 14, RF-TG26, RF-TG28), sin dependencias: las usa la Edge Function
 * `together-push` (Deno) y las prueba Jest (`src/lib/together/__tests__/push-rules.test.ts`).
 *
 * Los textos repiten los de `src/i18n/*\/together.ts` (`notices`, `cheer`) porque esto corre fuera de la app; una
 * prueba comprueba que digan lo mismo.
 */

export type Idioma = 'es' | 'en';

export type AvisoParaPush = {
  kind: string;
  payload: Record<string, unknown>;
};

const ZONA_DE_OMISION = 'America/Mexico_City';
const HORA = /^([01]\d|2[0-3]):([0-5]\d)/;

function minutos(hhmm: string): number | null {
  const m = HORA.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** La hora local (minutos desde medianoche) en esa zona; con una zona que no existe, la de omisión. */
export function minutosLocales(ahora: Date, zona: string): number {
  let partes: Intl.DateTimeFormatPart[];
  try {
    partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ahora);
  } catch {
    partes = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_DE_OMISION, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ahora);
  }
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(partes.find((p) => p.type === 'minute')?.value ?? 0);
  return (h % 24) * 60 + m;
}

/**
 * ¿Es hora de silencio para esa persona? El tramo puede cruzar la medianoche (22:00–08:00). Si inicio y fin son
 * iguales, no hay silencio.
 */
export function enSilencio(ahora: Date, inicio: string, fin: string, zona: string): boolean {
  const desde = minutos(inicio);
  const hasta = minutos(fin);
  if (desde === null || hasta === null || desde === hasta) return false;
  const t = minutosLocales(ahora, zona);
  return desde < hasta ? t >= desde && t < hasta : t >= desde || t < hasta;
}

const REACCIONES = {
  es: { bien: '¡Bien!', orgullo: 'Orgullo', vamos: '¡Vamos!', choca: 'Chocar las manos' },
  en: { bien: 'Nice!', orgullo: 'Proud', vamos: "Let's go!", choca: 'High five' },
} as const;

const FRASES = {
  es: { tu_puedes: '¡Tú puedes!', movimiento: '¿Un poco de movimiento hoy?', racha: '¡Que no se nos caiga la racha!' },
  en: { tu_puedes: 'You got this!', movimiento: 'A little movement today?', racha: "Let's keep our streak alive!" },
} as const;

type Texto = (quien: string, reto: string) => string;

const TIPOS = ['invited', 'accepted', 'left', 'ended', 'pal_week_goal', 'bingo_won', 'reaction', 'nudge', 'streak', 'ending_soon'] as const;
type Tipo = (typeof TIPOS)[number];

type Textos = {
  kinds: Record<Tipo, Texto>;
  bingoShared: (reto: string) => string;
  reactionWith: (quien: string, reaccion: string, reto: string) => string;
  nudgeWith: (quien: string, frase: string, reto: string) => string;
  streakWeeks: (quien: string, n: number, reto: string) => string;
  streakMilestone: (quien: string, n: number, reto: string) => string;
  streakDays: (quien: string, n: number, reto: string) => string;
  endedAuto: (reto: string) => string;
  titulo: string;
  tuPal: string;
  unReto: string;
};

const TEXTOS: Record<Idioma, Textos> = {
  es: {
    kinds: {
      invited: (quien, reto) => `${quien} te invitó a “${reto}”`,
      accepted: (quien, reto) => `${quien} aceptó “${reto}”`,
      left: (quien, reto) => `${quien} salió de “${reto}”`,
      ended: (quien, reto) => `${quien} terminó “${reto}”`,
      pal_week_goal: (quien, reto) => `${quien} cumplió su meta de la semana en “${reto}”`,
      bingo_won: (quien, reto) => `${quien} completó su Bingo en “${reto}”`,
      reaction: (quien, reto) => `${quien} reaccionó a tu registro en “${reto}”`,
      nudge: (quien, reto) => `${quien} te mandó ánimo en “${reto}”`,
      streak: (quien, reto) => `Siguen en racha con ${quien} en “${reto}”`,
      ending_soon: (_quien, reto) => `Quedan 3 días de “${reto}”`,
    },
    bingoShared: (reto) => `¡Bingo! Completaron juntos el tablero de “${reto}”`,
    reactionWith: (quien, reaccion, reto) => `${quien} reaccionó “${reaccion}” a tu registro en “${reto}”`,
    nudgeWith: (quien, frase, reto) => `${quien} te mandó ánimo en “${reto}”: ${frase}`,
    streakWeeks: (quien, n, reto) =>
      n === 1 ? `Primera semana en racha con ${quien} en “${reto}”` : `${n} semanas en racha con ${quien} en “${reto}”`,
    streakMilestone: (quien, n, reto) => `¡Hito! ${n} semanas seguidas con ${quien} en “${reto}”`,
    streakDays: (quien, n, reto) => `¡${n} días juntos con ${quien} en “${reto}”!`,
    endedAuto: (reto) => `“${reto}” llegó a su fecha final. Mira cómo les fue`,
    titulo: 'KAVI Together',
    tuPal: 'Tu pal',
    unReto: 'un reto',
  },
  en: {
    kinds: {
      invited: (quien, reto) => `${quien} invited you to “${reto}”`,
      accepted: (quien, reto) => `${quien} accepted “${reto}”`,
      left: (quien, reto) => `${quien} left “${reto}”`,
      ended: (quien, reto) => `${quien} ended “${reto}”`,
      pal_week_goal: (quien, reto) => `${quien} met their weekly goal in “${reto}”`,
      bingo_won: (quien, reto) => `${quien} completed their Bingo in “${reto}”`,
      reaction: (quien, reto) => `${quien} reacted to your check-in in “${reto}”`,
      nudge: (quien, reto) => `${quien} cheered you on in “${reto}”`,
      streak: (quien, reto) => `You and ${quien} keep your streak in “${reto}”`,
      ending_soon: (_quien, reto) => `3 days left in “${reto}”`,
    },
    bingoShared: (reto) => `Bingo! You completed the board of “${reto}” together`,
    reactionWith: (quien, reaccion, reto) => `${quien} reacted “${reaccion}” to your check-in in “${reto}”`,
    nudgeWith: (quien, frase, reto) => `${quien} cheered you on in “${reto}”: ${frase}`,
    streakWeeks: (quien, n, reto) =>
      n === 1 ? `First week on a streak with ${quien} in “${reto}”` : `${n} weeks on a streak with ${quien} in “${reto}”`,
    streakMilestone: (quien, n, reto) => `Milestone! ${n} weeks in a row with ${quien} in “${reto}”`,
    streakDays: (quien, n, reto) => `${n} days together with ${quien} in “${reto}”!`,
    endedAuto: (reto) => `“${reto}” reached its end date. See how you did`,
    titulo: 'KAVI Together',
    tuPal: 'Your pal',
    unReto: 'a challenge',
  },
};

/** Un número de semanas o días que vino en el aviso (entero positivo). */
export function esConteo(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > 0;
}

function de<T extends Record<string, string>>(tabla: T, clave: unknown): string | null {
  return typeof clave === 'string' && Object.prototype.hasOwnProperty.call(tabla, clave) ? tabla[clave as keyof T] : null;
}

/** Título y cuerpo del push, con los mismos textos que la lista de Avisos. `null` si el tipo no existe. */
export function textoDelPush(
  aviso: AvisoParaPush,
  idioma: Idioma,
  quien: string | null,
  reto: string | null,
): { title: string; body: string } | null {
  const t = TEXTOS[idioma];
  const nombre = quien?.trim() || t.tuPal;
  const nombreReto = reto?.trim() || t.unReto;
  const { reaction, phrase, shared, weeks, days, milestone, auto } = aviso.payload;
  let body: string | null = null;
  if (aviso.kind === 'bingo_won' && shared === true) body = t.bingoShared(nombreReto);
  else if (aviso.kind === 'ended' && auto === true) body = t.endedAuto(nombreReto);
  else if (aviso.kind === 'streak' && esConteo(days)) body = t.streakDays(nombre, days, nombreReto);
  else if (aviso.kind === 'streak' && esConteo(weeks)) body = milestone === true ? t.streakMilestone(nombre, weeks, nombreReto) : t.streakWeeks(nombre, weeks, nombreReto);
  else if (aviso.kind === 'reaction' && de(REACCIONES[idioma], reaction)) body = t.reactionWith(nombre, de(REACCIONES[idioma], reaction) as string, nombreReto);
  else if (aviso.kind === 'nudge' && de(FRASES[idioma], phrase)) body = t.nudgeWith(nombre, de(FRASES[idioma], phrase) as string, nombreReto);
  else if ((TIPOS as readonly string[]).includes(aviso.kind)) body = t.kinds[aviso.kind as Tipo](nombre, nombreReto);
  return body ? { title: t.titulo, body } : null;
}
