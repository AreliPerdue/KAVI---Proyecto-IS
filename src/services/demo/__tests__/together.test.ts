/**
 * Fitness Together en el demo (spec 14, T413). Tiene que portarse como la base: las mismas reglas que prueba
 * `supabase/tests/together.sql` en Postgres (solo contactos, de dos, estados, días cerrados, una vez por entreno).
 */
import { addDays } from 'date-fns';

import { toDayKey } from '@/lib/dates';
import type { TogetherApi } from '@/services/contracts';
import type { NewChallengeInput } from '@/types/domain';

const YO = 'demo-user';
const ANA = 'demo-ana';
const LUIS = 'demo-luis';
const PEDRO = 'demo-pedro';

function fresh(): TogetherApi {
  jest.resetModules();
  /* eslint-disable-next-line @typescript-eslint/no-require-imports -- recarga deliberada del estado demo */
  return (require('@/services/demo/together') as typeof import('@/services/demo/together')).demoTogether;
}

const hoy = () => toDayKey(new Date());

function reto(extra: Partial<NewChallengeInput> = {}): NewChallengeInput {
  return {
    name: 'Entrenos de la semana',
    kind: 'workouts',
    unit: 'workouts',
    cadence: 'week',
    mode: 'personal',
    vs: false,
    game: 'none',
    starts_on: toDayKey(addDays(new Date(), -3)),
    my_target: 3,
    pal_id: ANA,
    pal_target: 2,
    ...extra,
  };
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('el escenario de ejemplo', () => {
  it('trae el reto con Ana andando, la invitación de Pedro y un Bingo con Ana', async () => {
    const api = fresh();
    const retos = await api.listChallenges(YO);
    expect(retos.map((r) => r.id).sort()).toEqual(['reto-ana', 'reto-bingo', 'reto-pedro']);
    const [deAna] = await api.listBingoBoards(YO, ['reto-bingo']);
    expect(deAna.owner_id).toBe(ANA);
    expect(deAna.squares).toHaveLength(16);
    expect(deAna.squares.filter((q) => q.checkin_id)).toHaveLength(3);
    const pedro = retos.find((r) => r.id === 'reto-pedro');
    expect(pedro?.participants.find((p) => p.user_id === YO)?.status).toBe('invited');
    const checkins = await api.listCheckins(YO, ['reto-ana']);
    expect(checkins.some((c) => c.user_id === ANA)).toBe(true);
  });
});

describe('crear un reto (RF-TG4, RF-TG5)', () => {
  it('me deja como dueña activa e invita al pal', async () => {
    const api = fresh();
    const r = await api.createChallenge(YO, reto());
    expect(r.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ user_id: YO, role: 'owner', status: 'active', target: 3 }),
        expect.objectContaining({ user_id: ANA, role: 'member', status: 'invited', target: 2 }),
      ]),
    );
    expect((await api.listChallenges(ANA)).some((x) => x.id === r.id)).toBe(true);
  });

  it('solo con contactos aceptados', async () => {
    const api = fresh();
    // Luis solo mandó solicitud: todavía no es contacto.
    await expect(api.createChallenge(YO, reto({ pal_id: LUIS }))).rejects.toThrow('Solo puedes invitar a tus contactos.');
  });

  it('Juntos pide meta compartida y no lleva VS ni metas personales', async () => {
    const api = fresh();
    await expect(api.createChallenge(YO, reto({ mode: 'together', vs: true, shared_target: 100 }))).rejects.toThrow();
    const r = await api.createChallenge(YO, reto({ mode: 'together', shared_target: 300 }));
    expect(r.shared_target).toBe(300);
    expect(r.participants.every((p) => p.target === null)).toBe(true);
  });
});

