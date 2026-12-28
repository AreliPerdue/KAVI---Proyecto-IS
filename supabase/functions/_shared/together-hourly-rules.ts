/**
 * Qué avisar en la revisión de cada hora de Together (spec 14, RF-TG29), sin dependencias ni red: la Edge Function
 * `together-hourly` junta los datos, llama a `avisosDeLaHora` y escribe lo que devuelve. Jest lo prueba en
 * `src/lib/together/__tests__/hourly-rules.test.ts`.
 *
 * Reglas:
 * - Un reto cuyo fin ya pasó en el día de quien lo creó se termina (el trigger de la base avisa a los dos).
 * - "Quedan 3 días": cuando faltan 3 días para el fin en el día de cada quien.
 * - Racha juntos: cada semana que se cumple (la actual o la anterior, por si se cumplió el domingo en la noche), con
 *   texto de hito en 4, 12, 26 y 52 semanas; y los días juntos en 10, 25, 50, 100, 200 y 365.
 * - Nada a quien está en horas de silencio: le llega en la primera hora fuera de silencio.
 * - Cada aviso lleva una llave (`key`) para no repetirlo nunca.
 */
import { enSilencio } from './together-push-rules.ts';
import {
  HITOS_DE_DIAS,
  HITOS_DE_SEMANAS,
  diasEntre,
  diasJuntos,
  lunesDe,
  quienesJuegan,
  rachaJuntos,
  sumarDias,
  type RegistroMin,
  type RetoMin,
} from './together-streak.ts';

export type RetoDeLaHora = RetoMin & { created_by: string; status: string };
export type AjustesDeLaHora = { time_zone: string; quiet_start: string; quiet_end: string };

export type AvisoDeLaHora = {
  recipient: string;
  actor: string | null;
  kind: 'ending_soon' | 'streak';
  challenge: string;
  payload: Record<string, unknown>;
  /** Llave para no repetirlo. */
  key: string;
  /** Otras llaves que quedan cubiertas con este aviso (hitos de días más chicos que ya se pasaron). */
  cubre: string[];
};

const OMISION: AjustesDeLaHora = { time_zone: 'America/Mexico_City', quiet_start: '22:00', quiet_end: '08:00' };

/** El día (`yyyy-MM-dd`) de un instante en esa zona; con una zona que no existe, la de omisión. */
export function diaEnZona(instante: Date, zona: string): string {
  const formato = (z: string) => new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante);
  try {
    return formato(zona);
  } catch {
    return formato(OMISION.time_zone);
  }
}

export function llave(challenge: string, user: string, key: string): string {
  return `${challenge}|${user}|${key}`;
}

export function avisosDeLaHora(args: {
  ahora: Date;
  retos: readonly RetoDeLaHora[];
  registros: readonly RegistroMin[];
  ajustes: ReadonlyMap<string, AjustesDeLaHora>;
  /** Llaves ya enviadas (`llave()`). */
  enviados: ReadonlySet<string>;
}): { terminar: string[]; avisos: AvisoDeLaHora[] } {
  const { ahora, retos, registros, ajustes, enviados } = args;
  const terminar: string[] = [];
  const avisos: AvisoDeLaHora[] = [];
  const de = (u: string) => ajustes.get(u) ?? OMISION;
  const hoyDe = (u: string) => diaEnZona(ahora, de(u).time_zone);

  for (const reto of retos) {
    if (reto.status !== 'active') continue;
    if (reto.ends_on && hoyDe(reto.created_by) > reto.ends_on) {
      terminar.push(reto.id);
      continue;
    }
    const jugadores = quienesJuegan(reto);
    const propios = registros.filter((r) => r.challenge_id === reto.id);
    for (const p of reto.participants) {
      if (p.status !== 'active' && p.status !== 'paused') continue;
      const a = de(p.user_id);
      if (enSilencio(ahora, a.quiet_start, a.quiet_end, a.time_zone)) continue;
      const hoy = hoyDe(p.user_id);
      const ya = (key: string) => enviados.has(llave(reto.id, p.user_id, key));
      const avisar = (kind: AvisoDeLaHora['kind'], actor: string | null, key: string, payload: Record<string, unknown>, cubre: string[] = []) => {
        if (!ya(key)) avisos.push({ recipient: p.user_id, actor, kind, challenge: reto.id, payload, key, cubre });
      };

      if (reto.ends_on && diasEntre(hoy, reto.ends_on) === 3) avisar('ending_soon', null, 'ending_soon', {});

      const pal = jugadores.find((j) => j.user_id !== p.user_id);
      if (p.status !== 'active' || jugadores.length !== 2 || !pal) continue;

      // Racha de semanas: la semana actual o la anterior, si se cumplió.
      const diaDe = (iso: string) => diaEnZona(new Date(iso), a.time_zone);
      const racha = rachaJuntos(reto, propios, hoy, diaDe);
      if (racha && racha.actual > 0) {
        const lunes = lunesDe(hoy);
        for (const semana of [sumarDias(lunes, -7), lunes]) {
          const estado = racha.semanas.find((s) => s.semana === semana)?.estado;
          if (estado !== 'cumplida') continue;
          // Las semanas que llevaban al cerrar esa semana (la actual ya está contada en `racha`).
          const semanas = semana === lunes ? racha.actual : (rachaJuntos(reto, propios, sumarDias(semana, 6), diaDe)?.actual ?? racha.actual);
          avisar('streak', pal.user_id, `streak-w-${semana}`, {
            weeks: semanas,
            milestone: (HITOS_DE_SEMANAS as readonly number[]).includes(semanas),
          });
        }
      }

      // Días juntos: solo el hito más alto que falte; los más chicos quedan cubiertos sin avisar.
      const dias = diasJuntos(reto, propios);
      const alcanzados = HITOS_DE_DIAS.filter((h) => h <= dias && !ya(`streak-d-${h}`));
      const mayor = alcanzados.at(-1);
      if (mayor !== undefined) {
        avisar('streak', pal.user_id, `streak-d-${mayor}`, { days: mayor, milestone: true }, alcanzados.slice(0, -1).map((h) => `streak-d-${h}`));
      }
    }
  }
  return { terminar, avisos };
}
