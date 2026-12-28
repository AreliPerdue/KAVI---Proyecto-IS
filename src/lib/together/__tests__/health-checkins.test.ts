/** Entrenos de otras apps que cuentan solos en Together (spec 14, RF-TG9a, P-3; T430b). */
import { checkinsDeSesion, idDeSesion, planDeSesiones, planDeEntrenos, tipoDeSesion, type SesionDeOtraApp } from '@/lib/together/checkins';
import type { ChallengeCheckin, ChallengeWithPeople, Workout } from '@/types/domain';

const HOY = '2026-12-27';
const AYER = '2026-12-26';
const T = '2026-12-01T12:00:00.000Z';

function reto(id: string, extra: Partial<ChallengeWithPeople> = {}): ChallengeWithPeople {
  return {
    id, created_by: 'yo', name: id, description: null, kind: 'workouts', unit: 'workouts', cadence: 'week', mode: 'personal', vs: false,
    game: 'none', shared_target: null, exercise_ids: [], starts_on: '2026-12-01', ends_on: null, bingo_size: null, bingo_win: null, bingo_shared: null, status: 'active', ended_at: null, created_at: T,
    participants: [
      { challenge_id: id, user_id: 'yo', role: 'owner', status: 'active', target: 3, joined_at: T, created_at: T },
      { challenge_id: id, user_id: 'ana', role: 'member', status: 'active', target: 3, joined_at: T, created_at: T },
    ],
    pauses: [],
    ...extra,
  };
}

/** Hora local de ese día, para que el día no dependa de la zona de la máquina de pruebas. */
const local = (day: string, h: number, m = 0) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).toISOString();

const sesion = (id: string, day: string, h: number, minutos: number, kind = 'walking'): SesionDeOtraApp => ({
  id, kind, startAt: local(day, h), endAt: new Date(new Date(local(day, h)).getTime() + minutos * 60_000).toISOString(),
});

type Entreno = Pick<Workout, 'id' | 'status' | 'performed_at' | 'ended_at' | 'duration_minutes'>;
const entreno = (id: string, day: string, h: number, minutos: number, status: Workout['status'] = 'completed'): Entreno => ({
  id, status, performed_at: local(day, h), ended_at: new Date(new Date(local(day, h)).getTime() + minutos * 60_000).toISOString(), duration_minutes: null,
});

function checkin(extra: Partial<ChallengeCheckin>): ChallengeCheckin {
  return {
    id: 'c', challenge_id: 'r1', user_id: 'yo', day: HOY, activity_type: 'walk', minutes: 30, reps: null, note: null, source: 'health',
    source_id: idDeSesion('hc1'), created_at: T, updated_at: T, ...extra,
  };
}

describe('tipoDeSesion', () => {
  it('lleva cada tipo de Health Connect al de Together; lo desconocido es "other"', () => {
    expect(tipoDeSesion('walking')).toBe('walk');
    expect(tipoDeSesion('treadmill')).toBe('run');
    expect(tipoDeSesion('pilates')).toBe('yoga');
    expect(tipoDeSesion('strength')).toBe('gym');
    expect(tipoDeSesion('tennis')).toBe('sport');
    expect(tipoDeSesion('elliptical')).toBe('other');
    expect(tipoDeSesion('lo-que-sea')).toBe('other');
  });
});

