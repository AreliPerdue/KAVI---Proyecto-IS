/**
 * Revisión de cada hora de Together (spec 14, RF-TG29; T423): terminar retos vencidos, "quedan 3 días" y celebrar la
 * racha cada semana con hitos, sin repetir y sin despertar a nadie.
 */
import {
  avisosDeLaHora,
  diaEnZona,
  llave,
  type AjustesDeLaHora,
  type RetoDeLaHora,
} from '../../../../supabase/functions/_shared/together-hourly-rules';
import { lunesDe, sumarDias, type RegistroMin } from '../../../../supabase/functions/_shared/together-streak';

// Miércoles 16 dic 2026, 12:00 en Ciudad de México.
const AHORA = new Date('2026-12-16T18:00:00Z');
const HOY = '2026-12-16';
const LUNES = lunesDe(HOY);

function reto(extra: Partial<RetoDeLaHora> = {}): RetoDeLaHora {
  return {
    id: 'r1',
    created_by: 'ana',
    status: 'active',
    cadence: 'week',
    mode: 'personal',
    unit: 'days',
    shared_target: null,
    starts_on: '2026-11-02',
    ends_on: null,
    ended_at: null,
    participants: [
      { user_id: 'ana', status: 'active', target: 2, joined_at: '2026-11-02T12:00:00Z' },
      { user_id: 'beto', status: 'active', target: 2, joined_at: '2026-11-02T12:00:00Z' },
    ],
    pauses: [],
    ...extra,
  };
}

/** Los dos cumplen (2 días) cada semana desde `desde` hasta `hasta` (lunes). */
function cumplen(desde: string, hasta: string, quien: readonly string[] = ['ana', 'beto']): RegistroMin[] {
  const lista: RegistroMin[] = [];
  for (let s = desde; s <= hasta; s = sumarDias(s, 7)) {
    for (const u of quien) for (const d of [0, 1]) lista.push({ challenge_id: 'r1', user_id: u, day: sumarDias(s, d), minutes: 30, reps: null });
  }
  return lista;
}

const nada = new Map<string, AjustesDeLaHora>();
const correr = (args: Partial<Parameters<typeof avisosDeLaHora>[0]> = {}) =>
  avisosDeLaHora({ ahora: AHORA, retos: [reto()], registros: [], ajustes: nada, enviados: new Set(), ...args });

describe('días por zona', () => {
  it('el día depende de la zona de cada quien', () => {
    expect(diaEnZona(new Date('2026-12-16T05:30:00Z'), 'America/Mexico_City')).toBe('2026-12-15');
    expect(diaEnZona(new Date('2026-12-16T05:30:00Z'), 'Europe/Madrid')).toBe('2026-12-16');
    expect(diaEnZona(new Date('2026-12-16T05:30:00Z'), 'Marte/Olympus')).toBe('2026-12-15');
  });
});

describe('fin del reto', () => {
  it('termina el reto que ya pasó su fecha y no avisa nada más de él', () => {
    const r = correr({ retos: [reto({ ends_on: '2026-12-15' })], registros: cumplen('2026-11-02', LUNES) });
    expect(r.terminar).toEqual(['r1']);
    expect(r.avisos).toEqual([]);
  });

  it('el último día todavía no se termina', () => {
    expect(correr({ retos: [reto({ ends_on: HOY })] }).terminar).toEqual([]);
  });

  it('quedan 3 días: una vez a cada quien, también en pausa', () => {
    const conPausa = reto({ ends_on: '2026-12-19', participants: [{ ...reto().participants[0] }, { ...reto().participants[1], status: 'paused' }] });
    const r = correr({ retos: [conPausa] });
    expect(r.avisos.filter((a) => a.kind === 'ending_soon').map((a) => a.recipient).sort()).toEqual(['ana', 'beto']);
    const otra = correr({ retos: [conPausa], enviados: new Set([llave('r1', 'ana', 'ending_soon'), llave('r1', 'beto', 'ending_soon')]) });
    expect(otra.avisos).toEqual([]);
  });
});

