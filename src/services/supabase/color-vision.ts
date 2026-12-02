import { getSupabase } from '@/lib/supabase';
import type { ColorVisionApi } from '@/services/contracts';
import { toError } from '@/services/supabase/errors';

/** El ajuste de daltonismo en `user_color_vision` (T387): una fila por persona, solo suya por la RLS. */
export const supabaseColorVision: ColorVisionApi = {
  async get(userId) {
    const { data, error } = await getSupabase().from('user_color_vision').select('settings').eq('owner_id', userId).maybeSingle();
    if (error) throw toError(error);
    return (data as { settings: unknown } | null)?.settings ?? null;
  },

  async save(userId, settings) {
    const { error } = await getSupabase().from('user_color_vision').upsert({ owner_id: userId, settings });
    if (error) throw toError(error);
  },
};
