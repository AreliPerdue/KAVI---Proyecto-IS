/**
 * Avisos de Together (spec 14, RF-TG25; T420): la lista, sus textos, abrirla marca leídos sin perder el resaltado
 * y un aviso abre su reto solo si sigo en él.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import type { ChallengeWithPeople, TogetherNotification } from '@/types/domain';

const n = es.together.notices;
const mockMarcar = jest.fn();
let mockAvisos: { data?: TogetherNotification[]; isPending: boolean; isError: boolean; error?: Error; refetch?: () => void };

const reto = { id: 'r1', name: 'Moverse juntas', participants: [{ user_id: 'yo' }, { user_id: 'ana' }] } as unknown as ChallengeWithPeople;
jest.mock('@/hooks/use-together', () => ({
  useNotifications: () => mockAvisos,
  useChallenges: () => ({ data: [reto] }),
  usePeopleInChallenges: () => (id: string) => ({ id, nombre: id === 'ana' ? 'Ana' : 'Pedro', avatar_url: null, username: id }),
  useMarkNotificationsRead: () => ({ mutate: mockMarcar }),
}));
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }) }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const Pantalla = (require('@/app/(app)/together-notices') as typeof import('@/app/(app)/together-notices')).default;

function aviso(id: string, extra: Partial<TogetherNotification>): TogetherNotification {
  return {
    id,
    recipient_id: 'yo',
    actor_id: 'ana',
    kind: 'accepted',
    challenge_id: 'r1',
    checkin_id: null,
    payload: {},
    read_at: null,
    created_at: new Date().toISOString(),
    ...extra,
  };
}

beforeEach(() => mockMarcar.mockReset());

it('muestra cada aviso con su texto y marca como leídos los que faltaban', async () => {
  mockAvisos = {
    isPending: false,
    isError: false,
    data: [
      aviso('n1', { kind: 'pal_week_goal' }),
      aviso('n2', { kind: 'bingo_won', actor_id: null, payload: { shared: true } }),
      aviso('n3', { kind: 'invited', actor_id: 'pedro', challenge_id: 'otro', read_at: '2026-12-01T00:00:00Z', created_at: '2026-12-01T00:00:00Z' }),
    ],
  };
  await render(<Pantalla />);
  expect(screen.getByText(n.kinds.pal_week_goal('Ana', 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.bingoShared('Moverse juntas'))).toBeTruthy();
  // Un reto que ya no está en mi lista (lo rechacé) se nombra genérico y no se abre.
  expect(screen.getByText(n.kinds.invited('Pedro', n.aChallenge))).toBeTruthy();
  expect(mockMarcar).toHaveBeenCalledWith(['n1', 'n2']);
  expect(screen.getAllByLabelText(new RegExp(`^${n.unreadA11y}`))).toHaveLength(2);
  await fireEvent.press(screen.getByText(n.kinds.pal_week_goal('Ana', 'Moverse juntas')));
  expect(globalThis.mockRouter.push).toHaveBeenCalledWith({ pathname: '/(app)/challenge/[id]', params: { id: 'r1' } });
});

it('ya leídos no vuelve a marcar', async () => {
  mockAvisos = { isPending: false, isError: false, data: [aviso('n1', { read_at: '2026-12-01T00:00:00Z' })] };
  await render(<Pantalla />);
  expect(mockMarcar).not.toHaveBeenCalled();
});

it('sin avisos invita a esperar lo que viene', async () => {
  mockAvisos = { isPending: false, isError: false, data: [] };
  await render(<Pantalla />);
  expect(screen.getByText(n.emptyTitle)).toBeTruthy();
});

it('si falla, ofrece reintentar', async () => {
  const refetch = jest.fn();
  mockAvisos = { isPending: false, isError: true, error: new Error('Sin conexión'), refetch };
  await render(<Pantalla />);
  await fireEvent.press(screen.getByText(es.common.retry));
  expect(refetch).toHaveBeenCalled();
});

it('una reacción y un empujoncito dicen cuál fue; sin dato, el texto general (T421)', async () => {
  const ch = es.together.cheer;
  mockAvisos = {
    isPending: false,
    isError: false,
    data: [
      aviso('n1', { kind: 'reaction', payload: { reaction: 'choca' }, checkin_id: 'k1' }),
      aviso('n2', { kind: 'nudge', payload: { phrase: 'racha' } }),
      aviso('n3', { kind: 'nudge', payload: { phrase: 'otra-cosa' } }),
    ],
  };
  await render(<Pantalla />);
  expect(screen.getByText(n.reactionWith('Ana', ch.reactions.choca, 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.nudgeWith('Ana', ch.phrases.racha, 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.kinds.nudge('Ana', 'Moverse juntas'))).toBeTruthy();
});

it('la racha dice cuántas semanas o días llevan y el fin por fecha no culpa a nadie (T423)', async () => {
  mockAvisos = {
    isPending: false,
    isError: false,
    data: [
      aviso('n1', { kind: 'streak', payload: { weeks: 3, milestone: false } }),
      aviso('n2', { kind: 'streak', payload: { weeks: 4, milestone: true } }),
      aviso('n3', { kind: 'streak', payload: { days: 25, milestone: true } }),
      aviso('n4', { kind: 'ended', actor_id: null, payload: { auto: true } }),
    ],
  };
  await render(<Pantalla />);
  expect(screen.getByText(n.streakWeeks('Ana', 3, 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.streakMilestone('Ana', 4, 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.streakDays('Ana', 25, 'Moverse juntas'))).toBeTruthy();
  expect(screen.getByText(n.endedAuto('Moverse juntas'))).toBeTruthy();
});