describe('invitación y estados (RF-TG5, RF-TG8)', () => {
  it('aceptar fija la fecha de unión; rechazar lo esconde', async () => {
    const api = fresh();
    await api.respondToInvitation(YO, 'reto-pedro', true);
    const r = (await api.listChallenges(YO)).find((x) => x.id === 'reto-pedro');
    expect(r?.participants.find((p) => p.user_id === YO)?.joined_at).not.toBeNull();

    const otro = await api.createChallenge(YO, reto());
    await api.respondToInvitation(ANA, otro.id, false);
    expect((await api.listChallenges(ANA)).some((x) => x.id === otro.id)).toBe(false);
  });

  it('pausar abre un tramo y seguir lo cierra; salir no tiene vuelta', async () => {
    const api = fresh();
    await api.setMyStatus(YO, 'reto-ana', 'paused');
    await api.setMyStatus(YO, 'reto-ana', 'active');
    const r = (await api.listChallenges(YO)).find((x) => x.id === 'reto-ana');
    expect(r?.pauses).toHaveLength(1);
    expect(r?.pauses[0].to_at).not.toBeNull();
    await api.setMyStatus(YO, 'reto-ana', 'left');
    await expect(api.setMyStatus(YO, 'reto-ana', 'active')).rejects.toThrow('Ese cambio ya no se puede hacer');
  });

  it('terminar no borra los check-ins; solo quien lo creó termina', async () => {
    const api = fresh();
    const antes = (await api.listCheckins(YO, ['reto-ana'])).length;
    await expect(api.endChallenge(ANA, 'reto-ana')).rejects.toThrow();
    await api.endChallenge(YO, 'reto-ana');
    const r = (await api.listChallenges(YO)).find((x) => x.id === 'reto-ana');
    expect(r?.status).toBe('ended');
    expect(r?.ended_at).not.toBeNull();
    expect(await api.listCheckins(YO, ['reto-ana'])).toHaveLength(antes);
  });

  it('se cancela una invitación que nadie aceptó, pero no un reto andando', async () => {
    const api = fresh();
    const r = await api.createChallenge(YO, reto());
    await api.cancelChallenge(YO, r.id);
    expect((await api.listChallenges(YO)).some((x) => x.id === r.id)).toBe(false);
    await expect(api.cancelChallenge(YO, 'reto-ana')).rejects.toThrow();
  });
});

describe('check-ins (RF-TG9 – RF-TG13)', () => {
  it('un mismo entreno cuenta una vez por reto: guardarlo otra vez lo corrige', async () => {
    const api = fresh();
    const base = { challenge_id: 'reto-ana', day: hoy(), activity_type: 'gym', source: 'kavi' as const, source_id: 'w-1' };
    await api.saveCheckins(YO, [{ ...base, minutes: 40 }]);
    await api.saveCheckins(YO, [{ ...base, minutes: 55 }]);
    const mios = (await api.listCheckins(YO, ['reto-ana'])).filter((c) => c.source_id === 'w-1');
    expect(mios).toHaveLength(1);
    expect(mios[0].minutes).toBe(55);
  });

  it('no se registra en un día cerrado, en pausa ni como invitada', async () => {
    const api = fresh();
    const viejo = toDayKey(addDays(new Date(), -5));
    await expect(
      api.saveCheckins(YO, [{ challenge_id: 'reto-ana', day: viejo, activity_type: 'walk', source: 'manual', source_id: 'm-1' }]),
    ).rejects.toThrow('Ese día ya cerró');
    await expect(
      api.saveCheckins(YO, [{ challenge_id: 'reto-pedro', day: hoy(), activity_type: 'walk', source: 'manual', source_id: 'm-2' }]),
    ).rejects.toThrow('Ese día ya cerró');
    await api.setMyStatus(YO, 'reto-ana', 'paused');
    await expect(
      api.saveCheckins(YO, [{ challenge_id: 'reto-ana', day: hoy(), activity_type: 'walk', source: 'manual', source_id: 'm-3' }]),
    ).rejects.toThrow('Ese día ya cerró');
  });

  it('quien no está en el reto no ve sus check-ins', async () => {
    const api = fresh();
    expect(await api.listCheckins(PEDRO, ['reto-ana'])).toEqual([]);
  });
});

describe('reacciones (RF-TG23)', () => {
  it('una por persona y check-in, se cambia y se quita; nunca a lo propio', async () => {
    const api = fresh();
    const [mio] = await api.saveCheckins(YO, [
      { challenge_id: 'reto-ana', day: hoy(), activity_type: 'walk', source: 'manual', source_id: 'm-9', minutes: 20 },
    ]);
    await expect(api.setReaction(YO, mio.id, 'bien')).rejects.toThrow();
    await api.setReaction(ANA, mio.id, 'bien');
    await api.setReaction(ANA, mio.id, 'choca');
    expect(await api.listReactions(YO, [mio.id])).toEqual([expect.objectContaining({ user_id: ANA, reaction: 'choca' })]);
    await api.setReaction(ANA, mio.id, null);
    expect(await api.listReactions(YO, [mio.id])).toEqual([]);
  });
});

