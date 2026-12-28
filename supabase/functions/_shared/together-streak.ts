/**
 * Núcleo de la racha juntos de Fitness Together (spec 14, RF-TG14 – RF-TG16, RF-TG33), sin dependencias: lo usan la
 * app (`src/lib/together/progress.ts`) y la revisión de cada hora (Edge Function `together-hourly`), para que los dos
 * cuenten exactamente igual.
 *
 * Los días son claves `yyyy-MM-dd` tal como las guardó cada quien en su zona; la aritmética se hace en UTC sobre esas
 * claves, así que no depende de la zona de quien calcula. Lo único que sí depende de la zona es convertir un instante
 * (cuándo entró alguien, una pausa) a día: eso lo pasa quien llama en `diaDe`.
 */

export type Unidad = 'days' | 'workouts' | 'minutes' | 'reps';

export type RegistroMin = { challenge_id: string; user_id: string; day: string; minutes: number | null; reps: number | null };
export type ParticipanteMin = { user_id: string; status: string; target: number | null; joined_at: string | null };
export type RetoMin = {
  id: string;
  cadence: 'week' | 'total';
  mode: 'personal' | 'together';
  unit: Unidad;
  shared_target: number | null;
  starts_on: string;
  ends_on: string | null;
  ended_at: string | null;
  participants: readonly ParticipanteMin[];
  pauses: readonly { from_at: string; to_at: string | null }[];
};

export type EstadoSemana = 'cumplida' | 'gracia' | 'rota' | 'pausa' | 'parcial' | 'en_curso';
export type Racha = { actual: number; mejor: number; semanas: { semana: string; estado: EstadoSemana }[] };

const DIA_MS = 86_400_000;

