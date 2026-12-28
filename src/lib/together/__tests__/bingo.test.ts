/** Bingo (spec 14, RF-TG17 – RF-TG19; T419). */
import { ACTIVIDADES_SEGURAS } from '@/constants/together-activities';
import { casillaLibre, estadoBingo, ganadorVs, gruposGanadores, miTablero, tableroAlAzar } from '@/lib/together/bingo';
import type { BingoBoard, BingoSize, ChallengeWithPeople } from '@/types/domain';

/** Generador fijo para que el azar se pueda probar. */
function semilla(n: number) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function tablero(lado: BingoSize, marcas: Record<number, string> = {}, extra: Partial<BingoBoard> = {}): BingoBoard {
  const libre = casillaLibre(lado);
  return {
    id: 'b', challenge_id: 'r1', owner_id: 'yo', created_by: 'yo', started_at: null, created_at: '',
    squares: [...Array(lado * lado).keys()].map((p) => ({
      id: `q${p}`, board_id: 'b', position: p, activity_id: p === libre ? null : `a${p}`,
      checkin_id: marcas[p] ? `c${p}` : null, marked_by: marcas[p] ? 'yo' : null, marked_at: marcas[p] ?? null,
    })),
    ...extra,
  };
}

describe('tableroAlAzar (RF-TG17)', () => {
  it('actividades distintas de la lista segura, con el centro libre en tableros impares', () => {
    for (const lado of [3, 4, 5] as const) {
      const t = tableroAlAzar(lado, semilla(lado));
      expect(t).toHaveLength(lado * lado);
      const ids = t.filter((x): x is string => x !== null);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(ACTIVIDADES_SEGURAS.some((a) => a.id === id)).toBe(true);
      expect(t.filter((x) => x === null)).toHaveLength(lado % 2);
      if (lado % 2) expect(t[casillaLibre(lado)]).toBeNull();
    }
  });

  it('cambia con el azar', () => {
    expect(tableroAlAzar(4, semilla(1))).not.toEqual(tableroAlAzar(4, semilla(2)));
  });
});

describe('gruposGanadores', () => {
  it('línea son filas y columnas; diagonal, las dos; esquinas y lleno, uno', () => {
    expect(gruposGanadores(3, 'line')).toHaveLength(6);
    expect(gruposGanadores(3, 'line')).toContainEqual([0, 1, 2]);
    expect(gruposGanadores(3, 'line')).toContainEqual([0, 3, 6]);
    expect(gruposGanadores(4, 'diagonal')).toEqual([[0, 5, 10, 15], [3, 6, 9, 12]]);
    expect(gruposGanadores(5, 'corners')).toEqual([[0, 4, 20, 24]]);
    expect(gruposGanadores(3, 'full')[0]).toHaveLength(9);
  });
});

describe('estadoBingo (RF-TG19)', () => {
  it('cuenta lo hecho y lo que falta; la libre ayuda', () => {
    const e = estadoBingo(tablero(3, { 3: '2027-01-01T10:00:00Z' }), 3, 'line');
    expect(e).toEqual({ hechas: 1, total: 8, faltan: 1, completoEn: null });
  });

  it('el Bingo llega con la marca que cierra el primer grupo', () => {
    const t = tablero(3, { 0: '2027-01-01T10:00:00Z', 2: '2027-01-03T10:00:00Z', 1: '2027-01-02T10:00:00Z', 8: '2027-01-01T09:00:00Z' });
    expect(estadoBingo(t, 3, 'line')).toEqual(expect.objectContaining({ faltan: 0, completoEn: '2027-01-03T10:00:00Z' }));
    // Diagonal 0-4-8: con la libre del centro, ya estaba desde la marca del 0.
    expect(estadoBingo(t, 3, 'diagonal').completoEn).toBe('2027-01-01T10:00:00Z');
    expect(estadoBingo(t, 3, 'corners').faltan).toBe(1);
  });
});

describe('miTablero y ganadorVs', () => {
  const reto = (extra: Partial<ChallengeWithPeople> = {}) =>
    ({ id: 'r1', vs: true, bingo_shared: false, bingo_size: 3, bingo_win: 'line', ...extra }) as ChallengeWithPeople;

  it('encuentra el mío o el compartido', () => {
    const mio = tablero(3);
    const compartido = tablero(3, {}, { id: 'c', owner_id: null });
    expect(miTablero(reto(), [compartido, mio], 'yo')?.id).toBe('b');
    expect(miTablero(reto({ bingo_shared: true }), [mio, compartido], 'yo')?.id).toBe('c');
    expect(miTablero(reto(), [], 'yo')).toBeNull();
  });

  it('en VS gana quien completa primero', () => {
    const mio = tablero(3, { 0: '2027-01-02T00:00:00Z', 1: '2027-01-02T00:00:00Z', 2: '2027-01-05T00:00:00Z' });
    const deAna = tablero(3, { 6: '2027-01-01T00:00:00Z', 7: '2027-01-03T00:00:00Z', 8: '2027-01-04T00:00:00Z' }, { id: 'a', owner_id: 'ana' });
    expect(ganadorVs(reto(), [mio, deAna])).toEqual({ user_id: 'ana', en: '2027-01-04T00:00:00Z' });
    expect(ganadorVs(reto({ vs: false }), [mio, deAna])).toBeNull();
    expect(ganadorVs(reto(), [tablero(3)])).toBeNull();
  });
});