describe('Misión del día (T418)', () => {
  it('se cambia una vez al día y vale para los dos', async () => {
    const api = fresh();
    const cambio = await api.swapMission(YO, 'reto-ana', hoy());
    expect(cambio).toEqual(expect.objectContaining({ challenge_id: 'reto-ana', day: hoy(), swapped_by: YO }));
    expect(await api.listMissionSwaps(ANA, ['reto-ana'])).toHaveLength(1);
    await expect(api.swapMission(ANA, 'reto-ana', hoy())).rejects.toThrow('ya se cambió');
  });

  it('solo en retos con misión, en días abiertos y entre quienes juegan', async () => {
    const api = fresh();
    const otro = await api.createChallenge(YO, reto());
    await expect(api.swapMission(YO, otro.id, hoy())).rejects.toThrow('cerró');
    await expect(api.swapMission(YO, 'reto-ana', toDayKey(addDays(new Date(), -5)))).rejects.toThrow('cerró');
    await expect(api.swapMission(LUIS, 'reto-ana', hoy())).rejects.toThrow('cerró');
    await api.swapMission(YO, 'reto-ana', hoy());
    expect(await api.listMissionSwaps(LUIS, ['reto-ana'])).toEqual([]);
  });
});

describe('Bingo (T419)', () => {
  const casillas16 = () => Array.from({ length: 16 }, (_, i) => `a${i}`);

  it('armo mi tablero; no el de Ana ni uno compartido en un Bingo de cada quien', async () => {
    const api = fresh();
    await expect(api.createBingoBoard(YO, 'reto-bingo', true, casillas16())).rejects.toThrow();
    await expect(api.createBingoBoard(YO, 'reto-bingo', false, casillas16().slice(1))).rejects.toThrow('casilla');
    const t = await api.createBingoBoard(YO, 'reto-bingo', false, casillas16());
    expect(t.owner_id).toBe(YO);
    await expect(api.createBingoBoard(YO, 'reto-bingo', false, casillas16())).rejects.toThrow();
    await expect(api.markBingoSquare(YO, 'casilla-ana-1', null)).rejects.toThrow();
  });

  it('cambio casillas antes de empezar; marco con mi check-in y ya no se cambian', async () => {
    const api = fresh();
    const t = await api.createBingoBoard(YO, 'reto-bingo', false, casillas16());
    await api.setBingoSquare(YO, t.squares[0].id, 'yoga_15');
    const [mio] = await api.saveCheckins(YO, [{ challenge_id: 'reto-bingo', day: hoy(), activity_type: 'yoga', minutes: 15, source: 'manual', source_id: 'm1' }]);
    const [deAna] = await api.listCheckins(YO, ['reto-bingo']).then((cs) => cs.filter((c) => c.user_id === ANA));
    await expect(api.markBingoSquare(YO, t.squares[1].id, deAna.id)).rejects.toThrow('tus registros');
    await api.markBingoSquare(YO, t.squares[0].id, mio.id);
    await expect(api.markBingoSquare(YO, t.squares[2].id, mio.id)).rejects.toThrow();
    await expect(api.setBingoSquare(YO, t.squares[3].id, 'stairs')).rejects.toThrow('ya empezó');
    await expect(api.deleteBingoBoard(YO, t.id)).rejects.toThrow('ya empezó');
    const [ahora] = (await api.listBingoBoards(YO, ['reto-bingo'])).filter((b) => b.owner_id === YO);
    expect(ahora.started_at).not.toBeNull();
    expect(ahora.squares[0]).toEqual(expect.objectContaining({ activity_id: 'yoga_15', checkin_id: mio.id, marked_by: YO }));
    // Borrar el check-in desmarca la casilla.
    await api.deleteCheckin(YO, mio.id);
    const [despues] = (await api.listBingoBoards(YO, ['reto-bingo'])).filter((b) => b.owner_id === YO);
    expect(despues.squares[0].checkin_id).toBeNull();
  });

  it('antes de empezar se puede tirar para armar otro', async () => {
    const api = fresh();
    const t = await api.createBingoBoard(YO, 'reto-bingo', false, casillas16());
    await api.deleteBingoBoard(YO, t.id);
    expect((await api.listBingoBoards(YO, ['reto-bingo'])).filter((b) => b.owner_id === YO)).toEqual([]);
  });

  it('quien no está en el reto no ve los tableros', async () => {
    const api = fresh();
    expect(await api.listBingoBoards(LUIS, ['reto-bingo'])).toEqual([]);
  });
});

