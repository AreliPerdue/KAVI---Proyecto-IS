/** Totales diarios de Health Connect en la cuenta, contra Supabase (spec 11, RF-H10; T430a). */
import { fakeSupabase } from '@/services/supabase/__tests__/fake-supabase';

const mockSb = fakeSupabase();
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockSb.client }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras el mock */
const { supabaseHealthDaily } = require('@/services/supabase/health-daily') as typeof import('@/services/supabase/health-daily');

beforeEach(() => {
  mockSb.llamadas.length = 0;
  mockSb.responder({ data: null, error: null });
});

it('lee mis días del rango, en orden, y los pasa a la forma de la app', async () => {
  mockSb.responder({
    data: [{ day: '2026-12-27', steps: 8200, distance_m: 6100, active_kcal: 310, source: 'health_connect', updated_at: '2026-12-27T20:00:00Z' }],
    error: null,
  });
  expect(await supabaseHealthDaily.list('u1', '2026-12-21', '2026-12-27')).toEqual([
    { date: '2026-12-27', steps: 8200, distanceM: 6100, activeKcal: 310, source: 'health_connect', updatedAt: '2026-12-27T20:00:00Z' },
  ]);
  expect(mockSb.argsDe('from')).toEqual(['health_daily']);
  expect(mockSb.llamadas).toEqual(expect.arrayContaining([['eq', 'user_id', 'u1'], ['gte', 'day', '2026-12-21'], ['lte', 'day', '2026-12-27'], ['order', 'day']]));
});

it('guarda con upsert por día y no llama si no hay nada', async () => {
  await supabaseHealthDaily.save('u1', []);
  expect(mockSb.llamadas).toHaveLength(0);
  await supabaseHealthDaily.save('u1', [{ date: '2026-12-27', steps: 10, distanceM: null, activeKcal: null, source: 'health_connect' }]);
  expect(mockSb.argsDe('upsert')).toEqual([
    [{ user_id: 'u1', day: '2026-12-27', steps: 10, distance_m: null, active_kcal: null, source: 'health_connect' }],
    { onConflict: 'user_id,day' },
  ]);
});

it('desconectar borra todo lo mío', async () => {
  await supabaseHealthDaily.clear('u1');
  expect(mockSb.llamadas).toEqual(expect.arrayContaining([['delete'], ['eq', 'user_id', 'u1']]));
});

it('un error de la base se avisa', async () => {
  mockSb.responder({ data: null, error: { message: 'boom' } });
  await expect(supabaseHealthDaily.list('u1', 'a', 'b')).rejects.toThrow();
});
