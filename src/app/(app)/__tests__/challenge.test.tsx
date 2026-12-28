/**
 * Fitness Together (spec 14, T415 – T416): crear un reto en cuatro pasos, su detalle (aceptar, cancelar, salir),
 * "Me moví", los registros que ve el pal, reacciones y "Mandar ánimo" (T421).
 * Los hooks de datos se simulan; las reglas de verdad se prueban en el servicio demo y en la base.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import { toDayKey } from '@/lib/dates';
import { idDeMision, misionDelDia } from '@/lib/together/mission';
import type { BingoBoard, ChallengeCheckin, ChallengeNudge, ChallengeWithPeople, CheckinReaction, Contact, MissionSwap } from '@/types/domain';

const YO = 'yo';
const ANA = 'ana';
const mockCreate = { mutate: jest.fn(), isPending: false };
const mockRespond = { mutate: jest.fn(), isPending: false };
const mockSetStatus = { mutate: jest.fn(), isPending: false };
const mockEnd = { mutate: jest.fn(), isPending: false };
const mockCancel = { mutate: jest.fn(), isPending: false };
const mockRegister = { mutate: jest.fn(), isPending: false };
const mockUpdate = { mutate: jest.fn(), isPending: false };
const mockRemove = { mutate: jest.fn(), isPending: false };
let mockCheckins: ChallengeCheckin[] = [];
const mockSwap = { mutate: jest.fn(), isPending: false };
const mockBingo = { create: { mutate: jest.fn(), isPending: false }, reshuffle: { mutate: jest.fn(), isPending: false }, setSquare: { mutate: jest.fn(), isPending: false }, mark: { mutate: jest.fn(), isPending: false } };
let mockTableros: BingoBoard[] = [];
let mockSwaps: MissionSwap[] = [];
let mockReacciones: CheckinReaction[] = [];
let mockEnviados: ChallengeNudge[] = [];
const mockSetReaction = { mutate: jest.fn(), isPending: false };
const mockSendNudge = { mutate: jest.fn(), isPending: false };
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
  useChallengeCheckins: () => ({ data: mockCheckins }),
  useMoveMutations: () => ({ register: mockRegister, update: mockUpdate, remove: mockRemove }),
  useMissionSwaps: () => ({ data: mockSwaps }),
  useCheckinReactions: () => ({ data: mockReacciones }),
  useSetReaction: () => mockSetReaction,
  useNudges: () => ({ data: mockEnviados, isPending: false }),
  useSendNudge: () => mockSendNudge,
  useBingoBoards: () => ({ data: mockTableros }),
  useBingoMutations: () => mockBingo,
  usePeopleInChallenges: () => (id: string) => ({ id, nombre: id === 'ana' ? 'Ana Torres' : 'Demo', avatar_url: null, username: id }),
  useTogetherMutations: () => ({ create: mockCreate, respond: mockRespond, setStatus: mockSetStatus, setTarget: { mutate: jest.fn() }, end: mockEnd, cancel: mockCancel, swapMission: mockSwap }),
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
    bingo_size: null,
    bingo_win: null,
    bingo_shared: null,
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
  for (const m of [mockCreate, mockRespond, mockSetStatus, mockEnd, mockCancel, mockRegister, mockUpdate, mockRemove, mockSwap, mockSetReaction, mockSendNudge]) m.mutate.mockReset();
  mockReacciones = [];
  mockEnviados = [];
  mockCheckins = [];
  mockSwaps = [];
  mockTableros = [];
  for (const b of Object.values(mockBingo)) b.mutate.mockReset();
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
    await fireEvent.press(screen.getByText(w.days(60)));
    await fireEvent.press(screen.getByText(w.send));
    const input = mockCreate.mutate.mock.calls[0][0];
    expect(input).toEqual(expect.objectContaining({ mode: 'together', shared_target: 6, vs: false, my_target: null, pal_target: null }));
    // RF-TG34: 60 días contando el de inicio.
    const dias = Math.round((new Date(`${input.ends_on}T12:00`).getTime() - new Date(`${input.starts_on}T12:00`).getTime()) / 86_400_000);
    expect(dias).toBe(59);
  });

  it('elegir el Medidor compartido pone una sola meta para los dos (RF-TG20)', async () => {
    await render(<Nuevo />);
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(es.together.games.meter.name) }));
    expect(screen.getByRole('radio', { name: new RegExp(es.together.games.meter.name) }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByRole('radio', { name: /Ana Torres/ }));
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByText(w.sharedGoal)).toBeTruthy();
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(w.send));
    expect(mockCreate.mutate.mock.calls[0][0]).toEqual(expect.objectContaining({ mode: 'together', shared_target: 6, game: 'none' }));
  });

  it('la Misión del día se elige como juego (RF-TG21)', async () => {
    await render(<Nuevo />);
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(es.together.games.mission.name) }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByRole('radio', { name: /Ana Torres/ }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByText(new RegExp(es.together.games.mission.name))).toBeTruthy();
    await fireEvent.press(screen.getByText(w.send));
    expect(mockCreate.mutate.mock.calls[0][0]).toEqual(expect.objectContaining({ game: 'mission', mode: 'personal' }));
  });

  it('el Bingo se elige con su tamaño, condición y tablero (RF-TG17, RF-TG18)', async () => {
    await render(<Nuevo />);
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(es.together.games.bingo.name) }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByRole('radio', { name: /Ana Torres/ }));
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(es.together.bingo.sizeName(5)));
    await fireEvent.press(screen.getByText(es.together.bingo.wins.corners));
    await fireEvent.press(screen.getByText(es.together.bingo.boards.shared));
    expect(screen.getByText(es.together.bingo.boardsHint.shared)).toBeTruthy();
    await fireEvent.press(screen.getByText(w.next));
    await fireEvent.press(screen.getByText(w.send));
    expect(mockCreate.mutate.mock.calls[0][0]).toEqual(
      expect.objectContaining({ game: 'bingo', bingo: { size: 5, win: 'corners', shared: true } }),
    );
  });

  it('sin contactos invita a agregar uno', async () => {
    mockContactos = { data: [], isPending: false };
    await render(<Nuevo />);
    await fireEvent.press(screen.getByText(w.next));
    expect(screen.getByText(w.noContacts)).toBeTruthy();
    await fireEvent.press(screen.getByText(w.addContact));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith('/(app)/(tabs)/shared');
  });

  it('Misión y Bingo no se juntan: elegir uno quita el otro', async () => {
    await render(<Nuevo />);
    const opcion = (nombre: string) => screen.getByRole('radio', { name: new RegExp(nombre) });
    await fireEvent.press(opcion(es.together.games.mission.name));
    await fireEvent.press(opcion(es.together.games.bingo.name));
    expect(opcion(es.together.games.bingo.name).props.accessibilityState.checked).toBe(true);
    expect(opcion(es.together.games.mission.name).props.accessibilityState.checked).toBe(false);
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

const HOY = toDayKey(new Date());
const chk = (extra: Partial<ChallengeCheckin>): ChallengeCheckin => ({
  id: 'k', challenge_id: 'r1', user_id: YO, day: HOY, activity_type: 'gym', minutes: 60, reps: null, note: null, source: 'kavi', source_id: 'w1',
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...extra,
});
const mv = es.together.move;
const lg = es.together.log;

describe('Medidor y VS en el detalle (RF-TG6, RF-TG20)', () => {
  it('Juntos muestra el Medidor con lo de cada quien', async () => {
    mockRetos = { data: [reto({ mode: 'together', shared_target: 6, unit: 'days' })], isPending: false, isError: false };
    mockCheckins = [chk({ id: 'a' }), chk({ id: 'b', user_id: ANA, activity_type: 'walk', source: 'manual', source_id: 'm2' })];
    await render(<Detalle />);
    expect(screen.getByText(new RegExp(es.together.meter.title))).toBeTruthy();
    expect(screen.getByText(es.together.meter.filled('2 días', '6 días'))).toBeTruthy();
    expect(screen.getByText('Ana Torres · 1 día')).toBeTruthy();
  });

  it('con VS muestra quién va arriba por porcentaje de su meta', async () => {
    mockRetos = { data: [reto({ vs: true, cadence: 'total' })], isPending: false, isError: false };
    mockCheckins = [chk({ id: 'b', user_id: ANA, source: 'manual', source_id: 'm2' })];
    await render(<Detalle />);
    expect(screen.getByText(es.together.board.title)).toBeTruthy();
    expect(screen.getByText(es.together.board.leads('Ana Torres'))).toBeTruthy();
  });
});

describe('Me moví y registros (RF-TG9 – RF-TG13)', () => {
  it('el pal ve solo el resumen, y lo hecho a mano se marca como tal', async () => {
    mockCheckins = [
      chk({ id: 'a', user_id: ANA, activity_type: 'walk', minutes: 30, source: 'manual', source_id: 'm9', note: 'Al parque' }),
      chk({ id: 'b' }),
    ];
    await render(<Detalle />);
    expect(screen.getByText(lg.title)).toBeTruthy();
    expect(screen.getByText('Ana Torres · Caminata · 30 min')).toBeTruthy();
    expect(screen.getByText(new RegExp(lg.manual))).toBeTruthy();
    expect(screen.getByText('Al parque')).toBeTruthy();
    expect(screen.getByText(`${es.together.you} · ${es.together.moves.gym} · 60 min`)).toBeTruthy();
    // Lo del pal no se edita; lo mío de hoy sí.
    expect(screen.getAllByRole('button', { name: new RegExp(lg.edit('')) })).toHaveLength(1);
  });

  it('"Me moví" registra el movimiento en los retos de ese día', async () => {
    await render(<Detalle />);
    await fireEvent.press(screen.getByText(mv.button));
    expect(screen.getByText(mv.hint)).toBeTruthy();
    expect(screen.getByText(mv.countsIn(1))).toBeTruthy();
    await fireEvent.press(screen.getByText(es.together.moves.yoga));
    await fireEvent.press(screen.getByLabelText(`${w.more}: ${mv.minutes}`));
    await fireEvent.press(screen.getByText(mv.save));
    expect(mockRegister.mutate).toHaveBeenCalledWith(
      { retos: mockRetos.data, movimiento: { tipo: 'yoga', minutos: 35, reps: null, nota: '', day: HOY } },
      expect.anything(),
    );
    mockRegister.mutate.mock.calls[0][1].onSuccess();
    expect(mockSnackbar).toHaveBeenCalledWith({ message: mv.saved });
  });

  it('en pausa no se ofrece', async () => {
    mockRetos = { data: [reto({}, ['paused', 'active'])], isPending: false, isError: false };
    await render(<Detalle />);
    expect(screen.queryByText(mv.button)).toBeNull();
  });

  it('un movimiento mío se corrige o se borra hasta mañana', async () => {
    mockCheckins = [chk({ id: 'm', activity_type: 'dance', minutes: 20, source: 'manual', source_id: 'm1' })];
    mockConfirm.mockResolvedValue(true);
    await render(<Detalle />);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(lg.edit(es.together.moves.dance)) }));
    expect(screen.getByText(mv.editTitle)).toBeTruthy();
    await fireEvent.press(screen.getByText(mv.save));
    expect(mockUpdate.mutate).toHaveBeenCalledWith({ sourceId: 'm1', cambios: { tipo: 'dance', minutos: 20, reps: null, nota: '' } }, expect.anything());
    await fireEvent.press(screen.getByText(mv.delete));
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ message: mv.deleteConfirm, destructive: true }));
    expect(mockRemove.mutate).toHaveBeenCalledWith('m1', expect.anything());
  });

  it('de un entreno de KAVI solo se cambia la nota', async () => {
    mockCheckins = [chk({})];
    await render(<Detalle />);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(lg.edit(es.together.moves.gym)) }));
    expect(screen.getByText(mv.fromKaviHint)).toBeTruthy();
    expect(screen.queryByText(mv.type)).toBeNull();
    expect(screen.queryByText(mv.delete)).toBeNull();
  });

  it('de un entreno de otra app (Health Connect) también solo se cambia la nota', async () => {
    mockCheckins = [chk({ activity_type: 'yoga', minutes: 35, source: 'health', source_id: 'h1' })];
    await render(<Detalle />);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(lg.edit(es.together.moves.yoga)) }));
    expect(screen.getByText(mv.fromHealthHint)).toBeTruthy();
    expect(screen.queryByText(mv.type)).toBeNull();
    expect(screen.queryByText(mv.delete)).toBeNull();
  });
});

describe('Misión del día (RF-TG21)', () => {
  const ms = es.together.mission;
  beforeEach(() => {
    mockRetos = { data: [reto({ game: 'mission' })], isPending: false, isError: false };
  });

  it('propone la misma misión para los dos y "La hice" cuenta sin repetir', async () => {
    const mision = misionDelDia('r1', HOY, false);
    await render(<Detalle />);
    expect(screen.getByText(ms.title)).toBeTruthy();
    expect(screen.getByText(es.together.activities[mision.id])).toBeTruthy();
    expect(screen.getByText(ms.palPending('Ana Torres'))).toBeTruthy();
    expect(screen.getByText(ms.noPressure)).toBeTruthy();
    await fireEvent.press(screen.getByText(ms.done));
    expect(mockRegister.mutate).toHaveBeenCalledWith(
      { retos: mockRetos.data, movimiento: { tipo: mision.tipo, minutos: mision.minutos, day: HOY }, sourceId: idDeMision('r1', HOY, YO) },
      expect.anything(),
    );
  });

  it('se cambia una vez al día', async () => {
    await render(<Detalle />);
    await fireEvent.press(screen.getByText(ms.swap));
    expect(mockSwap.mutate).toHaveBeenCalledWith({ id: 'r1', day: HOY }, expect.anything());
  });

  it('si Ana ya la cambió, se ve la nueva y no se puede cambiar otra vez', async () => {
    mockSwaps = [{ challenge_id: 'r1', day: HOY, swapped_by: ANA, created_at: '' }];
    await render(<Detalle />);
    expect(screen.getByText(es.together.activities[misionDelDia('r1', HOY, true).id])).toBeTruthy();
    expect(screen.getByText(ms.swappedBy('Ana Torres'))).toBeTruthy();
    expect(screen.queryByText(ms.swap)).toBeNull();
  });

  it('hecha por las dos', async () => {
    mockCheckins = [
      chk({ id: 'a', source: 'manual', source_id: idDeMision('r1', HOY, YO) }),
      chk({ id: 'b', user_id: ANA, source: 'manual', source_id: idDeMision('r1', HOY, ANA) }),
    ];
    await render(<Detalle />);
    expect(screen.getByLabelText(`${ms.title}: ${ms.isDone}`)).toBeTruthy();
    expect(screen.queryByText(ms.done)).toBeNull();
    expect(screen.getByText(ms.palDone('Ana Torres'))).toBeTruthy();
    // Ya hecha no se cambia.
    expect(screen.queryByText(ms.swap)).toBeNull();
  });

  it('sin misión en el reto no aparece', async () => {
    mockRetos = { data: [reto()], isPending: false, isError: false };
    await render(<Detalle />);
    expect(screen.queryByText(ms.title)).toBeNull();
  });
});

describe('Bingo (RF-TG17 – RF-TG19)', () => {
  const bg = es.together.bingo;
  const tableroDe = (owner: string | null, extra: Partial<BingoBoard> = {}): BingoBoard => ({
    id: `t-${owner}`, challenge_id: 'r1', owner_id: owner, created_by: owner ?? YO, started_at: null, created_at: '',
    squares: Array.from({ length: 9 }, (_, p) => ({
      id: `${owner}-${p}`, board_id: `t-${owner}`, position: p, activity_id: p === 4 ? null : ['walk_10', 'yoga_15', 'stairs', 'balance', 'x', 'bike_20', 'swim_20', 'dance_15', 'easy_jog'][p],
      checkin_id: null, marked_by: null, marked_at: null,
    })),
    ...extra,
  });
  beforeEach(() => {
    mockRetos = { data: [reto({ game: 'bingo', bingo_size: 3, bingo_win: 'line', bingo_shared: false })], isPending: false, isError: false };
  });

  it('sin tablero, KAVI lo arma al azar', async () => {
    await render(<Detalle />);
    expect(screen.getByText(bg.buildHint)).toBeTruthy();
    await fireEvent.press(screen.getByText(bg.build));
    const args = mockBingo.create.mutate.mock.calls[0][0];
    expect(args).toEqual(expect.objectContaining({ challengeId: 'r1', shared: false }));
    expect(args.activities).toHaveLength(9);
    expect(args.activities[4]).toBeNull();
  });

  it('se marca una casilla con un registro mío de hoy', async () => {
    mockTableros = [tableroDe(YO)];
    mockCheckins = [chk({ id: 'k1', activity_type: 'walk', minutes: 20, source: 'manual', source_id: 'm1' })];
    await render(<Detalle />);
    expect(screen.getByText(bg.progress(0, 8))).toBeTruthy();
    expect(screen.getByText(bg.left(2))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: bg.squareA11y(es.together.activities.walk_10, bg.unmarked) }));
    expect(screen.getByText(bg.mark)).toBeTruthy();
    expect(screen.getByText(bg.change)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${es.together.moves.walk} · 20 min`) }));
    expect(mockBingo.mark.mutate).toHaveBeenCalledWith({ squareId: 'yo-0', checkinId: 'k1' }, expect.anything());
  });

  it('sin registros invita a "Me moví"; empezado ya no se cambia', async () => {
    mockTableros = [tableroDe(YO, { started_at: '2027-01-01T00:00:00Z' })];
    await render(<Detalle />);
    expect(screen.queryByText(bg.shuffle)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: bg.squareA11y(es.together.activities.stairs, bg.unmarked) }));
    expect(screen.getByText(bg.noCheckins)).toBeTruthy();
    expect(screen.queryByText(bg.change)).toBeNull();
  });

  it('el tablero de Ana se ve pero no se toca', async () => {
    mockTableros = [tableroDe(YO), tableroDe(ANA)];
    await render(<Detalle />);
    await fireEvent.press(screen.getByText(bg.ofPal('Ana Torres')));
    expect(screen.getByText(bg.readOnly)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: bg.squareA11y(es.together.activities.walk_10, bg.unmarked) }));
    expect(screen.queryByText(bg.mark)).toBeNull();
  });
});

describe('Reacciones y "Mandar ánimo" (RF-TG23, RF-TG24)', () => {
  const ch = es.together.cheer;
  const deAna = () => chk({ id: 'a', user_id: ANA, activity_type: 'walk', minutes: 30, source: 'manual', source_id: 'm9' });
  const enviado = (n: number): ChallengeNudge => ({
    id: `n${n}`, challenge_id: 'r1', sender_id: YO, recipient_id: ANA, phrase: 'tu_puedes', created_at: new Date().toISOString(),
  });
  const reaccionar = new RegExp(ch.react(''));

  it('se reacciona a lo del pal, no a lo propio, y se ven las reacciones de cada quien', async () => {
    mockCheckins = [deAna(), chk({ id: 'b' })];
    mockReacciones = [{ checkin_id: 'b', user_id: ANA, reaction: 'vamos', created_at: '' }];
    await render(<Detalle />);
    expect(screen.getByText(ch.fromPal('Ana Torres', ch.reactions.vamos))).toBeTruthy();
    expect(screen.getAllByRole('button', { name: reaccionar })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: reaccionar }));
    expect(screen.getByText(ch.reactHint)).toBeTruthy();
    expect(screen.queryByText(ch.remove)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: ch.reactions.bien }));
    expect(mockSetReaction.mutate).toHaveBeenCalledWith({ checkinId: 'a', reaction: 'bien' }, expect.anything());
  });

  it('mi reacción se ve, se cambia o se quita', async () => {
    mockCheckins = [deAna()];
    mockReacciones = [{ checkin_id: 'a', user_id: YO, reaction: 'orgullo', created_at: '' }];
    await render(<Detalle />);
    expect(screen.getByText(ch.fromPal(es.together.you, ch.reactions.orgullo))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(ch.reactions.orgullo) }));
    // Elegir la misma no manda nada.
    await fireEvent.press(screen.getByRole('button', { name: ch.reactions.orgullo }));
    expect(mockSetReaction.mutate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(ch.reactions.orgullo) }));
    await fireEvent.press(screen.getByText(ch.remove));
    expect(mockSetReaction.mutate).toHaveBeenCalledWith({ checkinId: 'a', reaction: null }, expect.anything());
  });

  it('en un reto terminado las reacciones se ven, pero ya no se ponen', async () => {
    mockRetos = { data: [reto({ status: 'ended' })], isPending: false, isError: false };
    mockCheckins = [deAna()];
    mockReacciones = [{ checkin_id: 'a', user_id: YO, reaction: 'bien', created_at: '' }];
    await render(<Detalle />);
    expect(screen.getByText(ch.fromPal(es.together.you, ch.reactions.bien))).toBeTruthy();
    expect(screen.queryByRole('button', { name: reaccionar })).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(ch.reactions.bien) })).toBeNull();
    expect(screen.queryByText(ch.send)).toBeNull();
  });

  it('"Mandar ánimo" manda una frase a Ana y lo confirma', async () => {
    mockEnviados = [enviado(1)];
    await render(<Detalle />);
    await fireEvent.press(screen.getByText(ch.send));
    expect(screen.getByText(ch.sendTitle('Ana Torres'))).toBeTruthy();
    expect(screen.getByText(ch.left(2))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: ch.phrases.racha }));
    const [datos, opciones] = mockSendNudge.mutate.mock.calls[0];
    expect(datos).toEqual({ challengeId: 'r1', recipientId: ANA, phrase: 'racha' });
    opciones.onSuccess();
    expect(mockSnackbar).toHaveBeenCalledWith({ message: ch.sent('Ana Torres') });
  });

  it('con 3 enviados hoy el botón explica que ya no se puede', async () => {
    mockEnviados = [enviado(1), enviado(2), enviado(3)];
    await render(<Detalle />);
    expect(screen.getByText(ch.limit)).toBeTruthy();
    expect(screen.getByRole('button', { name: ch.send })).toBeDisabled();
  });

  it('los de ayer no cuentan para hoy', async () => {
    const ayer = new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString();
    mockEnviados = [1, 2, 3].map((n) => ({ ...enviado(n), created_at: ayer }));
    await render(<Detalle />);
    expect(screen.queryByText(ch.limit)).toBeNull();
    expect(screen.getByRole('button', { name: ch.send })).not.toBeDisabled();
  });

  it('a un pal en pausa no se le manda ánimo, pero sí se le reacciona', async () => {
    mockRetos = { data: [reto({}, ['active', 'paused'])], isPending: false, isError: false };
    mockCheckins = [deAna()];
    await render(<Detalle />);
    expect(screen.queryByText(ch.send)).toBeNull();
    expect(screen.getByRole('button', { name: reaccionar })).toBeTruthy();
  });
});

describe('Cómo se ve el avance (RF-TG32 – RF-TG37)', () => {
  const p = es.together.progress;
  const enDias = (n: number) => {
    const f = new Date();
    f.setDate(f.getDate() + n);
    return toDayKey(f);
  };

  it('"Día X de Y", Racha · Días juntos · Mejor, la semana en círculos y los registros de cada quien', async () => {
    mockRetos = { data: [reto({ starts_on: enDias(-21), ends_on: enDias(38) })], isPending: false, isError: false };
    mockCheckins = [chk({ id: 'a', user_id: ANA, source: 'manual', source_id: 'm1' }), chk({ id: 'b' })];
    await render(<Detalle />);
    expect(screen.getByText(p.dayOf(22, 60))).toBeTruthy();
    expect(screen.getByLabelText(`${p.daysTogether}: 1`)).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(`^${p.streak}: `))).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(`^${p.best}: `))).toBeTruthy();
    expect(screen.getByText(p.weekTitle)).toBeTruthy();
    // Hoy, con registro, en los círculos de las dos.
    expect(screen.getAllByLabelText(new RegExp(`${p.states.hecho}, ${p.today}$`))).toHaveLength(2);
    expect(screen.getByLabelText(`Ana Torres: ${p.countsRow(1, 1)}`)).toBeTruthy();
    expect(screen.getByText(p.minutesTitle)).toBeTruthy();
  });

  it('sin fin dice solo el día; si Ana no ha aceptado, solo mis días', async () => {
    mockRetos = { data: [reto({ starts_on: enDias(-4) }, ['active', 'invited'])], isPending: false, isError: false };
    await render(<Detalle />);
    expect(screen.getByText(p.day(5))).toBeTruthy();
    expect(screen.getByLabelText(`${p.yourDays}: 0`)).toBeTruthy();
    expect(screen.queryByText(p.daysTogether)).toBeNull();
  });

  it('"Hoy ya te moviste": lo que llegó de otra app dice de dónde viene y no se deshace aquí', async () => {
    mockCheckins = [chk({ id: 'h', activity_type: 'walk', minutes: 30, source: 'health', source_id: 'h1' })];
    await render(<Detalle />);
    expect(screen.getByText(p.fromHealth)).toBeTruthy();
    expect(screen.queryByText(p.fromKavi)).toBeNull();
    expect(screen.queryAllByRole('button', { name: new RegExp(`^${p.undoA11y('')}`) })).toHaveLength(0);
  });

  it('"Hoy ya te moviste": lo hecho a mano se deshace con confirmación; lo del Gym Tracker no', async () => {
    mockCheckins = [chk({ id: 'a', activity_type: 'walk', minutes: 20, source: 'manual', source_id: 'm7' }), chk({ id: 'b' })];
    mockConfirm.mockResolvedValue(true);
    await render(<Detalle />);
    expect(screen.getByText(p.todayTitle)).toBeTruthy();
    expect(screen.queryByText(mv.button)).toBeNull();
    expect(screen.getByText(p.fromKavi)).toBeTruthy();
    const deshacer = screen.getAllByRole('button', { name: new RegExp(`^${p.undoA11y('')}`) });
    expect(deshacer).toHaveLength(1);
    await fireEvent.press(deshacer[0]);
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ message: p.undoConfirm, destructive: true }));
    expect(mockRemove.mutate).toHaveBeenCalledWith('m7', expect.anything());
    mockRemove.mutate.mock.calls[0][1].onSuccess();
    expect(mockSnackbar).toHaveBeenCalledWith({ message: p.undone });
    // Se puede seguir registrando.
    await fireEvent.press(screen.getByText(p.moreToday));
    expect(screen.getByText(mv.hint)).toBeTruthy();
  });

  it('si no confirma, no se deshace', async () => {
    mockCheckins = [chk({ id: 'a', activity_type: 'walk', minutes: 20, source: 'manual', source_id: 'm7' })];
    mockConfirm.mockResolvedValue(false);
    await render(<Detalle />);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${p.undoA11y('')}`) }));
    expect(mockRemove.mutate).not.toHaveBeenCalled();
  });

  it('en VS la corona va con quien va arriba por porcentaje', async () => {
    mockRetos = { data: [reto({ vs: true, cadence: 'total' })], isPending: false, isError: false };
    mockCheckins = [chk({ id: 'b', user_id: ANA, source: 'manual', source_id: 'm2' })];
    await render(<Detalle />);
    expect(screen.getByLabelText(`Ana Torres, ${p.ahead}: ${p.countsRow(1, 1)}`)).toBeTruthy();
    expect(screen.queryByLabelText(new RegExp(`^${es.together.you}, ${p.ahead}`))).toBeNull();
  });
});