describe('avisos (T420)', () => {
  it('el escenario trae seis avisos, dos sin leer, y marcarlos solo toca los míos', async () => {
    const api = fresh();
    const avisos = await api.listNotifications(YO);
    expect(avisos.map((a) => a.kind).sort()).toEqual(['accepted', 'invited', 'nudge', 'pal_week_goal', 'reaction', 'streak']);
    expect(avisos.filter((a) => !a.read_at)).toHaveLength(2);
    expect(avisos[0].created_at >= avisos[1].created_at).toBe(true);
    await api.markNotificationsRead(ANA, avisos.map((a) => a.id));
    expect((await api.listNotifications(YO)).filter((a) => !a.read_at)).toHaveLength(2);
    await api.markNotificationsRead(YO, avisos.map((a) => a.id));
    expect((await api.listNotifications(YO)).every((a) => a.read_at)).toBe(true);
    expect(await api.listNotifications(LUIS)).toEqual([]);
  });

  it('invitar, aceptar, salir y terminar avisan al pal, nunca a quien lo hizo', async () => {
    const api = fresh();
    const r = await api.createChallenge(YO, reto());
    expect((await api.listNotifications(ANA)).map((a) => a.kind)).toEqual(['invited']);
    await api.respondToInvitation(ANA, r.id, true);
    expect((await api.listNotifications(YO)).filter((a) => a.challenge_id === r.id).map((a) => a.kind)).toEqual(['accepted']);
    await api.setMyStatus(ANA, r.id, 'left');
    await api.endChallenge(YO, r.id);
    const mios = (await api.listNotifications(YO)).filter((a) => a.challenge_id === r.id).map((a) => a.kind);
    expect(mios.sort()).toEqual(['accepted', 'left']);
    // Ana ya salió: el fin del reto no le llega.
    expect((await api.listNotifications(ANA)).map((a) => a.kind)).toEqual(['invited']);
  });

  it('cruzar la meta de la semana avisa una vez', async () => {
    const api = fresh();
    const r = await api.createChallenge(YO, reto({ kind: 'minutes', unit: 'minutes', my_target: 30 }));
    await api.respondToInvitation(ANA, r.id, true);
    const mov = (id: string, minutes: number) => ({ challenge_id: r.id, day: hoy(), activity_type: 'walk', minutes, source: 'manual' as const, source_id: id });
    await api.saveCheckins(YO, [mov('m1', 20)]);
    expect((await api.listNotifications(ANA)).some((a) => a.kind === 'pal_week_goal')).toBe(false);
    await api.saveCheckins(YO, [mov('m2', 15)]);
    await api.saveCheckins(YO, [mov('m3', 15)]);
    expect((await api.listNotifications(ANA)).filter((a) => a.kind === 'pal_week_goal')).toHaveLength(1);
  });

  it('completar el Bingo avisa al pal', async () => {
    const api = fresh();
    const t = await api.createBingoBoard(YO, 'reto-bingo', false, Array.from({ length: 16 }, (_, i) => `a${i}`));
    for (const pos of [0, 1, 2, 3]) {
      const [c] = await api.saveCheckins(YO, [{ challenge_id: 'reto-bingo', day: hoy(), activity_type: 'walk', source: 'manual', source_id: `b${pos}` }]);
      await api.markBingoSquare(YO, t.squares[pos].id, c.id);
    }
    const bingo = (await api.listNotifications(ANA)).filter((a) => a.kind === 'bingo_won');
    expect(bingo).toEqual([expect.objectContaining({ actor_id: YO, payload: { board: t.id, shared: false } })]);
  });

  it('silenciar a un pal o un reto corta sus avisos, pero no las invitaciones', async () => {
    const api = fresh();
    await api.saveTogetherSettings(ANA, { muted_pals: [YO] });
    const r = await api.createChallenge(YO, reto());
    await api.respondToInvitation(ANA, r.id, true);
    await api.saveTogetherSettings(YO, { muted_challenges: [r.id] });
    await api.setMyStatus(ANA, r.id, 'left');
    expect((await api.listNotifications(ANA)).map((a) => a.kind)).toEqual(['invited']);
    expect((await api.listNotifications(YO)).filter((a) => a.challenge_id === r.id).map((a) => a.kind)).toEqual(['accepted']);
  });

  it('ajustes: de omisión sin guardar, se combinan al guardar y rechazan horas inválidas', async () => {
    const api = fresh();
    expect(await api.getTogetherSettings(YO)).toEqual(expect.objectContaining({ nudges: true, quiet_start: '22:00', quiet_end: '08:00', muted_pals: [] }));
    await api.saveTogetherSettings(YO, { nudges: false });
    const a = await api.saveTogetherSettings(YO, { quiet_start: '23:30' });
    expect(a).toEqual(expect.objectContaining({ nudges: false, quiet_start: '23:30', quiet_end: '08:00' }));
    await expect(api.saveTogetherSettings(YO, { quiet_end: '25:00' })).rejects.toThrow();
    expect((await api.getTogetherSettings(ANA)).nudges).toBe(true);
  });
});

