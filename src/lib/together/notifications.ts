import type { TogetherNotification, TogetherSettings } from '@/types/domain';

export { esConteo } from '../../../supabase/functions/_shared/together-push-rules';

/**
 * Avisos y ajustes de Together (spec 14, RF-TG25, RF-TG28). Los avisos los crea la base; aquí solo lo que el
 * teléfono necesita para mostrarlos y para leer los ajustes igual en Supabase y en demo.
 */

/** La zona del dispositivo, o la de México si el motor no la reporta. */
export function zonaDelDispositivo(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
  } catch {
    return 'America/Mexico_City';
  }
}

/** Lo que vale sin haber guardado nada: nada silenciado, empujoncitos sí y silencio de 22:00 a 08:00. */
export function ajustesDeOmision(timeZone: string = zonaDelDispositivo()): TogetherSettings {
  return { muted_pals: [], muted_challenges: [], nudges: true, quiet_start: '22:00', quiet_end: '08:00', time_zone: timeZone };
}

/** `time` de Postgres llega como `22:00:00`; la app usa `HH:mm`. */
export function horaCorta(valor: string): string {
  return valor.slice(0, 5);
}

export function noLeidos(avisos: readonly Pick<TogetherNotification, 'read_at'>[]): number {
  return avisos.reduce((n, a) => n + (a.read_at ? 0 : 1), 0);
}

/** Agrega o quita un id de una lista de silencios, sin repetir. */
export function alternar(lista: readonly string[], id: string): string[] {
  return lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
}

export type HaceCuanto = { unidad: 'now' | 'minutes' | 'hours' | 'days' | 'date'; n: number };

/** "Hace 5 min", "hace 3 h", "hace 2 días"; después de una semana, la fecha. */
export function haceCuanto(iso: string, ahora: Date): HaceCuanto {
  const minutos = Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return { unidad: 'now', n: 0 };
  if (minutos < 60) return { unidad: 'minutes', n: minutos };
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return { unidad: 'hours', n: horas };
  const dias = Math.floor(horas / 24);
  return dias < 7 ? { unidad: 'days', n: dias } : { unidad: 'date', n: dias };
}

/** `HH:mm` ⇄ minutos desde medianoche, para el selector de hora. */
export function aMinutos(hhmm: string): number {
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
}

export function aHora(minutos: number): string {
  const h = Math.floor(minutos / 60) % 24;
  const m = minutos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
