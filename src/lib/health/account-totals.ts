import type { SavedDailyTotals } from '@/services/contracts';
import type { DailyTotals } from '@/services/health';

/**
 * Qué días se guardan en la cuenta (spec 11, RF-H10, S8): solo los de una plataforma real (nunca los datos de ejemplo
 * del demo) y solo los que traen algún número; un día sin permiso para nada no se sube.
 */
export function totalesParaGuardar(dias: readonly DailyTotals[]): Omit<SavedDailyTotals, 'updatedAt'>[] {
  return dias
    .filter((d) => d.source === 'health_connect' || d.source === 'healthkit')
    .filter((d) => d.steps !== null || d.distanceM !== null || d.activeKcal !== null)
    .map((d) => ({ date: d.date, steps: d.steps, distanceM: d.distanceM, activeKcal: d.activeKcal, source: d.source as SavedDailyTotals['source'] }));
}

/** ¿Hay algo guardado que mostrar en la web? */
export function hayTotalesGuardados(dias: readonly SavedDailyTotals[] | undefined): boolean {
  return !!dias && dias.some((d) => d.steps !== null || d.distanceM !== null || d.activeKcal !== null);
}

/** Los 7 días que pinta Actividad, con los que falten en blanco (`null`), del más viejo a hoy. */
export function semanaGuardada(dias: readonly SavedDailyTotals[], fechas: readonly string[]): DailyTotals[] {
  const porDia = new Map(dias.map((d) => [d.date, d]));
  return fechas.map((date) => {
    const d = porDia.get(date);
    return { date, steps: d?.steps ?? null, distanceM: d?.distanceM ?? null, activeKcal: d?.activeKcal ?? null, source: d?.source ?? 'health_connect' };
  });
}
