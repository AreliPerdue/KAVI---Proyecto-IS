import type { HealthDailyApi, SavedDailyTotals } from '@/services/contracts';
import { toDayKey } from '@/lib/dates';
import { DEMO_USER, delay } from '@/services/demo/store';

/** Totales diarios de Health Connect en el demo (T430a): en memoria, por persona y día. */
const guardados = new Map<string, Map<string, SavedDailyTotals>>();

/** Una semana que "guardó el teléfono" de la cuenta demo, para ver Actividad en la web (RF-H10). */
function sembrar(): void {
  const pasos = [6400, 9100, 4300, 11200, 7800, 3000, 5200];
  const ahora = new Date();
  const dias = new Map<string, SavedDailyTotals>();
  pasos.forEach((p, i) => {
    const date = toDayKey(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - (pasos.length - 1 - i)));
    dias.set(date, { date, steps: p, distanceM: Math.round(p * 0.75), activeKcal: Math.round(p * 0.04), source: 'health_connect', updatedAt: ahora.toISOString() });
  });
  guardados.set(DEMO_USER.id, dias);
}

sembrar();

export const demoHealthDaily: HealthDailyApi = {
  async list(userId, fromDay, toDay) {
    await delay(50);
    return [...(guardados.get(userId)?.values() ?? [])].filter((d) => d.date >= fromDay && d.date <= toDay).sort((a, b) => a.date.localeCompare(b.date));
  },
  async save(userId, days) {
    await delay(50);
    const mios = guardados.get(userId) ?? new Map<string, SavedDailyTotals>();
    const ahora = new Date().toISOString();
    for (const d of days) mios.set(d.date, { ...d, updatedAt: ahora });
    guardados.set(userId, mios);
  },
  async clear(userId) {
    await delay(50);
    guardados.delete(userId);
  },
};