describe('racha juntos', () => {
  it('cada semana cumplida avisa a cada quien con el nombre del pal, una vez', () => {
    const registros = cumplen('2026-11-02', LUNES);
    const r = correr({ registros });
    const rachas = r.avisos.filter((a) => a.kind === 'streak' && a.key.startsWith('streak-w-'));
    // La semana anterior y la actual, para cada quien.
    expect(rachas.map((a) => [a.recipient, a.actor, a.key, a.payload.weeks])).toEqual([
      ['ana', 'beto', `streak-w-${sumarDias(LUNES, -7)}`, 6],
      ['ana', 'beto', `streak-w-${LUNES}`, 7],
      ['beto', 'ana', `streak-w-${sumarDias(LUNES, -7)}`, 6],
      ['beto', 'ana', `streak-w-${LUNES}`, 7],
    ]);
    const ya = new Set(rachas.map((a) => llave('r1', a.recipient, a.key)));
    expect(correr({ registros, enviados: ya }).avisos.filter((a) => a.key.startsWith('streak-w-'))).toEqual([]);
  });

  it('marca los hitos de semanas (4 = un mes)', () => {
    const registros = cumplen('2026-11-23', LUNES);
    const actual = correr({ registros }).avisos.find((a) => a.key === `streak-w-${LUNES}` && a.recipient === 'ana');
    expect(actual?.payload).toEqual({ weeks: 4, milestone: true });
  });

  it('si esta semana no han cumplido no avisa por ella; sin pal o en pausa, nada de racha', () => {
    const registros = cumplen('2026-11-02', sumarDias(LUNES, -7));
    expect(correr({ registros }).avisos.map((a) => a.key)).not.toContain(`streak-w-${LUNES}`);
    const solo = reto({ participants: [reto().participants[0], { ...reto().participants[1], status: 'invited', joined_at: null }] });
    expect(correr({ retos: [solo], registros }).avisos).toEqual([]);
    const pausa = reto({ participants: [reto().participants[0], { ...reto().participants[1], status: 'paused' }] });
    expect(correr({ retos: [pausa], registros }).avisos.filter((a) => a.recipient === 'beto')).toEqual([]);
  });

  it('días juntos: solo el hito más alto que falte, y los más chicos quedan cubiertos', () => {
    // 7 semanas × 2 días = 14 días juntos: pasa el hito de 10.
    const r = correr({ registros: cumplen('2026-11-02', LUNES), retos: [reto({ cadence: 'total' })] });
    expect(r.avisos).toEqual([
      { recipient: 'ana', actor: 'beto', kind: 'streak', challenge: 'r1', payload: { days: 10, milestone: true }, key: 'streak-d-10', cubre: [] },
      { recipient: 'beto', actor: 'ana', kind: 'streak', challenge: 'r1', payload: { days: 10, milestone: true }, key: 'streak-d-10', cubre: [] },
    ]);
    const muchos = cumplen('2026-01-05', LUNES);
    const grande = correr({ registros: muchos, retos: [reto({ cadence: 'total', starts_on: '2026-01-05' })] }).avisos.find((a) => a.recipient === 'ana');
    // 50 semanas × 2 días = 100 días juntos.
    expect(grande?.payload).toEqual({ days: 100, milestone: true });
    expect(grande?.cubre).toEqual(['streak-d-10', 'streak-d-25', 'streak-d-50']);
  });

  it('nada a quien está en horas de silencio (le llegará después)', () => {
    const noche = new Map([['beto', { time_zone: 'Europe/Madrid', quiet_start: '18:00', quiet_end: '23:00' }]]);
    // 18:00 UTC = 19:00 en Madrid: Beto está en silencio; Ana (CDMX, 12:00) no.
    const r = correr({ registros: cumplen('2026-11-02', LUNES), ajustes: noche, retos: [reto({ ends_on: '2026-12-19' })] });
    expect(new Set(r.avisos.map((a) => a.recipient))).toEqual(new Set(['ana']));
  });

  it('un reto terminado o sin semanas no hace nada', () => {
    expect(correr({ retos: [reto({ status: 'ended' })], registros: cumplen('2026-11-02', LUNES) })).toEqual({ terminar: [], avisos: [] });
  });
});
