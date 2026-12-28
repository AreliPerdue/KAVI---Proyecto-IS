/** RF-H9: la ayuda de Health Connect sale sola solo si KAVI puede leer pasos y no llegó ninguno en la semana. */
import { faltanPasos } from '@/lib/health/steps-help';
import { NO_PERMISSIONS, type DailyTotals } from '@/services/health';

const dia = (date: string, steps: number | null): DailyTotals => ({ date, steps, distanceM: null, activeKcal: null, source: 'health_connect' });
const CON = { ...NO_PERMISSIONS, steps: true };

it('una semana sin ningún paso: falta que la otra app escriba', () => {
  expect(faltanPasos(CON, [dia('2026-12-27', 0), dia('2026-12-28', 0)])).toBe(true);
  expect(faltanPasos(CON, [dia('2026-12-27', null), dia('2026-12-28', 0)])).toBe(true);
});

it('con un solo día con pasos ya llegan', () => {
  expect(faltanPasos(CON, [dia('2026-12-27', 0), dia('2026-12-28', 312)])).toBe(false);
});

it('sin permiso de pasos o sin datos todavía no se adelanta', () => {
  expect(faltanPasos(NO_PERMISSIONS, [dia('2026-12-28', 0)])).toBe(false);
  expect(faltanPasos(undefined, [dia('2026-12-28', 0)])).toBe(false);
  expect(faltanPasos(CON, undefined)).toBe(false);
  expect(faltanPasos(CON, [])).toBe(false);
});
