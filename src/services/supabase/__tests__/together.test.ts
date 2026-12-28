/**
 * Fitness Together contra Supabase (spec 14, T413). La RLS y los triggers se prueban en Postgres con
 * `supabase/tests/together.sql`; aquí, que las consultas sean las correctas y que los errores lleguen traducidos.
 */
import { fakeSupabase } from '@/services/supabase/__tests__/fake-supabase';

const mockSb = fakeSupabase();
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockSb.client }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras el mock */
const { supabaseTogether } = require('@/services/supabase/together') as typeof import('@/services/supabase/together');

beforeEach(() => {
  mockSb.llamadas.length = 0;
  mockSb.responder({ data: null, error: null });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

const fila = (extra: Record<string, unknown> = {}) => ({
  id: 'r1',
  created_by: 'u1',
  shared_target: '300',
  exercise_ids: null,
  participants: [
    { user_id: 'u1', status: 'active', target: '3' },
    { user_id: 'u2', status: 'invited', target: null },
  ],
  pauses: null,
  ...extra,
});

describe('listChallenges', () => {
  it('trae participantes y pausas con columnas explícitas y normaliza los números', async () => {
    mockSb.responder({ data: [fila()], error: null });
    const [r] = await supabaseTogether.listChallenges('u1');
    const columnas = String(mockSb.argsDe('select')?.[0]);
    expect(columnas).not.toContain('*');
    expect(columnas).toContain('participants:challenge_participants(');
    expect(columnas).toContain('pauses:challenge_pauses(');
    expect(r.shared_target).toBe(300);
    expect(r.participants[0].target).toBe(3);
    expect(r.exercise_ids).toEqual([]);
    expect(r.pauses).toEqual([]);
  });

  it('esconde los retos que rechacé o donde no tengo fila', async () => {
    mockSb.responder({
      data: [fila({ id: 'a' }), fila({ id: 'b', participants: [{ user_id: 'u1', status: 'declined', target: null }] }), fila({ id: 'c', participants: [] })],
      error: null,
    });
    expect((await supabaseTogether.listChallenges('u1')).map((r) => r.id)).toEqual(['a']);
  });
});

describe('createChallenge', () => {
  const input = {
    name: '  Moverse  ',
    kind: 'active_days' as const,
    unit: 'days' as const,
    cadence: 'week' as const,
    mode: 'personal' as const,
    vs: false,
    game: 'none' as const,
    starts_on: '2027-01-04',
    my_target: 3,
    pal_id: 'u2',
    pal_target: 2,
  };

  it('inserta el reto y las dos filas de participantes en una sola instrucción', async () => {
    mockSb.encolar({ data: { id: 'r1' }, error: null }, { data: null, error: null }, { data: fila(), error: null });
    await supabaseTogether.createChallenge('u1', input);
    const inserts = mockSb.llamadas.filter((l) => l[0] === 'insert');
    expect(inserts[0][1]).toEqual(expect.objectContaining({ created_by: 'u1', name: 'Moverse', shared_target: null }));
    expect(inserts[1][1]).toEqual([
      expect.objectContaining({ user_id: 'u1', role: 'owner', status: 'active', target: 3 }),
      expect.objectContaining({ user_id: 'u2', role: 'member', status: 'invited', target: 2 }),
    ]);
  });

  it('si el pal no es contacto, borra el reto huérfano y lo dice', async () => {
    mockSb.encolar(
      { data: { id: 'r1' }, error: null },
      { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "challenge_participants"' } },
      { data: null, error: null },
    );
    await expect(supabaseTogether.createChallenge('u1', input)).rejects.toThrow('Solo puedes invitar a tus contactos.');
    expect(mockSb.llamadas.some((l) => l[0] === 'delete')).toBe(true);
  });
});

describe('estados y reglas', () => {
  it('aceptar cambia solo mi fila', async () => {
    await supabaseTogether.respondToInvitation('u2', 'r1', true);
    expect(mockSb.argsDe('update')).toEqual([{ status: 'active' }]);
    const eqs = mockSb.llamadas.filter((l) => l[0] === 'eq').map((l) => l.slice(1));
    expect(eqs).toEqual([['challenge_id', 'r1'], ['user_id', 'u2']]);
  });

  it('el tope de dos llega con su aviso', async () => {
    mockSb.responder({ data: null, error: { code: 'P0001', message: 'together_two_people', hint: 'together_two_people' } as never });
    await expect(supabaseTogether.setMyStatus('u1', 'r1', 'paused')).rejects.toThrow('Por ahora los retos son de dos personas.');
  });
});

describe('check-ins y reacciones', () => {
  it('guarda con upsert por reto y fuente', async () => {
    mockSb.responder({ data: [], error: null });
    await supabaseTogether.saveCheckins('u1', [
      { challenge_id: 'r1', day: '2027-01-04', activity_type: 'gym', minutes: 50, source: 'kavi', source_id: 'w1' },
    ]);
    const args = mockSb.argsDe('upsert');
    expect(args?.[0]).toEqual([expect.objectContaining({ user_id: 'u1', source_id: 'w1', reps: null, note: null })]);
    expect(args?.[1]).toEqual({ onConflict: 'challenge_id,source_id' });
  });

  it('un día cerrado se explica', async () => {
    mockSb.responder({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "challenge_checkins"' } });
    await expect(
      supabaseTogether.saveCheckins('u1', [{ challenge_id: 'r1', day: '2020-01-01', activity_type: 'walk', source: 'manual', source_id: 'm1' }]),
    ).rejects.toThrow('Ese día ya cerró');
  });

  it('sin ids no consulta', async () => {
    expect(await supabaseTogether.listCheckins('u1', [])).toEqual([]);
    expect(await supabaseTogether.listReactions('u1', [])).toEqual([]);
    expect(mockSb.llamadas).toEqual([]);
  });

  it('quitar una reacción la borra; ponerla hace upsert', async () => {
    await supabaseTogether.setReaction('u1', 'c1', null);
    expect(mockSb.llamadas.some((l) => l[0] === 'delete')).toBe(true);
    mockSb.llamadas.length = 0;
    await supabaseTogether.setReaction('u1', 'c1', 'orgullo');
    expect(mockSb.argsDe('upsert')).toEqual([{ checkin_id: 'c1', user_id: 'u1', reaction: 'orgullo' }, { onConflict: 'checkin_id,user_id' }]);
  });
});

describe('Misión del día (T418)', () => {
  it('lista los cambios con columnas explícitas y cambia insertando a mi nombre', async () => {
    mockSb.responder({ data: [], error: null });
    await supabaseTogether.listMissionSwaps('u1', ['r1']);
    expect(String(mockSb.argsDe('select')?.[0])).toBe('challenge_id, day, swapped_by, created_at');
    mockSb.llamadas.length = 0;
    mockSb.responder({ data: { challenge_id: 'r1', day: '2027-01-04', swapped_by: 'u1', created_at: '' }, error: null });
    await supabaseTogether.swapMission('u1', 'r1', '2027-01-04');
    expect(mockSb.argsDe('insert')?.[0]).toEqual({ challenge_id: 'r1', day: '2027-01-04', swapped_by: 'u1' });
  });

  it('el segundo cambio del día se explica', async () => {
    mockSb.responder({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "challenge_mission_swaps_pkey"' } });
    await expect(supabaseTogether.swapMission('u1', 'r1', '2027-01-04')).rejects.toThrow('La misión de hoy ya se cambió');
  });

  it('sin ids no consulta', async () => {
    expect(await supabaseTogether.listMissionSwaps('u1', [])).toEqual([]);
    expect(mockSb.llamadas).toEqual([]);
  });
});

describe('Bingo (T419)', () => {
  it('lista tableros con sus casillas ordenadas', async () => {
    mockSb.responder({ data: [{ id: 'b1', squares: [{ position: 2 }, { position: 0 }, { position: 1 }] }], error: null });
    const [t] = await supabaseTogether.listBingoBoards('u1', ['r1']);
    expect(String(mockSb.argsDe('select')?.[0])).toContain('squares:bingo_squares(');
    expect(t.squares.map((q) => q.position)).toEqual([0, 1, 2]);
  });

  it('arma el tablero propio y sus casillas en una instrucción', async () => {
    mockSb.responder({ data: { id: 'b1', squares: [] }, error: null });
    await supabaseTogether.createBingoBoard('u1', 'r1', false, ['a', null, 'b']);
    const inserts = mockSb.llamadas.filter((l) => l[0] === 'insert').map((l) => l[1]);
    expect(inserts[0]).toEqual({ challenge_id: 'r1', owner_id: 'u1', created_by: 'u1' });
    expect(inserts[1]).toEqual([
      { board_id: 'b1', position: 0, activity_id: 'a' },
      { board_id: 'b1', position: 1, activity_id: null },
      { board_id: 'b1', position: 2, activity_id: 'b' },
    ]);
  });

  it('marcar manda solo el check-in: quién y cuándo los pone la base', async () => {
    await supabaseTogether.markBingoSquare('u1', 'q1', 'c1');
    expect(mockSb.argsDe('update')?.[0]).toEqual({ checkin_id: 'c1' });
  });

  it('las reglas del tablero llegan con su aviso', async () => {
    mockSb.responder({ data: null, error: { code: 'P0001', message: 'bingo_started', hint: 'bingo_started' } as never });
    await expect(supabaseTogether.setBingoSquare('u1', 'q1', 'stairs')).rejects.toThrow('El tablero ya empezó');
  });
});

describe('avisos y ajustes (T420)', () => {
  it('lista los avisos con columnas explícitas, lo más nuevo primero', async () => {
    mockSb.responder({ data: [{ id: 'n1' }], error: null });
    expect(await supabaseTogether.listNotifications('u1')).toEqual([{ id: 'n1' }]);
    expect(mockSb.argsDe('from')).toEqual(['notifications']);
    expect(String(mockSb.argsDe('select')?.[0])).not.toContain('*');
    expect(mockSb.argsDe('order')).toEqual(['created_at', { ascending: false }]);
  });

  it('marcar leídos solo manda la hora de lectura de los que faltan', async () => {
    await supabaseTogether.markNotificationsRead('u1', ['n1', 'n2']);
    expect(Object.keys(mockSb.argsDe('update')?.[0] as object)).toEqual(['read_at']);
    expect(mockSb.argsDe('in')).toEqual(['id', ['n1', 'n2']]);
    expect(mockSb.argsDe('is')).toEqual(['read_at', null]);
  });

  it('sin ids no marca nada', async () => {
    await supabaseTogether.markNotificationsRead('u1', []);
    expect(mockSb.llamadas).toEqual([]);
  });

  it('sin fila, los ajustes de omisión; con fila, las horas en HH:mm', async () => {
    mockSb.responder({ data: null, error: null });
    expect(await supabaseTogether.getTogetherSettings('u1')).toEqual(expect.objectContaining({ nudges: true, quiet_start: '22:00', quiet_end: '08:00' }));
    mockSb.responder({
      data: { muted_pals: ['u2'], muted_challenges: null, nudges: false, quiet_start: '23:00:00', quiet_end: '07:30:00', time_zone: 'Europe/Madrid' },
      error: null,
    });
    expect(await supabaseTogether.getTogetherSettings('u1')).toEqual({
      muted_pals: ['u2'],
      muted_challenges: [],
      nudges: false,
      quiet_start: '23:00',
      quiet_end: '07:30',
      time_zone: 'Europe/Madrid',
    });
  });

  it('guardar combina con lo actual y hace upsert de mi fila', async () => {
    mockSb.responder({
      data: { muted_pals: [], muted_challenges: [], nudges: true, quiet_start: '22:00:00', quiet_end: '08:00:00', time_zone: 'America/Mexico_City' },
      error: null,
    });
    await supabaseTogether.saveTogetherSettings('u1', { nudges: false });
    const fila = mockSb.argsDe('upsert')?.[0] as Record<string, unknown>;
    expect(fila).toEqual(expect.objectContaining({ user_id: 'u1', nudges: false, quiet_start: '22:00', time_zone: 'America/Mexico_City' }));
    expect(mockSb.argsDe('upsert')?.[1]).toEqual({ onConflict: 'user_id' });
  });
});

describe('reacciones y empujoncitos (T421)', () => {
  it('mandar ánimo inserta solo reto, destinatario y frase: quién y cuándo los pone la base', async () => {
    mockSb.responder({ data: { id: 'n1', challenge_id: 'r1', sender_id: 'u1', recipient_id: 'u2', phrase: 'racha', created_at: '' }, error: null });
    const n = await supabaseTogether.sendNudge('u1', 'r1', 'u2', 'racha');
    expect(mockSb.argsDe('from')).toEqual(['challenge_nudges']);
    expect(mockSb.argsDe('insert')?.[0]).toEqual({ challenge_id: 'r1', recipient_id: 'u2', phrase: 'racha' });
    expect(n.id).toBe('n1');
  });

  it('el tope de 3 al día llega con su aviso', async () => {
    mockSb.responder({ data: null, error: { code: 'P0001', message: 'together_nudge_limit', hint: 'together_nudge_limit' } as never });
    await expect(supabaseTogether.sendNudge('u1', 'r1', 'u2', 'tu_puedes')).rejects.toThrow('Ya mandaste 3 ánimos hoy');
  });

  it('a un pal en pausa o fuera del reto lo rechaza la RLS con un mensaje claro', async () => {
    mockSb.responder({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "challenge_nudges"' } as never });
    await expect(supabaseTogether.sendNudge('u1', 'r1', 'u2', 'tu_puedes')).rejects.toThrow('ya no se puede mandar ánimo');
  });

  it('lista solo lo que mandé en esos retos, desde hace dos días', async () => {
    mockSb.responder({ data: [], error: null });
    await supabaseTogether.listNudges('u1', ['r1']);
    expect(mockSb.argsDe('eq')).toEqual(['sender_id', 'u1']);
    expect(mockSb.argsDe('in')).toEqual(['challenge_id', ['r1']]);
    expect(mockSb.argsDe('gte')?.[0]).toBe('created_at');
    mockSb.llamadas.length = 0;
    expect(await supabaseTogether.listNudges('u1', [])).toEqual([]);
    expect(mockSb.llamadas).toEqual([]);
  });
});

describe('teléfonos para el push (T422)', () => {
  it('registrar pasa por la función de la base, que mueve el token si era de otra cuenta', async () => {
    await supabaseTogether.registerPushToken('u1', 'ExponentPushToken[abc]', 'android', 'es');
    expect(mockSb.llamadas).toContainEqual(['rpc', 'register_push_token', { p_token: 'ExponentPushToken[abc]', p_platform: 'android', p_locale: 'es' }]);
  });

  it('olvidar borra solo mi renglón de ese token', async () => {
    await supabaseTogether.unregisterPushToken('u1', 'ExponentPushToken[abc]');
    expect(mockSb.argsDe('from')).toEqual(['push_tokens']);
    expect(mockSb.llamadas.filter((l) => l[0] === 'eq')).toEqual([
      ['eq', 'token', 'ExponentPushToken[abc]'],
      ['eq', 'user_id', 'u1'],
    ]);
  });
});
