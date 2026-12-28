/**
 * Fitness Together (spec 14, T415): crear un reto en cuatro pasos y su detalle (aceptar, cancelar, salir).
 * Los hooks de datos se simulan; las reglas de verdad se prueban en el servicio demo y en la base.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import type { ChallengeWithPeople, Contact } from '@/types/domain';

const YO = 'yo';
const ANA = 'ana';
const mockCreate = { mutate: jest.fn(), isPending: false };
const mockRespond = { mutate: jest.fn(), isPending: false };
const mockSetStatus = { mutate: jest.fn(), isPending: false };
const mockEnd = { mutate: jest.fn(), isPending: false };
const mockCancel = { mutate: jest.fn(), isPending: false };
const mockSnackbar = jest.fn();
const mockConfirm = jest.fn();
let mockContactos: { data?: Contact[]; isPending: boolean };
let mockRetos: { data?: ChallengeWithPeople[]; isPending: boolean; isError: boolean };

jest.mock('@/hooks/use-connections', () => ({
  useContacts: () => mockContactos,
  usePeopleColors: () => new Map([['yo', '#4CAF50'], ['ana', '#FF9800']]),
}));
jest.mock('@/hooks/use-together', () => ({
  useChallenges: () => mockRetos,
  useChallengeCheckins: () => ({ data: [] }),
  usePeopleInChallenges: () => (id: string) => ({ id, nombre: id === 'ana' ? 'Ana Torres' : 'Demo', avatar_url: null, username: id }),
  useTogetherMutations: () => ({ create: mockCreate, respond: mockRespond, setStatus: mockSetStatus, setTarget: { mutate: jest.fn() }, end: mockEnd, cancel: mockCancel }),
}));
jest.mock('@/providers', () => ({ useAuth: () => ({ userId: 'yo' }), useSnackbar: () => mockSnackbar, useConfirm: () => mockConfirm }));

/* eslint-disable @typescript-eslint/no-require-imports -- tras los mocks */
const Nuevo = require('@/app/(app)/challenge/new').default as () => React.ReactElement;
const Detalle = require('@/app/(app)/challenge/[id]').default as () => React.ReactElement;
/* eslint-enable @typescript-eslint/no-require-imports */
const w = es.together.wizard;
const d = es.together.detail;

const contacto = (id: string, nombre: string): Contact => ({
  connection: { id: `c-${id}` } as Contact['connection'],
  profile: { id, username: id, display_name: nombre, avatar_url: null, birthday: null, created_at: '', role: 'user' },
  kind: 'accepted',
  myCalendarVisibility: null,
  theirCalendarVisibility: null,
  color: null,
});

function reto(extra: Partial<ChallengeWithPeople> = {}, estados: [string, string] = ['active', 'active']): ChallengeWithPeople {
  const unido = new Date().toISOString();
  return {
    id: 'r1',
    created_by: YO,
    name: 'Moverse juntas',
    description: null,
    kind: 'active_days',
    unit: 'days',
    cadence: 'week',
    mode: 'personal',
    vs: false,
    game: 'none',
    shared_target: null,
    exercise_ids: [],
    starts_on: '2026-12-01',
    ends_on: null,
    status: 'active',
    ended_at: null,
    created_at: unido,
    participants: [
      { challenge_id: 'r1', user_id: YO, role: 'owner', status: estados[0] as never, target: 3, joined_at: unido, created_at: unido },
      { challenge_id: 'r1', user_id: ANA, role: 'member', status: estados[1] as never, target: 2, joined_at: estados[1] === 'invited' ? null : unido, created_at: unido },
    ],
    pauses: [],
    ...extra,
  };
}

beforeEach(() => {
  for (const m of [mockCreate, mockRespond, mockSetStatus, mockEnd, mockCancel]) m.mutate.mockReset();
  mockSnackbar.mockReset();
  mockConfirm.mockReset();
  mockContactos = { data: [contacto(ANA, 'Ana Torres')], isPending: false };
  mockRetos = { data: [reto()], isPending: false, isError: false };
  globalThis.setParametrosDeRuta({ id: 'r1' });
});

