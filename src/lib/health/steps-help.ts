import type { DailyTotals, HealthPermissions } from '@/services/health';

/**
 * ¿Hay que mostrar sola la ayuda de Health Connect? (spec 11, RF-H9). Si KAVI ya puede leer pasos y en toda la
 * semana no llegó ni uno, ninguna app los está mandando a Health Connect: casi siempre falta que la persona deje
 * a Samsung Health (o la app que los cuente) escribir ahí. Una semana entera en cero no pasa con un teléfono que
 * cuenta pasos, así que no se confunde con alguien que se movió poco.
 */
export function faltanPasos(permisos: HealthPermissions | undefined, dias: readonly DailyTotals[] | undefined): boolean {
  if (!permisos?.steps || !dias || dias.length === 0) return false;
  return dias.every((d) => !d.steps);
}
