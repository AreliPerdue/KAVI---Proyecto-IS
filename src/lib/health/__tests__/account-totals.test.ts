/** Qué totales se guardan en la cuenta y cómo se arma la semana en la web (spec 11, RF-H10; T430a). */
import { hayTotalesGuardados, semanaGuardada, totalesParaGuardar } from '@/lib/health/account-totals';
import type { DailyTotals } from '@/services/health';

const dia = (date: string, steps: number | null, source: DailyTotals['source'] = 'health_connect'): DailyTotals => ({ date, steps, distanceM: null, activeKcal: null, source });

it('se guardan solo los días con algún número y nunca los datos de ejemplo', () => {
  expect(totalesParaGuardar([dia('2026-12-26', null), dia('2026-12-27', 0), dia('2026-12-28', 500, 'demo')])).toEqual([
    { date: '2026-12-27', steps: 0, distanceM: null, activeKcal: null, source: 'health_connect' },
  ]);
});

it('sabe si hay algo que mostrar', () => {
  expect(hayTotalesGuardados(undefined)).toBe(false);
  expect(hayTotalesGuardados([])).toBe(false);
  expect(hayTotalesGuardados([{ date: 'd', steps: null, distanceM: null, activeKcal: null, source: 'health_connect', updatedAt: 'x' }])).toBe(false);
  expect(hayTotalesGuardados([{ date: 'd', steps: 0, distanceM: null, activeKcal: null, source: 'health_connect', updatedAt: 'x' }])).toBe(true);
});

it('la semana rellena con vacío los días que no se guardaron', () => {
  const semana = semanaGuardada([{ date: '2026-12-27', steps: 9000, distanceM: 7000, activeKcal: 300, source: 'health_connect', updatedAt: 'x' }], ['2026-12-26', '2026-12-27']);
  expect(semana).toEqual([
    { date: '2026-12-26', steps: null, distanceM: null, activeKcal: null, source: 'health_connect' },
    { date: '2026-12-27', steps: 9000, distanceM: 7000, activeKcal: 300, source: 'health_connect' },
  ]);
});