describe('Nuevo reto (RF-TG4)', () => {
  it('en cuatro pasos manda la invitación con metas personales por omisión', async () => {
    await render(<Nuevo />);
    expect(screen.getByText(`${w.stepOf(1, 4)} · ${w.steps[0]}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(es.together.kinds.minutes.name) }));
    await fireEvent.press(screen.getByText(w.next));
    // Sin pal elegido no avanza.
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByText(`${w.stepOf(2, 4)} · ${w.steps[1]}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /Ana Torres/ }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByLabelText(`${w.more}: ${w.myGoal}`));
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByDisplayValue(w.suggested.minutes)).toBeTruthy();
    await fireEvent.press(screen.getByText(w.send));
    expect(mockCreate.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'minutes', unit: 'minutes', cadence: 'week', mode: 'personal', my_target: 160, pal_target: 150, pal_id: ANA, game: 'none', ends_on: null }),
      expect.anything(),
    );
    mockCreate.mutate.mock.calls[0][1].onSuccess({ id: 'nuevo' });
    expect(mockSnackbar).toHaveBeenCalledWith({ message: w.sent('Ana Torres') });
    expect(globalThis.mockRouter.replace).toHaveBeenCalledWith({ pathname: '/(app)/challenge/[id]', params: { id: 'nuevo' } });
  });

  it('Juntos manda una meta compartida y nada de VS', async () => {
    await render(<Nuevo />);
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByRole('radio', { name: /Ana Torres/ }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(es.together.modes.together.name));
    expect(screen.queryByText(es.together.vs)).toBeNull();
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(w.twoWeeks));
    await fireEvent.press(screen.getByText(w.send));
    const input = mockCreate.mutate.mock.calls[0][0];
    expect(input).toEqual(expect.objectContaining({ mode: 'together', shared_target: 6, vs: false, my_target: null, pal_target: null }));
    expect(input.ends_on).not.toBeNull();
  });

  it('sin contactos invita a agregar uno', async () => {
    mockContactos = { data: [], isPending: false };
    await render(<Nuevo />);
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByText(w.noContacts)).toBeTruthy();
    await fireEvent.press(screen.getByText(w.addContact));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith('/(app)/(tabs)/shared');
  });

  it('los juegos todavía no se eligen', async () => {
    await render(<Nuevo />);
    const bingo = screen.getByRole('radio', { name: new RegExp(es.together.games.bingo.name) });
    expect(bingo.props.accessibilityState.disabled).toBe(true);
  });
});

describe('Detalle del reto (RF-TG5, RF-TG8)', () => {
  it('muestra las reglas, el avance y la racha', async () => {
    await render(<Detalle />);
    expect(screen.getByText(d.rules)).toBeTruthy();
    expect(screen.getByText(d.goal(es.together.you, '3 días por semana'))).toBeTruthy();
    expect(screen.getByText(d.goal('Ana Torres', '2 días por semana'))).toBeTruthy();
    expect(screen.getByText(d.streak)).toBeTruthy();
  });

  it('una invitación se acepta o se rechaza', async () => {
    mockRetos = { data: [reto({ created_by: ANA }, ['invited', 'active'])], isPending: false, isError: false };
    await render(<Detalle />);
    expect(screen.getByText(es.together.card.invitedBy('Ana Torres'))).toBeTruthy();
    await fireEvent.press(screen.getByText(d.accept));
    expect(mockRespond.mutate).toHaveBeenCalledWith({ id: 'r1', accept: true }, expect.anything());
  });

  it('quien lo creó cancela mientras el pal no acepta, con confirmación', async () => {
    mockRetos = { data: [reto({}, ['active', 'invited'])], isPending: false, isError: false };
    mockConfirm.mockResolvedValue(true);
    await render(<Detalle />);
    expect(screen.queryByText(d.pause)).toBeNull();
    await fireEvent.press(screen.getByText(d.cancel));
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ message: d.cancelConfirm, destructive: true }));
    expect(mockCancel.mutate).toHaveBeenCalledWith('r1', expect.anything());
  });

  it('el pal pausa o sale; salir pide confirmación', async () => {
    mockRetos = { data: [reto({ created_by: ANA })], isPending: false, isError: false };
    mockConfirm.mockResolvedValue(false);
    await render(<Detalle />);
    await fireEvent.press(screen.getByText(d.pause));
    expect(mockSetStatus.mutate).toHaveBeenCalledWith({ id: 'r1', status: 'paused' });
    await fireEvent.press(screen.getByText(d.leave));
    expect(mockSetStatus.mutate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(d.end)).toBeNull();
  });

  it('si el reto ya no está, lo dice', async () => {
    mockRetos = { data: [], isPending: false, isError: false };
    await render(<Detalle />);
    expect(screen.getByText(d.gone)).toBeTruthy();
  });
});
