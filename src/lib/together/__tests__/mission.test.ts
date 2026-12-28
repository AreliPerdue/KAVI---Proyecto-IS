/** Misión del día (spec 14, RF-TG21, RF-TG22; T418). */
import { ACTIVIDADES_DE_MISION, ACTIVIDADES_SEGURAS, actividadPorId } from '@/constants/together-activities';
import { en } from '@/i18n/en';
import { es } from '@/i18n/es';
import { cambioDelDia, idDeMision, misionDelDia, misionHecha } from '@/lib/together/mission';
import type { ChallengeCheckin } from '@/types/domain';

describe('lista de actividades seguras (RF-TG22)', () => {
  it('ids únicos, con nombre en español e inglés', () => {
    const ids = ACTIVIDADES_SEGURAS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(es.together.activities[id]).toBeTruthy();
      expect(en.together.activities[id]).toBeTruthy();
    }
    expect(Object.keys(es.together.activities).sort()).toEqual([...ids].sort());
  });

  it('alcanza para un Bingo de 5×5 y las misiones son cortas', () => {
    expect(ACTIVIDADES_SEGURAS.length).toBeGreaterThanOrEqual(24);
    expect(ACTIVIDADES_DE_MISION.length).toBeGreaterThanOrEqual(8);
    for (const a of ACTIVIDADES_DE_MISION) expect(a.minutos).toBeLessThanOrEqual(20);
    expect(actividadPorId('walk_10')?.tipo).toBe('walk');
    expect(actividadPorId('nada')).toBeUndefined();
  });
});

describe('misionDelDia', () => {
  it('es la misma para los dos: depende solo del reto y del día', () => {
    expect(misionDelDia('r1', '2027-01-04', false)).toBe(misionDelDia('r1', '2027-01-04', false));
    const semana = ['04', '05', '06', '07', '08', '09', '10'].map((d) => misionDelDia('r1', `2027-01-${d}`, false).id);
    // No es siempre la misma.
    expect(new Set(semana).size).toBeGreaterThan(1);
    for (const id of semana) expect(ACTIVIDADES_DE_MISION.some((a) => a.id === id)).toBe(true);
  });

  it('cambiarla da otra distinta, también fija', () => {
    for (const d of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']) {
      const day = `2027-02-${d}`;
      const original = misionDelDia('r9', day, false);
      const otra = misionDelDia('r9', day, true);
      expect(otra.id).not.toBe(original.id);
      expect(misionDelDia('r9', day, true)).toBe(otra);
    }
  });

  it('encuentra el cambio del día', () => {
    const swaps = [{ challenge_id: 'r1', day: '2027-01-04', swapped_by: 'ana', created_at: '' }];
    expect(cambioDelDia(swaps, 'r1', '2027-01-04')?.swapped_by).toBe('ana');
    expect(cambioDelDia(swaps, 'r1', '2027-01-05')).toBeNull();
    expect(cambioDelDia(swaps, 'r2', '2027-01-04')).toBeNull();
  });
});

describe('misionHecha', () => {
  it('un id por reto, día y persona; se sabe si ya la hizo cada quien', () => {
    expect(idDeMision('r1', '2027-01-04', 'yo')).toBe(idDeMision('r1', '2027-01-04', 'yo'));
    expect(idDeMision('r1', '2027-01-04', 'yo')).not.toBe(idDeMision('r1', '2027-01-04', 'ana'));
    expect(idDeMision('r1', '2027-01-04', 'yo')).not.toBe(idDeMision('r1', '2027-01-05', 'yo'));
    const c = { challenge_id: 'r1', user_id: 'yo', source_id: idDeMision('r1', '2027-01-04', 'yo') } as ChallengeCheckin;
    expect(misionHecha([c], 'r1', '2027-01-04', 'yo')).toBe(true);
    expect(misionHecha([c], 'r1', '2027-01-04', 'ana')).toBe(false);
    expect(misionHecha([c], 'r1', '2027-01-05', 'yo')).toBe(false);
  });
});
