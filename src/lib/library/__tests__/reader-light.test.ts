/** Brillo y luz cálida al leer (spec 13g, RF-BX5 – RF-BX6; T322). */
import { horasDelSol, LUZ_POR_OMISION, lugarAproximado, luzCalidaActiva, luzValida, veloDeBrillo } from '@/lib/library/reader-light';

it('lo guardado que no sirve vuelve al de omisión', () => {
  expect(luzValida(null)).toEqual(LUZ_POR_OMISION);
  expect(luzValida({ brillo: 60, horario: 'custom', intensidad: 'strong', desde: 1320, hasta: 360 })).toEqual({ brillo: 60, horario: 'custom', intensidad: 'strong', desde: 1320, hasta: 360 });
  expect(luzValida({ brillo: 55, horario: 'luna', intensidad: 'x', desde: 2000, hasta: -1 })).toEqual(LUZ_POR_OMISION);
  expect(veloDeBrillo(100)).toBe(0);
  expect(veloDeBrillo(40)).toBeCloseTo(0.6);
});

it('la hora del sol en Ciudad de México a principios de diciembre: sale cerca de las 7:00 y se pone cerca de las 18:00', () => {
  const sol = horasDelSol(new Date(Date.UTC(2026, 11, 2, 12)), 19.43, -99.13);
  const local = (utc: number) => (utc - 360) / 60; // UTC−6
  expect(local(sol!.sale)).toBeGreaterThan(6.8);
  expect(local(sol!.sale)).toBeLessThan(7.3);
  expect(local(sol!.pone)).toBeGreaterThan(17.7);
  expect(local(sol!.pone)).toBeLessThan(18.2);
  // En el círculo polar, en invierno, el sol no sale.
  expect(horasDelSol(new Date(Date.UTC(2026, 11, 21)), 78, 15)).toBeNull();
});

it('sin la zona en la lista, el lugar sale de la diferencia con UTC', () => {
  expect(lugarAproximado('America/Mexico_City', -360)).toEqual([19.43, -99.13]);
  expect(lugarAproximado('Asia/Tokyo', 540)).toEqual([20, 135]);
});

describe('cuándo va la luz cálida', () => {
  const a = (h: number, m = 0) => {
    const d = new Date(2026, 11, 2, h, m);
    return d;
  };
  it('apagada nunca, siempre siempre; un horario propio puede cruzar la medianoche', () => {
    expect(luzCalidaActiva({ ...LUZ_POR_OMISION, horario: 'off' }, a(23))).toBe(false);
    expect(luzCalidaActiva({ ...LUZ_POR_OMISION, horario: 'always' }, a(12))).toBe(true);
    const noche = { ...LUZ_POR_OMISION, horario: 'custom' as const, desde: 22 * 60, hasta: 6 * 60 };
    expect(luzCalidaActiva(noche, a(23, 30))).toBe(true);
    expect(luzCalidaActiva(noche, a(5, 59))).toBe(true);
    expect(luzCalidaActiva(noche, a(6))).toBe(false);
    expect(luzCalidaActiva({ ...noche, desde: 9 * 60, hasta: 17 * 60 }, a(12))).toBe(true);
  });

  it('del atardecer al amanecer: de noche sí, a mediodía no (con la hora del sol de la zona)', () => {
    const deNoche = { ...LUZ_POR_OMISION, horario: 'sunset' as const };
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(luzCalidaActiva(deNoche, a(23), zona)).toBe(true);
    expect(luzCalidaActiva(deNoche, a(12), zona)).toBe(false);
  });
});