describe('reacciones y empujoncitos (T421)', () => {
  /** Un reto nuevo con Ana ya dentro y un registro suyo de hoy. */
  async function conAna(api: TogetherApi) {
    const r = await api.createChallenge(YO, reto());
    await api.respondToInvitation(ANA, r.id, true);
    const [suyo] = await api.saveCheckins(ANA, [{ challenge_id: r.id, day: hoy(), activity_type: 'walk', minutes: 20, source: 'manual', source_id: 'ana-1' }]);
    return { r, suyo };
  }

  it('reaccionar avisa una vez; cambiarla o quitarla y ponerla solo actualiza el aviso', async () => {
    const api = fresh();
    const { r, suyo } = await conAna(api);
    await api.setReaction(YO, suyo.id, 'bien');
    await api.setReaction(YO, suyo.id, 'vamos');
    await api.setReaction(YO, suyo.id, null);
    await api.setReaction(YO, suyo.id, 'choca');
    const avisos = (await api.listNotifications(ANA)).filter((a) => a.kind === 'reaction' && a.challenge_id === r.id);
    expect(avisos).toEqual([expect.objectContaining({ actor_id: YO, checkin_id: suyo.id, payload: { reaction: 'choca' } })]);
  });

  it('ya fuera del reto no se reacciona, pero se puede quitar la que había', async () => {
    const api = fresh();
    const { r, suyo } = await conAna(api);
    await api.setReaction(YO, suyo.id, 'bien');
    await api.endChallenge(YO, r.id);
    await expect(api.setReaction(YO, suyo.id, 'orgullo')).rejects.toThrow();
    await api.setReaction(YO, suyo.id, null);
    expect(await api.listReactions(YO, [suyo.id])).toEqual([]);
  });

  it('máximo 3 empujoncitos al día por reto, cada uno con su aviso y su frase', async () => {
    const api = fresh();
    const { r } = await conAna(api);
    for (const f of ['tu_puedes', 'movimiento', 'racha'] as const) await api.sendNudge(YO, r.id, ANA, f);
    await expect(api.sendNudge(YO, r.id, ANA, 'tu_puedes')).rejects.toThrow(/3/);
    expect(await api.listNudges(YO, [r.id])).toHaveLength(3);
    expect(await api.listNudges(ANA, [r.id])).toEqual([]);
    const avisos = (await api.listNotifications(ANA)).filter((a) => a.kind === 'nudge' && a.challenge_id === r.id);
    expect(avisos.map((a) => a.payload.phrase).sort()).toEqual(['movimiento', 'racha', 'tu_puedes']);
    // El tope es por reto: en otro reto con Ana todavía puedo.
    await api.sendNudge(YO, 'reto-ana', ANA, 'tu_puedes');
  });

  it('a mí misma, a un pal en pausa o en un reto ajeno, no', async () => {
    const api = fresh();
    const { r } = await conAna(api);
    await expect(api.sendNudge(YO, r.id, YO, 'tu_puedes')).rejects.toThrow();
    await expect(api.sendNudge(LUIS, r.id, ANA, 'tu_puedes')).rejects.toThrow();
    await api.setMyStatus(ANA, r.id, 'paused');
    await expect(api.sendNudge(YO, r.id, ANA, 'tu_puedes')).rejects.toThrow();
    expect(await api.listNudges(YO, [r.id])).toEqual([]);
  });

  it('con los empujoncitos apagados, cuenta pero no le llega', async () => {
    const api = fresh();
    const { r } = await conAna(api);
    await api.saveTogetherSettings(ANA, { nudges: false });
    await api.sendNudge(YO, r.id, ANA, 'racha');
    expect(await api.listNudges(YO, [r.id])).toHaveLength(1);
    expect((await api.listNotifications(ANA)).some((a) => a.kind === 'nudge')).toBe(false);
  });
});

