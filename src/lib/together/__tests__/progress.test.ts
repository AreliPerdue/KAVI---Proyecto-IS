/** Cálculos de Fitness Together (spec 14, RF-TG6, RF-TG13 – RF-TG16, RF-TG20). */
import { avanceDe, marcadorVs, medidor, rachaJuntos, semanasEntre, valorEn } from '@/lib/together/progress';
import type { ChallengeCheckin, ChallengeWithPeople } from '@/types/domain';

const YO = 'yo';
const ANA = 'ana';

// Lunes 4 de enero de 2027 en adelante.
const L = (semana: number, dia = 0) => {
  const d = new Date(2027, 0, 4 + semana * 7 + dia);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const unido = new Date(2027, 0, 4, 9).toISOString();

function reto(extra: Partial<ChallengeWithPeople> = {}): ChallengeWithPeople {
  return {
    id: 'r',
    created_by: YO,
    name: 'Moverse',
    description: null,
    kind: 'active_days',
    unit: 'days',
    cadence: 'week',
    mode: 'personal',
    vs: false,
    game: 'none',
    shared_target: null,
    exercise_ids: [],
    starts_on: L(0),
    ends_on: null,
    bingo_size: null,
    bingo_win: null,
    bingo_shared: null,
    status: 'active',
    ended_at: null,
    created_at: unido,
    participants: [
      { challenge_id: 'r', user_id: YO, role: 'owner', status: 'active', target: 3, joined_at: unido, created_at: unido },
      { challenge_id: 'r', user_id: ANA, role: 'member', status: 'active', target: 2, joined_at: unido, created_at: unido },
    ],
    pauses: [],
    ...extra,
  };
}

let n = 0;
function chk(user: string, day: string, extra: Partial<ChallengeCheckin> = {}): ChallengeCheckin {
  n += 1;
  return {
    id: `c${n}`,
    challenge_id: 'r',
    user_id: user,
    day,
    activity_type: 'walk',
    minutes: 30,
    reps: null,
    note: null,
    source: 'manual',
    source_id: `s${n}`,
    created_at: unido,
    updated_at: unido,
    ...extra,
  };
}

/** Semana cumplida por las dos: yo 3 días, Ana 2. */
const cumple = (s: number) => [chk(YO, L(s, 0)), chk(YO, L(s, 2)), chk(YO, L(s, 4)), chk(ANA, L(s, 1)), chk(ANA, L(s, 3))];

describe('valorEn', () => {
  it('cuenta días distintos, entrenos, minutos o repeticiones', () => {
    const cs = [chk(YO, L(0), { minutes: 20, reps: 15 }), chk(YO, L(0), { minutes: 40, reps: 10 }), chk(YO, L(0, 1), { minutes: null })];
    expect(valorEn('days', cs)).toBe(2);
    expect(valorEn('workouts', cs)).toBe(3);
    expect(valorEn('minutes', cs)).toBe(60);
    expect(valorEn('reps', cs)).toBe(25);
  });
});

describe('avanceDe', () => {
  it('meta semanal: solo la semana de hoy, con tope en 100 %', () => {
    const cs = [...cumple(0), chk(YO, L(1, 0)), chk(YO, L(1, 1)), chk(YO, L(1, 2)), chk(YO, L(1, 3))];
    expect(avanceDe(reto(), cs, YO, L(1, 4))).toEqual({ valor: 4, meta: 3, fraccion: 1 });
    expect(avanceDe(reto(), cs, ANA, L(1, 4))).toEqual({ valor: 0, meta: 2, fraccion: 0 });
  });

  it('meta total: todo el reto', () => {
    const r = reto({ cadence: 'total', unit: 'minutes', kind: 'minutes' });
    r.participants[0].target = 120;
    expect(avanceDe(r, [chk(YO, L(0)), chk(YO, L(1)), chk(YO, L(2))], YO, L(2)).fraccion).toBe(0.75);
  });
});

describe('medidor (RF-TG20)', () => {
  it('suma lo de los dos y guarda el aporte de cada quien', () => {
    const r = reto({ mode: 'together', unit: 'minutes', kind: 'minutes', cadence: 'total', shared_target: 200 });
    const m = medidor(r, [chk(YO, L(0), { minutes: 50 }), chk(ANA, L(0), { minutes: 70 })], L(0));
    expect(m).toEqual({ total: 120, meta: 200, fraccion: 0.6, aportes: [{ user_id: YO, valor: 50 }, { user_id: ANA, valor: 70 }] });
  });

  it('no aplica a metas personales', () => {
    expect(medidor(reto(), [], L(0))).toBeNull();
  });
});

describe('VS por porcentaje (RF-TG6)', () => {
  it('meta 4 contra meta 2: tres de cuatro pierde contra dos de dos', () => {
    const r = reto({ vs: true });
    r.participants[0].target = 4;
    const cs = [chk(YO, L(0, 0)), chk(YO, L(0, 1)), chk(YO, L(0, 2)), chk(ANA, L(0, 0)), chk(ANA, L(0, 1))];
    expect(marcadorVs(r, cs, L(0, 6))).toEqual([{ user_id: YO, puntos: 0.75 }, { user_id: ANA, puntos: 1 }]);
  });

  it('hacer de más no da ventaja: cada semana vale hasta 100 %', () => {
    const r = reto({ vs: true });
    const cs = [...[0, 1, 2, 3, 4, 5, 6].map((d) => chk(YO, L(0, d))), chk(ANA, L(0, 0)), chk(ANA, L(0, 1))];
    expect(marcadorVs(r, cs, L(0, 6))).toEqual([{ user_id: YO, puntos: 1 }, { user_id: ANA, puntos: 1 }]);
  });

  it('sin VS no hay marcador', () => {
    expect(marcadorVs(reto(), [], L(0))).toBeNull();
  });
});

describe('racha juntos (RF-TG14 – RF-TG16)', () => {
  it('suma las semanas en que cumplieron las dos', () => {
    const r = rachaJuntos(reto(), [...cumple(0), ...cumple(1), ...cumple(2)], L(3, 0));
    expect(r?.actual).toBe(3);
    expect(r?.semanas.at(-1)?.estado).toBe('en_curso');
  });

  it('la semana en curso suma en cuanto cumplen y no rompe mientras no', () => {
    expect(rachaJuntos(reto(), [...cumple(0), ...cumple(1)], L(1, 5))?.actual).toBe(2);
    expect(rachaJuntos(reto(), [...cumple(0)], L(1, 5))?.actual).toBe(1);
  });

  it('la primera semana fallida del mes usa la gracia; la segunda reinicia, pero la mejor queda', () => {
    const cs = [...cumple(0), ...cumple(1), ...cumple(3)];
    const r = rachaJuntos(reto(), cs, L(5, 0));
    // Semana 2 (18 ene) gracia, semana 4 (1 feb) es otro mes: también gracia.
    expect(r?.semanas.map((s) => s.estado)).toEqual(['cumplida', 'cumplida', 'gracia', 'cumplida', 'gracia', 'en_curso']);
    expect(r?.actual).toBe(3);

    const rota = rachaJuntos(reto(), [...cumple(0), ...cumple(1)], L(4, 0));
    expect(rota?.semanas.map((s) => s.estado)).toEqual(['cumplida', 'cumplida', 'gracia', 'rota', 'en_curso']);
    expect(rota?.actual).toBe(0);
    expect(rota?.mejor).toBe(2);
  });

  it('una semana con pausa se congela: ni suma ni gasta gracia', () => {
    const pausado = reto({
      pauses: [{ id: 'p', challenge_id: 'r', user_id: ANA, from_at: new Date(2027, 0, 12, 10).toISOString(), to_at: new Date(2027, 0, 14, 10).toISOString() }],
    });
    const r = rachaJuntos(pausado, [...cumple(0), ...cumple(2)], L(3, 0));
    expect(r?.semanas.map((s) => s.estado)).toEqual(['cumplida', 'pausa', 'cumplida', 'en_curso']);
    expect(r?.actual).toBe(2);
  });

  it('la primera semana incompleta no rompe', () => {
    const r = rachaJuntos(reto({ starts_on: L(0, 3) }), [...cumple(1)], L(2, 0));
    expect(r?.semanas.map((s) => s.estado)).toEqual(['parcial', 'cumplida', 'en_curso']);
  });

  it('empieza cuando ya estaban las dos', () => {
    const tarde = reto();
    tarde.participants[1].joined_at = new Date(2027, 0, 13, 9).toISOString();
    const r = rachaJuntos(tarde, [...cumple(2)], L(3, 0));
    expect(r?.semanas.map((s) => s.estado)).toEqual(['parcial', 'cumplida', 'en_curso']);
  });

  it('modo Juntos: cumple cuando la suma llega a la meta compartida', () => {
    const r = reto({ mode: 'together', unit: 'minutes', kind: 'minutes', shared_target: 100 });
    const cs = [chk(YO, L(0), { minutes: 40 }), chk(ANA, L(0, 1), { minutes: 60 })];
    expect(rachaJuntos(r, cs, L(1, 0))?.semanas[0].estado).toBe('cumplida');
  });

  it('mientras el pal no acepta no hay racha; con meta total no aplica', () => {
    const invitado = reto();
    invitado.participants[1] = { ...invitado.participants[1], status: 'invited', joined_at: null };
    expect(rachaJuntos(invitado, [], L(1))).toEqual({ actual: 0, mejor: 0, semanas: [] });
    expect(rachaJuntos(reto({ cadence: 'total' }), [], L(1))).toBeNull();
  });

  it('un reto terminado deja de contar el día que terminó', () => {
    const r = reto({ status: 'ended', ended_at: new Date(2027, 0, 20, 12).toISOString() });
    expect(rachaJuntos(r, [...cumple(0), ...cumple(1)], L(6))?.semanas.map((s) => s.estado)).toEqual(['cumplida', 'cumplida', 'parcial']);
  });
});

describe('semanasEntre', () => {
  it('lunes de cada semana, ambos extremos incluidos', () => {
    expect(semanasEntre(L(0, 3), L(2, 1))).toEqual([L(0), L(1), L(2)]);
    expect(semanasEntre(L(2), L(0))).toEqual([]);
  });
});
