/**
 * Reglas del push de Together (T422) que usa la Edge Function `together-push`: horas de silencio y textos, que deben
 * decir lo mismo que la lista de Avisos de la app.
 */
import { en } from '@/i18n/en';
import { es } from '@/i18n/es';

import { enSilencio, minutosLocales, textoDelPush } from '../../../../supabase/functions/_shared/together-push-rules';

const TIPOS = ['invited', 'accepted', 'left', 'ended', 'pal_week_goal', 'bingo_won', 'reaction', 'nudge', 'streak', 'ending_soon'] as const;

describe('horas de silencio', () => {
  // 23:30 en Ciudad de México (UTC-6, sin horario de verano).
  const noche = new Date('2026-12-28T05:30:00Z');
  const tarde = new Date('2026-12-28T21:00:00Z'); // 15:00 en CDMX

  it('lee la hora local de la zona de cada quien', () => {
    expect(minutosLocales(noche, 'America/Mexico_City')).toBe(23 * 60 + 30);
    expect(minutosLocales(noche, 'Europe/Madrid')).toBe(6 * 60 + 30);
    // Una zona que no existe usa la de omisión.
    expect(minutosLocales(noche, 'Marte/Olympus')).toBe(23 * 60 + 30);
  });

  it('el tramo cruza la medianoche', () => {
    expect(enSilencio(noche, '22:00', '08:00', 'America/Mexico_City')).toBe(true);
    expect(enSilencio(tarde, '22:00', '08:00', 'America/Mexico_City')).toBe(false);
    // A las 6:30 en Madrid también es silencio.
    expect(enSilencio(noche, '22:00', '08:00', 'Europe/Madrid')).toBe(true);
  });

  it('un tramo dentro del mismo día, el borde y sin silencio', () => {
    expect(enSilencio(tarde, '14:00', '16:00', 'America/Mexico_City')).toBe(true);
    expect(enSilencio(tarde, '15:00', '16:00', 'America/Mexico_City')).toBe(true);
    expect(enSilencio(tarde, '13:00', '15:00', 'America/Mexico_City')).toBe(false);
    expect(enSilencio(noche, '22:00', '22:00', 'America/Mexico_City')).toBe(false);
    // Lo que guarda Postgres trae segundos.
    expect(enSilencio(noche, '22:00:00', '08:00:00', 'America/Mexico_City')).toBe(true);
    expect(enSilencio(noche, 'mal', '08:00', 'America/Mexico_City')).toBe(false);
  });
});

describe('textos del push', () => {
  it.each([
    ['es', es],
    ['en', en],
  ] as const)('dicen lo mismo que la lista de Avisos (%s)', (idioma, tx) => {
    for (const kind of TIPOS) {
      expect(textoDelPush({ kind, payload: {} }, idioma, 'Ana', 'Moverse')?.body).toBe(tx.together.notices.kinds[kind]('Ana', 'Moverse'));
    }
    expect(textoDelPush({ kind: 'bingo_won', payload: { shared: true } }, idioma, null, 'Moverse')?.body).toBe(tx.together.notices.bingoShared('Moverse'));
    for (const r of ['bien', 'orgullo', 'vamos', 'choca'] as const) {
      expect(textoDelPush({ kind: 'reaction', payload: { reaction: r } }, idioma, 'Ana', 'Moverse')?.body).toBe(
        tx.together.notices.reactionWith('Ana', tx.together.cheer.reactions[r], 'Moverse'),
      );
    }
    for (const f of ['tu_puedes', 'movimiento', 'racha'] as const) {
      expect(textoDelPush({ kind: 'nudge', payload: { phrase: f } }, idioma, 'Ana', 'Moverse')?.body).toBe(
        tx.together.notices.nudgeWith('Ana', tx.together.cheer.phrases[f], 'Moverse'),
      );
    }
  });

  it.each([
    ['es', es],
    ['en', en],
  ] as const)('racha, hitos y fin por fecha dicen lo mismo que la lista (%s)', (idioma, tx) => {
    const n = tx.together.notices;
    const cuerpo = (kind: string, payload: Record<string, unknown>) => textoDelPush({ kind, payload }, idioma, 'Ana', 'Moverse')?.body;
    expect(cuerpo('streak', { weeks: 1, milestone: false })).toBe(n.streakWeeks('Ana', 1, 'Moverse'));
    expect(cuerpo('streak', { weeks: 3, milestone: false })).toBe(n.streakWeeks('Ana', 3, 'Moverse'));
    expect(cuerpo('streak', { weeks: 12, milestone: true })).toBe(n.streakMilestone('Ana', 12, 'Moverse'));
    expect(cuerpo('streak', { days: 100, milestone: true })).toBe(n.streakDays('Ana', 100, 'Moverse'));
    expect(cuerpo('ended', { auto: true })).toBe(n.endedAuto('Moverse'));
    // Un conteo raro cae al texto general.
    expect(cuerpo('streak', { weeks: -2 })).toBe(n.kinds.streak('Ana', 'Moverse'));
    expect(cuerpo('streak', { weeks: '5' })).toBe(n.kinds.streak('Ana', 'Moverse'));
  });

  it('una semana se dice en singular y los hitos celebran', () => {
    expect(es.together.notices.streakWeeks('Ana', 1, 'R')).toBe('Primera semana en racha con Ana en “R”');
    expect(es.together.notices.streakWeeks('Ana', 5, 'R')).toBe('5 semanas en racha con Ana en “R”');
    expect(es.together.notices.streakMilestone('Ana', 52, 'R')).toBe('¡Hito! 52 semanas seguidas con Ana en “R”');
    expect(en.together.notices.streakDays('Ana', 10, 'R')).toBe('10 days together with Ana in “R”!');
  });

  it('sin nombre ni reto usa textos generales; un tipo desconocido no se manda', () => {
    expect(textoDelPush({ kind: 'accepted', payload: {} }, 'es', null, null)).toEqual({
      title: 'KAVI Together',
      body: es.together.notices.kinds.accepted('Tu pal', es.together.notices.aChallenge),
    });
    expect(textoDelPush({ kind: 'nudge', payload: { phrase: 'constructor' } }, 'es', 'Ana', 'R')?.body).toBe(es.together.notices.kinds.nudge('Ana', 'R'));
    expect(textoDelPush({ kind: 'hackeo', payload: {} }, 'es', 'Ana', 'R')).toBeNull();
    expect(textoDelPush({ kind: 'toString', payload: {} }, 'es', 'Ana', 'R')).toBeNull();
  });
});
