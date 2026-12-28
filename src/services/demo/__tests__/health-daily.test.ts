/** Totales diarios en el demo (T430a): se guardan por persona, se leen por rango y se borran al desconectar. */
import { demoHealthDaily } from '@/services/demo/health-daily';

it('guarda, reemplaza, lee por rango y borra solo lo mío', async () => {
  await demoHealthDaily.save('u1', [
    { date: '2026-12-26', steps: 100, distanceM: null, activeKcal: null, source: 'health_connect' },
    { date: '2026-12-27', steps: 200, distanceM: null, activeKcal: null, source: 'health_connect' },
  ]);
  await demoHealthDaily.save('u1', [{ date: '2026-12-27', steps: 250, distanceM: null, activeKcal: null, source: 'health_connect' }]);
  await demoHealthDaily.save('u2', [{ date: '2026-12-27', steps: 9, distanceM: null, activeKcal: null, source: 'health_connect' }]);
  const mios = await demoHealthDaily.list('u1', '2026-12-27', '2026-12-31');
  expect(mios.map((d) => [d.date, d.steps])).toEqual([['2026-12-27', 250]]);
  expect(mios[0].updatedAt).toEqual(expect.any(String));
  await demoHealthDaily.clear('u1');
  expect(await demoHealthDaily.list('u1', '2026-01-01', '2026-12-31')).toEqual([]);
  expect(await demoHealthDaily.list('u2', '2026-01-01', '2026-12-31')).toHaveLength(1);
});
