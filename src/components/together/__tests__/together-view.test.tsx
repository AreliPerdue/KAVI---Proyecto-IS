/** Together dentro de Fitness (spec 14, RF-TG1; T415): invitaciones, activos y terminados, y a dónde lleva cada cosa. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import type { ChallengeWithPeople } from '@/types/domain';

let mockRetos: { data?: ChallengeWithPeople[]; isPending: boolean; isError: boolean; error?: Error; refetch?: () => void };

jest.mock('@/hooks/use-connections', () => ({ usePeopleColors: () => new Map() }));
jest.mock('@/hooks/use-together', () => ({
  useChallenges: () => mockRetos,
  useChallengeCheckins: () => ({ data: [] }),
  useMissionSwaps: () => ({ data: [] }),
  useBingoBoards: () => ({ data: [] }),
  usePeopleInChallenges: () => (id: string) => ({ id, nombre: id === 'ana' ? 'Ana Torres' : '', avatar_url: null, username: id }),
  useSyncWorkoutCheckins: () => mockSync,
  useUnreadNotificationCount: () => mockSinLeer,
  useMoveMutations: () => ({ register: { mutate: jest.fn() }, update: { mutate: jest.fn() }, remove: { mutate: jest.fn() } }),
}));
const mockSync = jest.fn(() => Promise.resolve());
let mockSinLeer = 0;
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }), useSnackbar: () => jest.fn(), useConfirm: () => jest.fn() }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const { TogetherView } = require('@/components/together/together-view') as typeof import('@/components/together/together-view');
const g = es.together;

function reto(id: string, nombre: string, yo: string, extra: Partial<ChallengeWithPeople> = {}): ChallengeWithPeople {
  const t = new Date().toISOString();
  return {
    id, created_by: 'ana', name: nombre, description: null, kind: 'workouts', unit: 'workouts', cadence: 'week', mode: 'personal', vs: false,
    game: 'none', shared_target: null, exercise_ids: [], starts_on: '2026-12-01', ends_on: null, bingo_size: null, bingo_win: null, bingo_shared: null, status: 'active', ended_at: null, created_at: t,
    participants: [
      { challenge_id: id, user_id: 'ana', role: 'owner', status: 'active', target: 2, joined_at: t, created_at: t },
      { challenge_id: id, user_id: 'yo', role: 'member', status: yo as never, target: 3, joined_at: yo === 'invited' ? null : t, created_at: t },
    ],
    pauses: [],
    ...extra,
  };
}

describe('TogetherView', () => {
  it('la fila de Avisos dice cuántos hay sin leer y abre la lista (RF-TG25)', async () => {
    mockRetos = { data: [], isPending: false, isError: false };
    mockSinLeer = 2;
    await render(<TogetherView />);
    expect(screen.getByLabelText(g.notices.unread(2))).toBeTruthy();
    await fireEvent.press(screen.getByText(g.notices.title));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith('/(app)/together-notices');
    mockSinLeer = 0;
  });

  it('sin avisos nuevos dice que todo está leído', async () => {
    mockRetos = { data: [], isPending: false, isError: false };
    await render(<TogetherView />);
    expect(screen.getByText(g.notices.allRead)).toBeTruthy();
  });

  it('separa invitaciones, activos y terminados', async () => {
    mockRetos = {
      data: [reto('a', 'Invitación', 'invited'), reto('b', 'Andando', 'active'), reto('c', 'Viejo', 'active', { status: 'ended', ended_at: new Date().toISOString() })],
      isPending: false,
      isError: false,
    };
    await render(<TogetherView />);
    expect(screen.getByText(g.invitations)).toBeTruthy();
    expect(screen.getByText(g.active)).toBeTruthy();
    expect(screen.getByText(g.ended)).toBeTruthy();
    expect(screen.getByText(g.card.invitedBy('Ana Torres'))).toBeTruthy();
    // RF-TG32: mi semana pequeña solo en el reto que estoy jugando, no en la invitación ni en el terminado.
    expect(screen.getAllByLabelText(g.progress.weekA11y(g.you, 0))).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText(g.card.openA11y('Andando')));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith({ pathname: '/(app)/challenge/[id]', params: { id: 'b' } });
  });

  it('sin retos invita a crear uno', async () => {
    mockRetos = { data: [], isPending: false, isError: false };
    await render(<TogetherView />);
    expect(screen.getByText(g.emptyTitle)).toBeTruthy();
    await fireEvent.press(screen.getByText(g.newChallenge));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith('/(app)/challenge/new');
  });

  it('si falla la carga, deja reintentar', async () => {
    const refetch = jest.fn();
    mockRetos = { isPending: false, isError: true, error: new Error('Sin conexión'), refetch };
    await render(<TogetherView />);
    await fireEvent.press(screen.getByText(es.common.retry));
    expect(refetch).toHaveBeenCalled();
  });

  it('pone al día los entrenos al abrir y ofrece "Me moví" con un reto activo', async () => {
    mockSync.mockClear();
    mockRetos = { data: [reto('b', 'Andando', 'active')], isPending: false, isError: false };
    await render(<TogetherView />);
    expect(mockSync).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText(g.move.button));
    expect(screen.getByText(g.move.hint)).toBeTruthy();
  });

  it('sin retos activos no hay "Me moví"', async () => {
    mockRetos = { data: [reto('a', 'Invitación', 'invited')], isPending: false, isError: false };
    await render(<TogetherView />);
    expect(screen.queryByText(g.move.button)).toBeNull();
  });

  it('la tarjeta dice la misión de hoy si el reto la juega', async () => {
    mockRetos = { data: [reto('b', 'Con misión', 'active', { game: 'mission' })], isPending: false, isError: false };
    await render(<TogetherView />);
    const { misionDelDia } = jest.requireActual<typeof import('@/lib/together/mission')>('@/lib/together/mission');
    const hoy = jest.requireActual<typeof import('@/lib/dates')>('@/lib/dates').toDayKey(new Date());
    expect(screen.getByText(g.mission.today(g.activities[misionDelDia('b', hoy, false).id]))).toBeTruthy();
  });
});
