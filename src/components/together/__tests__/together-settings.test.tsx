/** Fitness → Ajustes → Together (spec 14, RF-TG28; T420): empujoncitos, horas de silencio y silencios. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import type { ChallengeWithPeople, TogetherSettings as Ajustes } from '@/types/domain';

const s = es.together.settings;
const mockGuardar = jest.fn();
let mockAjustes: Ajustes;
let mockRetos: ChallengeWithPeople[] = [];

jest.mock('@/hooks/use-together', () => ({
  useTogetherSettings: () => ({ data: mockAjustes }),
  useSaveTogetherSettings: () => ({ mutate: mockGuardar }),
  useChallenges: () => ({ data: mockRetos }),
  usePeopleInChallenges: () => (id: string) => ({ id, nombre: id === 'ana' ? 'Ana' : id, avatar_url: null, username: id }),
}));
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }) }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const { TogetherSettings } = require('@/components/together/together-settings') as typeof import('@/components/together/together-settings');

const reto = (id: string, name: string, status: 'active' | 'ended' = 'active') =>
  ({ id, name, status, participants: [{ user_id: 'yo' }, { user_id: 'ana' }] }) as unknown as ChallengeWithPeople;

beforeEach(() => {
  mockGuardar.mockReset();
  mockAjustes = { muted_pals: [], muted_challenges: ['r2'], nudges: true, quiet_start: '22:00', quiet_end: '08:00', time_zone: 'America/Mexico_City' };
  mockRetos = [reto('r1', 'Moverse juntas'), reto('r2', 'Bingo'), reto('r3', 'Viejo', 'ended')];
});

it('apagar empujoncitos y silenciar a un pal o un reto', async () => {
  await render(<TogetherSettings />);
  await fireEvent.press(screen.getByRole('switch', { name: s.nudges }));
  expect(mockGuardar).toHaveBeenCalledWith({ nudges: false });
  await fireEvent.press(screen.getByRole('switch', { name: s.mutedA11y('Ana') }));
  expect(mockGuardar).toHaveBeenCalledWith({ muted_pals: ['ana'] });
  await fireEvent.press(screen.getByRole('switch', { name: s.mutedChallengeA11y('Bingo') }));
  expect(mockGuardar).toHaveBeenCalledWith({ muted_challenges: [] });
  // Los retos terminados no se ofrecen.
  expect(screen.queryByRole('switch', { name: s.mutedChallengeA11y('Viejo') })).toBeNull();
  expect(screen.getByText(s.quietHint('America/Mexico_City'))).toBeTruthy();
});

it('sin retos explica que ahí se silenciará a la gente', async () => {
  mockRetos = [];
  await render(<TogetherSettings />);
  expect(screen.getByText(s.noPals)).toBeTruthy();
  expect(screen.queryByText(s.mutedChallenges)).toBeNull();
});

it('las horas de silencio muestran lo guardado', async () => {
  await render(<TogetherSettings />);
  expect(screen.getByText(s.quietFrom)).toBeTruthy();
  expect(screen.getByText('22:00')).toBeTruthy();
  expect(screen.getByText('08:00')).toBeTruthy();
});
