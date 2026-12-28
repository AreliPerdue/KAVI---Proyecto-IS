/** Cómo se ve el avance de un reto (spec 14, RF-TG32 – RF-TG37). */
import {
  diaDelReto,
  minutosDeLaSemana,
  misRegistrosDeHoy,
  quienVaArriba,
  registrosDeCadaQuien,
  resumenDeRacha,
  semanaEnCirculos,
} from '@/lib/together/progress';
import type { ChallengeCheckin, ChallengeWithPeople } from '@/types/domain';

const YO = 'yo';
const ANA = 'ana';
// El lunes 4 de enero de 2027 empieza el reto.
const D = (n: number) => {
  const d = new Date(2027, 0, 4 + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const unido = new Date(2027, 0, 4, 9).toISOString();
const a = (n: number, h = 12) => new Date(2027, 0, 4 + n, h).toISOString();

function reto(extra: Partial<ChallengeWithPeople> = {}): ChallengeWithPeople {
  return {
    id: 'r', created_by: YO, name: 'Moverse', description: null, kind: 'active_days', unit: 'days', cadence: 'week',
    mode: 'personal', vs: false, game: 'none', shared_target: null, exercise_ids: [], starts_on: D(0), ends_on: null,
    bingo_size: null, bingo_win: null, bingo_shared: null, status: 'active', ended_at: null, created_at: unido,
    participants: [
      { challenge_id: 'r', user_id: YO, role: 'owner', status: 'active', target: 3, joined_at: unido, created_at: unido },
      { challenge_id: 'r', user_id: ANA, role: 'member', status: 'active', target: 2, joined_at: unido, created_at: unido },
    ],
    pauses: [],
    ...extra,
  };
}

let n = 0;
const chk = (user: string, day: string, extra: Partial<ChallengeCheckin> = {}): ChallengeCheckin => {
  n += 1;
  return {
    id: `c${n}`, challenge_id: 'r', user_id: user, day, activity_type: 'walk', minutes: 30, reps: null, note: null,
    source: 'manual', source_id: `s${n}`, created_at: unido, updated_at: unido, ...extra,
  };
};

describe('la semana en círculos (RF-TG32)', () => {
  it('marca los días con registro, hoy y los que faltan, de lunes a domingo', () => {
    const dias = semanaEnCirculos(reto(), [chk(YO, D(0)), chk(YO, D(2)), chk(ANA, D(1))], YO, D(3));
    expect(dias.map((x) => x.dia)).toEqual([D(0), D(1), D(2), D(3), D(4), D(5), D(6)]);
    expect(dias.map((x) => x.estado)).toEqual(['hecho', 'vacio', 'hecho', 'vacio', 'vacio', 'vacio', 'vacio']);
    expect(dias.map((x) => x.hoy)).toEqual([false, false, false, true, false, false, false]);
    expect(dias.filter((x) => x.futuro).map((x) => x.dia)).toEqual([D(4), D(5), D(6)]);
  });

  it('los días en pausa llevan guion y los de antes de empezar o después del fin quedan fuera', () => {
    const r = reto({
      starts_on: D(1),
      ends_on: D(5),
      pauses: [{ id: 'p', challenge_id: 'r', user_id: YO, from_at: a(2), to_at: a(3) }],
    });
    const dias = semanaEnCirculos(r, [chk(YO, D(4))], YO, D(4));
    expect(dias.map((x) => x.estado)).toEqual(['fuera', 'vacio', 'pausa', 'pausa', 'hecho', 'vacio', 'fuera']);
  });

  it('una pausa que sigue abierta no marca los días que no han llegado', () => {
    const r = reto({ pauses: [{ id: 'p', challenge_id: 'r', user_id: YO, from_at: a(1), to_at: null }] });
    expect(semanaEnCirculos(r, [], YO, D(2)).map((x) => x.estado)).toEqual(['vacio', 'pausa', 'pausa', 'vacio', 'vacio', 'vacio', 'vacio']);
  });
});

describe('"Día 22 de 60" (RF-TG34)', () => {
  it('con fin cuenta el día y la fracción; sin fin solo el día', () => {
    expect(diaDelReto(reto({ ends_on: D(59) }), D(21))).toEqual({ dia: 22, total: 60, fraccion: 22 / 60 });
    expect(diaDelReto(reto(), D(21))).toEqual({ dia: 22, total: null, fraccion: null });
  });

  it('no pasa del último día ni cuenta antes de empezar', () => {
    expect(diaDelReto(reto({ ends_on: D(6) }), D(20))).toEqual({ dia: 7, total: 7, fraccion: 1 });
    expect(diaDelReto(reto({ status: 'ended', ended_at: a(9) }), D(20))?.dia).toBe(10);
    expect(diaDelReto(reto({ starts_on: D(5) }), D(2))).toBeNull();
  });
});

describe('Racha · Total · Mejor (RF-TG33)', () => {
  it('con los dos: racha y mejor en semanas, y los días que se movieron los dos', () => {
    const lista = [chk(YO, D(0)), chk(ANA, D(0)), chk(YO, D(1)), chk(ANA, D(2)), chk(YO, D(2)), chk(YO, D(3))];
    const r = resumenDeRacha(reto({ participants: reto().participants.map((p) => ({ ...p, target: 1 })) }), lista, YO, D(3));
    expect(r.juntos).toBe(true);
    expect(r.dias).toBe(2);
    expect(r.racha).toBe(1);
    expect(r.mejor).toBe(1);
  });

  it('si el pal no ha aceptado solo se ven mis días', () => {
    const solo = reto({ participants: [reto().participants[0], { ...reto().participants[1], status: 'invited', joined_at: null }] });
    expect(resumenDeRacha(solo, [chk(YO, D(0)), chk(YO, D(0)), chk(YO, D(1)), chk(ANA, D(1))], YO, D(2))).toEqual({
      racha: null, mejor: null, dias: 2, juntos: false,
    });
  });
});

it('"Hoy ya te moviste" junta solo mis registros de hoy (RF-TG35)', () => {
  const hoy = chk(YO, D(3));
  expect(misRegistrosDeHoy(reto(), [chk(YO, D(2)), hoy, chk(ANA, D(3)), chk(YO, D(3), { challenge_id: 'otro' })], YO, D(3))).toEqual([hoy]);
});

describe('registros de cada quien y la corona (RF-TG36)', () => {
  it('cuenta el total y los de esta semana', () => {
    const lista = [chk(YO, D(0)), chk(YO, D(8)), chk(YO, D(9)), chk(ANA, D(1))];
    expect(registrosDeCadaQuien(reto(), lista, D(9))).toEqual([
      { user_id: YO, total: 3, semana: 2 },
      { user_id: ANA, total: 1, semana: 0 },
    ]);
  });

  it('la corona va con quien lleva más porcentaje, nunca en empate ni en cero', () => {
    expect(quienVaArriba([{ user_id: YO, puntos: 0.5 }, { user_id: ANA, puntos: 0.8 }])).toBe(ANA);
    expect(quienVaArriba([{ user_id: YO, puntos: 0.5 }, { user_id: ANA, puntos: 0.5 }])).toBeNull();
    expect(quienVaArriba([{ user_id: YO, puntos: 0 }, { user_id: ANA, puntos: 0 }])).toBeNull();
    expect(quienVaArriba(null)).toBeNull();
  });
});

it('la semana en barras suma los minutos de cada quien por día (RF-TG37)', () => {
  const lista = [chk(YO, D(0), { minutes: 20 }), chk(YO, D(0), { minutes: 15 }), chk(ANA, D(0), { minutes: 40 }), chk(ANA, D(2), { minutes: null })];
  const semana = minutosDeLaSemana(reto(), lista, D(3));
  expect(semana).toHaveLength(7);
  expect(semana[0]).toEqual({ dia: D(0), porPersona: [{ user_id: YO, minutos: 35 }, { user_id: ANA, minutos: 40 }], total: 75 });
  expect(semana[2].total).toBe(0);
});
