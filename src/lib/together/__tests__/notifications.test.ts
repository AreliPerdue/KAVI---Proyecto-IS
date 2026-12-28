/** Utilidades de avisos y ajustes de Together (spec 14, RF-TG25, RF-TG28; T420). */
import { aHora, aMinutos, ajustesDeOmision, alternar, haceCuanto, horaCorta, noLeidos } from '@/lib/together/notifications';

describe('ajustes', () => {
  it('de omisión: nada silenciado, empujoncitos sí y silencio de 22:00 a 08:00 en la zona dada', () => {
    expect(ajustesDeOmision('Europe/Madrid')).toEqual({
      muted_pals: [],
      muted_challenges: [],
      nudges: true,
      quiet_start: '22:00',
      quiet_end: '08:00',
      time_zone: 'Europe/Madrid',
    });
    expect(ajustesDeOmision().time_zone.length).toBeGreaterThan(0);
  });

  it('horas de Postgres a HH:mm y de ida y vuelta con minutos', () => {
    expect(horaCorta('22:00:00')).toBe('22:00');
    expect(aMinutos('07:30')).toBe(450);
    expect(aHora(450)).toBe('07:30');
    expect(aHora(0)).toBe('00:00');
    expect(aHora(23 * 60 + 59)).toBe('23:59');
  });

  it('alternar agrega o quita sin repetir', () => {
    expect(alternar(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternar(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('avisos', () => {
  it('cuenta los que no se han leído', () => {
    expect(noLeidos([{ read_at: null }, { read_at: '2026-12-27T10:00:00Z' }, { read_at: null }])).toBe(2);
    expect(noLeidos([])).toBe(0);
  });

  it('hace cuánto: ahora, minutos, horas, días y luego la fecha', () => {
    const ahora = new Date('2026-12-27T12:00:00Z');
    expect(haceCuanto('2026-12-27T11:59:40Z', ahora)).toEqual({ unidad: 'now', n: 0 });
    expect(haceCuanto('2026-12-27T11:55:00Z', ahora)).toEqual({ unidad: 'minutes', n: 5 });
    expect(haceCuanto('2026-12-27T09:00:00Z', ahora)).toEqual({ unidad: 'hours', n: 3 });
    expect(haceCuanto('2026-12-25T11:00:00Z', ahora)).toEqual({ unidad: 'days', n: 2 });
    expect(haceCuanto('2026-12-10T12:00:00Z', ahora).unidad).toBe('date');
  });
});