describe('checkinsDeSesion', () => {
  it('solo tipo y minutos, en cada reto donde cuenta, con un id fijo por sesión', () => {
    const r = checkinsDeSesion(sesion('hc1', HOY, 8, 42, 'yoga'), [reto('r1'), reto('r2', { status: 'ended' })], 'yo', HOY);
    expect(r).toEqual([
      { challenge_id: 'r1', day: HOY, activity_type: 'yoga', minutes: 42, reps: null, note: null, source: 'health', source_id: idDeSesion('hc1') },
    ]);
    expect(idDeSesion('hc1')).toBe(idDeSesion('hc1'));
    expect(idDeSesion('hc1')).not.toBe(idDeSesion('hc2'));
    expect(idDeSesion('hc1')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('nada si el día ya cerró o si dura menos de un minuto', () => {
    expect(checkinsDeSesion(sesion('hc1', '2026-12-25', 8, 30), [reto('r1')], 'yo', HOY)).toEqual([]);
    expect(checkinsDeSesion(sesion('hc1', HOY, 8, 0), [reto('r1')], 'yo', HOY)).toEqual([]);
  });
});

describe('planDeSesiones', () => {
  const retos = [reto('r1')];

  it('cuenta la sesión de otra app una sola vez: leerla otra vez no escribe nada', () => {
    const s = sesion('hc1', HOY, 8, 30);
    expect(planDeSesiones([s], [], retos, [], 'yo', HOY).guardar).toHaveLength(1);
    expect(planDeSesiones([s], [], retos, [checkin({})], 'yo', HOY)).toEqual({ guardar: [], borrar: [] });
  });

  it('si se traslapa al menos la mitad con un entreno de KAVI, cuenta solo el de KAVI', () => {
    const s = sesion('hc1', HOY, 10, 60, 'strength');
    expect(planDeSesiones([s], [entreno('w1', HOY, 10, 50)], retos, [], 'yo', HOY).guardar).toEqual([]);
    // Un entreno sin terminar todavía no es "el mismo".
    expect(planDeSesiones([s], [entreno('w1', HOY, 10, 50, 'active')], retos, [], 'yo', HOY).guardar).toHaveLength(1);
    // Otra hora del día: son dos cosas distintas.
    expect(planDeSesiones([s], [entreno('w1', HOY, 18, 50)], retos, [], 'yo', HOY).guardar).toHaveLength(1);
  });

  it('corrige los minutos si la otra app la editó y conserva la nota de la persona', () => {
    const plan = planDeSesiones([sesion('hc1', HOY, 8, 45)], [], retos, [checkin({ minutes: 30, note: 'con Ana' })], 'yo', HOY);
    expect(plan.guardar).toEqual([expect.objectContaining({ minutes: 45, note: 'con Ana', source: 'health' })]);
  });

  it('quita la de una sesión que ya no está, o que ahora es la misma que un entreno de KAVI', () => {
    expect(planDeSesiones([], [], retos, [checkin({ id: 'x' })], 'yo', HOY)).toEqual({ guardar: [], borrar: ['x'] });
    const s = sesion('hc1', HOY, 10, 60);
    expect(planDeSesiones([s], [entreno('w1', HOY, 10, 60)], retos, [checkin({ id: 'x' })], 'yo', HOY)).toEqual({ guardar: [], borrar: ['x'] });
  });

  it('no toca días cerrados, check-ins de pals ni los de KAVI o "Me moví"', () => {
    const existentes = [
      checkin({ id: 'viejo', day: '2026-12-20' }),
      checkin({ id: 'de-ana', user_id: 'ana' }),
      checkin({ id: 'kavi', source: 'kavi', source_id: 'w1', activity_type: 'gym' }),
      checkin({ id: 'manual', source: 'manual', source_id: 'm1' }),
    ];
    expect(planDeSesiones([], [], retos, existentes, 'yo', HOY)).toEqual({ guardar: [], borrar: [] });
    // Y al revés: el plan de KAVI no borra los de Health Connect.
    expect(planDeEntrenos([], retos, [checkin({ id: 'hc' })], 'yo', HOY)).toEqual({ guardar: [], borrar: [] });
  });

  it('una sesión de ayer todavía cuenta (RF-TG13)', () => {
    expect(planDeSesiones([sesion('hc1', AYER, 19, 25, 'running')], [], retos, [], 'yo', HOY).guardar).toEqual([
      expect.objectContaining({ day: AYER, activity_type: 'run', minutes: 25 }),
    ]);
  });
});
