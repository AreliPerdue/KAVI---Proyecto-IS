/** Lo que cuenta en un reto (spec 14, RF-TG9 – RF-TG13; T416). */
import { checkinsDeEntreno, checkinsDeMovimiento, diaAbierto, minutosDeEntreno, planDeEntrenos, repsDeEntreno, retosDondeCuenta } from '@/lib/together/checkins';
import type { WorkoutDetail } from '@/services/contracts';
import type { ChallengeCheckin, ChallengeWithPeople, ParticipantStatus, WorkoutSet } from '@/types/domain';

const HOY = '2026-12-27';
const AYER = '2026-12-26';
const T = '2026-12-01T12:00:00.000Z';

function reto(id: string, extra: Partial<ChallengeWithPeople> = {}, miEstado: ParticipantStatus = 'active'): ChallengeWithPeople {
  return {
    id, created_by: 'yo', name: id, description: null, kind: 'workouts', unit: 'workouts', cadence: 'week', mode: 'personal', vs: false,
    game: 'none', shared_target: null, exercise_ids: [], starts_on: '2026-12-01', ends_on: null, bingo_size: null, bingo_win: null, bingo_shared: null, status: 'active', ended_at: null, created_at: T,
    participants: [
      { challenge_id: id, user_id: 'yo', role: 'owner', status: miEstado, target: 3, joined_at: T, created_at: T },
      { challenge_id: id, user_id: 'ana', role: 'member', status: 'active', target: 3, joined_at: T, created_at: T },
    ],
    pauses: [],
    ...extra,
  };
}

/** Mediodía local de ese día, para que el día local no dependa de la zona de la máquina de pruebas. */
const local = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).toISOString();

function serie(reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: `s${reps}${extra.set_type ?? ''}`, workout_exercise_id: 'e', sort_order: 0, set_type: 'working', intensifiers: [], target: null, rpe: null, rir: null,
    failure: null, tempo: null, rom: null, side: null, load_mods: null, gear: [], spotter: false, rest_after_sec: null, completed_at: T, notes: null,
    tags: [], from_legacy: false,
    segments: [{ reps, reps_left: null, reps_right: null } as WorkoutSet['segments'][number]],
    ...extra,
  };
}

function entreno(id: string, day: string, extra: Partial<WorkoutDetail> = {}): WorkoutDetail {
  return {
    id, activity_id: null, owner_id: 'yo', title: null, performed_at: local(day, 10), duration_minutes: null, notes: 'notas privadas', created_at: T,
    status: 'completed', ended_at: local(day, 11), bodyweight_kg: null, energy: null, pump: null, tags: [], updated_at: T, edited_at: null,
    exercises: [
      { id: 'e1', workout_id: id, position: 0, name: 'Sentadilla', exercise_id: 'squat', workout_sets: [serie(10), serie(8), serie(5, { set_type: 'warmup' })] } as WorkoutDetail['exercises'][number],
      { id: 'e2', workout_id: id, position: 1, name: 'Lagartija', exercise_id: 'pushup', workout_sets: [serie(12), serie(20, { completed_at: null })] } as WorkoutDetail['exercises'][number],
    ],
    groups: [],
    ...extra,
  };
}

function checkin(extra: Partial<ChallengeCheckin>): ChallengeCheckin {
  return {
    id: 'c', challenge_id: 'r1', user_id: 'yo', day: HOY, activity_type: 'gym', minutes: 60, reps: null, note: null, source: 'kavi', source_id: 'w1',
    created_at: T, updated_at: T, ...extra,
  };
}

describe('diaAbierto', () => {
  it('se corrige hoy y ayer, no antes', () => {
    expect(diaAbierto(HOY, HOY)).toBe(true);
    expect(diaAbierto(AYER, HOY)).toBe(true);
    expect(diaAbierto('2026-12-25', HOY)).toBe(false);
    expect(diaAbierto('2026-12-28', HOY)).toBe(false);
  });
});

describe('retosDondeCuenta', () => {
  it('solo retos activos, conmigo jugando y dentro de sus fechas', () => {
    const retos = [
      reto('si'),
      reto('pausa', {}, 'paused'),
      reto('invitada', {}, 'invited'),
      reto('terminado', { status: 'ended' }),
      reto('futuro', { starts_on: '2026-12-28' }),
      reto('acabó', { ends_on: AYER }),
    ];
    expect(retosDondeCuenta(retos, 'yo', HOY).map((r) => r.id)).toEqual(['si']);
    expect(retosDondeCuenta(retos, 'yo', AYER).map((r) => r.id)).toEqual(['si', 'acabó']);
  });
});