function aMs(dia: string): number {
  const [y, m, d] = dia.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function sumarDias(dia: string, n: number): string {
  return new Date(aMs(dia) + n * DIA_MS).toISOString().slice(0, 10);
}

/** El lunes de la semana de ese día (lunes a domingo, como la Racha de Hierro). */
export function lunesDe(dia: string): string {
  const semana = new Date(aMs(dia)).getUTCDay();
  return sumarDias(dia, -((semana + 6) % 7));
}

/** Días de `desde` a `hasta`, contando los dos (0 si `hasta` es antes). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aMs(hasta) - aMs(desde)) / DIA_MS);
}

/** Cuánto vale un conjunto de registros en la unidad del reto. */
export function valorEn(unit: Unidad, registros: readonly RegistroMin[]): number {
  switch (unit) {
    case 'days':
      return new Set(registros.map((c) => c.day)).size;
    case 'workouts':
      return registros.length;
    case 'minutes':
      return registros.reduce((s, c) => s + (c.minutes ?? 0), 0);
    case 'reps':
      return registros.reduce((s, c) => s + (c.reps ?? 0), 0);
  }
}

/** Quien llegó a entrar (aceptó o creó). Los invitados y quien rechazó no cuentan. */
export function quienesJuegan<P extends ParticipanteMin>(reto: { participants: readonly P[] }): P[] {
  return reto.participants.filter((p) => p.joined_at && p.status !== 'declined');
}

/** Último día que cuenta: el fin del reto, el día que se terminó, u hoy. */
export function ultimoDia(reto: RetoMin, hoy: string, diaDe: (iso: string) => string): string {
  const candidatos = [hoy];
  if (reto.ends_on) candidatos.push(reto.ends_on);
  if (reto.ended_at) candidatos.push(diaDe(reto.ended_at));
  return candidatos.sort()[0];
}

/** Primer día que cuenta para la racha juntos: cuando ya estaban los dos. */
export function primerDiaJuntos(reto: RetoMin, diaDe: (iso: string) => string): string {
  const unidos = quienesJuegan(reto).map((p) => diaDe(p.joined_at as string));
  return [reto.starts_on, ...unidos].sort().at(-1) as string;
}

/** Lunes de cada semana entre dos días, ambos incluidos. */
export function semanasEntre(desde: string, hasta: string): string[] {
  if (hasta < desde) return [];
  const fin = lunesDe(hasta);
  const semanas: string[] = [];
  for (let s = lunesDe(desde); s <= fin; s = sumarDias(s, 7)) semanas.push(s);
  return semanas;
}

function enSemana(semana: string, c: RegistroMin): boolean {
  return lunesDe(c.day) === semana;
}

/** ¿Alguna pausa toca esa semana? Entonces se congela: no suma ni rompe (RF-TG8). */
function semanaPausada(reto: RetoMin, semana: string, diaDe: (iso: string) => string): boolean {
  const fin = sumarDias(semana, 6);
  return reto.pauses.some((p) => {
    const desde = diaDe(p.from_at);
    const hasta = p.to_at ? diaDe(p.to_at) : '9999-12-31';
    return desde <= fin && hasta >= semana;
  });
}

/** ¿Cumplieron esa semana? Juntos: la suma llega a la meta compartida. Metas personales: las dos personas. */
function semanaCumplida(reto: RetoMin, registros: readonly RegistroMin[], semana: string, jugadores: ParticipanteMin[]): boolean {
  const deLaSemana = registros.filter((c) => c.challenge_id === reto.id && enSemana(semana, c));
  if (reto.mode === 'together') {
    const total = jugadores.reduce((s, p) => s + valorEn(reto.unit, deLaSemana.filter((c) => c.user_id === p.user_id)), 0);
    return total >= (reto.shared_target ?? Infinity);
  }
  return jugadores.every((p) => p.target !== null && valorEn(reto.unit, deLaSemana.filter((c) => c.user_id === p.user_id)) >= p.target);
}

/**
 * Racha juntos por semanas (RF-TG14 – RF-TG16), sin límite. Una semana suma cuando cumplieron; la semana en curso solo
 * suma si ya cumplieron (si no, todavía no rompe). Una semana con pausa se congela. Las semanas incompletas del
 * principio o del final suman si cumplen y no rompen si no. La primera semana fallida de cada mes usa la gracia y la
 * racha sigue; sin gracia vuelve a cero, pero la mejor racha queda. Solo aplica a metas semanales.
 */
export function rachaJuntos(reto: RetoMin, registros: readonly RegistroMin[], hoy: string, diaDe: (iso: string) => string): Racha | null {
  if (reto.cadence !== 'week') return null;
  const jugadores = quienesJuegan(reto);
  if (jugadores.length < 2) return { actual: 0, mejor: 0, semanas: [] };
  const desde = primerDiaJuntos(reto, diaDe);
  const hasta = ultimoDia(reto, hoy, diaDe);
  const semanaDeHoy = lunesDe(hoy);
  const graciaPorMes = new Set<string>();
  let actual = 0;
  let mejor = 0;
  const semanas: Racha['semanas'] = [];
  for (const semana of semanasEntre(desde, hasta)) {
    const domingo = sumarDias(semana, 6);
    const incompleta = semana < desde || domingo > hasta;
    const cumplida = semanaCumplida(reto, registros, semana, jugadores);
    let estado: EstadoSemana;
    if (cumplida) {
      estado = 'cumplida';
      actual += 1;
    } else if (semanaPausada(reto, semana, diaDe)) {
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

/** Días en que se movieron los dos: cada quien con al menos un registro ese mismo día (RF-TG33). */
export function diasJuntos(reto: RetoMin, registros: readonly RegistroMin[]): number {
  const jugadores = quienesJuegan(reto);
  if (jugadores.length < 2) return 0;
  const porPersona = jugadores.map((p) => new Set(registros.filter((c) => c.challenge_id === reto.id && c.user_id === p.user_id).map((c) => c.day)));
  const [primero, ...resto] = porPersona;
  return [...primero].filter((d) => resto.every((s) => s.has(d))).length;
}

/** Hitos de racha que llevan su propio texto (RF-TG29): semanas y días juntos. */
export const HITOS_DE_SEMANAS = [4, 12, 26, 52] as const;
export const HITOS_DE_DIAS = [10, 25, 50, 100, 200, 365] as const;
