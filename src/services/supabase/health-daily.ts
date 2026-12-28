import { getSupabase } from '@/lib/supabase';
import type { HealthDailyApi, SavedDailyTotals } from '@/services/contracts';
import { toError } from '@/services/supabase/errors';

type Fila = { day: string; steps: number | null; distance_m: number | null; active_kcal: number | null; source: SavedDailyTotals['source']; updated_at: string };

/** Totales diarios de Health Connect en `health_daily` (T430a): una fila por día, solo de la dueña por la RLS. */
export const supabaseHealthDaily: HealthDailyApi = {
  async list(userId, fromDay, toDay) {
    const { data, error } = await getSupabase()
      .from('health_daily')
      .select('day, steps, distance_m, active_kcal, source, updated_at')
      .eq('user_id', userId)
      .gte('day', fromDay)
      .lte('day', toDay)
      .order('day');
    if (error) throw toError(error);
    return ((data ?? []) as Fila[]).map((f) => ({
      date: f.day,
      steps: f.steps,
      distanceM: f.distance_m,
      activeKcal: f.active_kcal,
      source: f.source,
      updatedAt: f.updated_at,
    }));
  },

  async save(userId, days) {
    if (days.length === 0) return;
    const { error } = await getSupabase()
      .from('health_daily')
      .upsert(
        days.map((d) => ({ user_id: userId, day: d.date, steps: d.steps, distance_m: d.distanceM, active_kcal: d.activeKcal, source: d.source })),
        { onConflict: 'user_id,day' },
      );
    if (error) throw toError(error);
  },

  async clear(userId) {
    const { error } = await getSupabase().from('health_daily').delete().eq('user_id', userId);
    if (error) throw toError(error);
  },
};