describe('entrenos de KAVI', () => {
  it('los minutos salen de inicio a fin, o de lo anotado', () => {
    expect(minutosDeEntreno(entreno('w', HOY))).toBe(60);
    expect(minutosDeEntreno({ performed_at: T, ended_at: null, duration_minutes: 25 })).toBe(25);
  });

  it('las reps son de series hechas, sin calentamiento, y solo de los ejercicios elegidos', () => {
    const w = entreno('w', HOY);
    expect(repsDeEntreno(w, [])).toBe(30);
    expect(repsDeEntreno(w, ['squat'])).toBe(18);
  });

  it('un entreno cuenta una vez en cada reto donde aplica, solo con el resumen', () => {
    const retos = [reto('r1'), reto('r2', { unit: 'reps', kind: 'reps', exercise_ids: ['pushup'] }), reto('r3', {}, 'paused')];
    const inputs = checkinsDeEntreno(entreno('w1', HOY), retos, 'yo', HOY);
    expect(inputs).toEqual([
      { challenge_id: 'r1', day: HOY, activity_type: 'gym', minutes: 60, reps: null, source: 'kavi', source_id: 'w1' },
      { challenge_id: 'r2', day: HOY, activity_type: 'gym', minutes: 60, reps: 12, source: 'kavi', source_id: 'w1' },
    ]);
    // RF-TG11: nada de notas, series ni pesos del entreno.
    expect(JSON.stringify(inputs)).not.toContain('notas privadas');
  });

  it('no cuenta si la sesión no terminó o el día ya cerró', () => {
    expect(checkinsDeEntreno(entreno('w', HOY, { status: 'active' }), [reto('r1')], 'yo', HOY)).toEqual([]);
    expect(checkinsDeEntreno(entreno('w', '2026-12-24'), [reto('r1')], 'yo', HOY)).toEqual([]);
  });
});

describe('Me moví', () => {
  it('crea un check-in por reto con el mismo id, y reps solo donde se suman', () => {
    const retos = [reto('r1'), reto('r2', { unit: 'reps' })];
    const inputs = checkinsDeMovimiento({ tipo: 'walk', minutos: 30, reps: 40, nota: '  al parque ', day: HOY }, retos, 'yo', 'm1');
    expect(inputs.map((i) => [i.challenge_id, i.source_id, i.source, i.reps, i.note])).toEqual([
      ['r1', 'm1', 'manual', null, 'al parque'],
      ['r2', 'm1', 'manual', 40, 'al parque'],
    ]);
  });

  it('sin retos ese día no crea nada', () => {
    expect(checkinsDeMovimiento({ tipo: 'yoga', minutos: 20, day: HOY }, [reto('r1', {}, 'paused')], 'yo', 'm1')).toEqual([]);
  });
});

describe('planDeEntrenos', () => {
  const retos = [reto('r1')];

  it('crea lo que falta y no repite lo que ya está igual', () => {
    const w = entreno('w1', HOY);
    expect(planDeEntrenos([w], retos, [], 'yo', HOY).guardar).toHaveLength(1);
    expect(planDeEntrenos([w], retos, [checkin({ minutes: 60 })], 'yo', HOY)).toEqual({ guardar: [], borrar: [] });
  });

  it('corrige los minutos si la sesión se editó y conserva la nota', () => {
    const plan = planDeEntrenos([entreno('w1', HOY)], retos, [checkin({ minutes: 45, note: '¡pierna!' })], 'yo', HOY);
    expect(plan.guardar).toEqual([expect.objectContaining({ minutes: 60, note: '¡pierna!', source_id: 'w1' })]);
  });

  it('quita el de un entreno descartado o borrado, pero no toca días cerrados, movimientos ni lo del pal', () => {
    const existentes = [
      checkin({ id: 'borrar' }),
      checkin({ id: 'viejo', day: '2026-12-20', source_id: 'w0' }),
      checkin({ id: 'mano', source: 'manual', source_id: 'm1' }),
      checkin({ id: 'pal', user_id: 'ana', source_id: 'w9' }),
    ];
    expect(planDeEntrenos([], retos, existentes, 'yo', HOY)).toEqual({ guardar: [], borrar: ['borrar'] });
  });

  it('si estoy en pausa no toca nada', () => {
    expect(planDeEntrenos([entreno('w1', HOY)], [reto('r1', {}, 'paused')], [checkin({ id: 'x', source_id: 'w2' })], 'yo', HOY)).toEqual({ guardar: [], borrar: [] });
  });
});
