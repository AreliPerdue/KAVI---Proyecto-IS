/** Reglas de reacciones y empujoncitos que la pantalla revisa antes de intentar (spec 14, RF-TG23, RF-TG24). */
import { toDayKey } from '@/lib/dates';
import { esFrase, esReaccion, palParaAnimar, quedanHoy, reaccionesPorCheckin, sigoJugando } from '@/lib/together/cheers';
import type { ChallengeNudge, ChallengeWithPeople, ParticipantStatus } from '@/types/domain';

function reto(yo: ParticipantStatus, pal: ParticipantStatus, status: 'active' | 'ended' = 'active'): ChallengeWithPeople {
  return {
    id: 'r1',
    status,
    participants: [
      { challenge_id: 'r1', user_id: 'yo', status: yo },
      { challenge_id: 'r1', user_id: 'ana', status: pal },
    ],
  } as unknown as ChallengeWithPeople;
}

const nudge = (created_at: string, challenge_id = 'r1', sender_id = 'yo'): ChallengeNudge => ({
  id: created_at + challenge_id, challenge_id, sender_id, recipient_id: 'ana', phrase: 'tu_puedes', created_at,
});

describe('sigoJugando y palParaAnimar', () => {
  it('activa o en pausa en un reto activo sigue jugando', () => {
    expect(sigoJugando(reto('active', 'active'), 'yo')).toBe(true);
    expect(sigoJugando(reto('paused', 'active'), 'yo')).toBe(true);
    expect(sigoJugando(reto('left', 'active'), 'yo')).toBe(false);
    expect(sigoJugando(reto('invited', 'active'), 'yo')).toBe(false);
    expect(sigoJugando(reto('active', 'active', 'ended'), 'yo')).toBe(false);
    expect(sigoJugando(reto('active', 'active'), 'caro')).toBe(false);
  });

  it('solo se anima a un pal activo', () => {
    expect(palParaAnimar(reto('active', 'active'), 'yo')?.user_id).toBe('ana');
    expect(palParaAnimar(reto('paused', 'active'), 'yo')?.user_id).toBe('ana');
    expect(palParaAnimar(reto('active', 'paused'), 'yo')).toBeNull();
    expect(palParaAnimar(reto('active', 'invited'), 'yo')).toBeNull();
    expect(palParaAnimar(reto('left', 'active'), 'yo')).toBeNull();
  });
});

describe('quedanHoy', () => {
  it('cuenta solo lo mío de hoy en ese reto', () => {
    const ahora = new Date();
    const hoy = toDayKey(ahora);
    const ayer = new Date(ahora.getTime() - 26 * 60 * 60 * 1000).toISOString();
    const ya = ahora.toISOString();
    expect(quedanHoy([], 'r1', 'yo', hoy)).toBe(3);
    expect(quedanHoy([nudge(ya), nudge(ayer), nudge(ya, 'r2'), nudge(ya, 'r1', 'ana')], 'r1', 'yo', hoy)).toBe(2);
    expect(quedanHoy([nudge(ya), nudge(ya), nudge(ya), nudge(ya)], 'r1', 'yo', hoy)).toBe(0);
  });
});

describe('ayudantes', () => {
  it('reconoce reacciones y frases válidas', () => {
    expect(esReaccion('choca')).toBe(true);
    expect(esReaccion('like')).toBe(false);
    expect(esReaccion(undefined)).toBe(false);
    expect(esFrase('racha')).toBe(true);
    expect(esFrase(3)).toBe(false);
  });

  it('agrupa las reacciones por check-in', () => {
    const mapa = reaccionesPorCheckin([
      { checkin_id: 'a', user_id: 'yo', reaction: 'bien', created_at: '' },
      { checkin_id: 'a', user_id: 'ana', reaction: 'vamos', created_at: '' },
      { checkin_id: 'b', user_id: 'ana', reaction: 'orgullo', created_at: '' },
    ]);
    expect(mapa.get('a')?.map((r) => r.reaction)).toEqual(['bien', 'vamos']);
    expect(mapa.get('b')).toHaveLength(1);
    expect(mapa.get('c')).toBeUndefined();
  });
});
