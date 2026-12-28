import { addDays, startOfDay } from 'date-fns';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { useContacts } from '@/hooks/use-connections';
import { healthKeys, useHealthAvailability, useHealthPermissions } from '@/hooks/use-health';
import { useMyProfile } from '@/hooks/use-profile';
import { toDayKey } from '@/lib/dates';
import { uuidv4 } from '@/lib/gym/ids';
import { checkinsDeMovimiento, diaAbierto, planDeEntrenos, planDeSesiones, retosDondeCuenta, type Movimiento } from '@/lib/together/checkins';
import { useAuth } from '@/providers';
import {
  cancelChallenge,
  createBingoBoard,
  createChallenge,
  deleteBingoBoard,
  deleteCheckin,
  endChallenge,
  getTogetherSettings,
  listBingoBoards,
  listChallenges,
  listCheckinReactions,
  listCheckins,
  listMissionSwaps,
  listNotifications,
  listNudges,
  markBingoSquare,
  markNotificationsRead,
  respondToInvitation,
  saveCheckins,
  sendNudge,
  saveTogetherSettings,
  setBingoSquare,
  setCheckinReaction,
  setMyChallengeStatus,
  setMyChallengeTarget,
  swapMission,
} from '@/services/together';
import { healthApi, type ExternalSession } from '@/services/health';
import { getWorkout, listWorkouts } from '@/services/workouts';
import { noLeidos } from '@/lib/together/notifications';
import type {
  BingoBoard,
  ChallengeCheckin,
  ChallengeNudge,
  ChallengeWithPeople,
  CheckinReaction,
  CheckinReactionKind,
  MissionSwap,
  NewChallengeInput,
  NudgePhrase,
  TogetherNotification,
  TogetherSettings,
} from '@/types/domain';

export const togetherKeys = {
  all: ['together'] as const,
  challenges: (userId: string | null) => ['together', 'challenges', userId] as const,
  checkins: (userId: string | null, ids: readonly string[]) => ['together', 'checkins', userId, [...ids].sort().join(',')] as const,
  swaps: (userId: string | null, ids: readonly string[]) => ['together', 'swaps', userId, [...ids].sort().join(',')] as const,
  bingo: (userId: string | null, ids: readonly string[]) => ['together', 'bingo', userId, [...ids].sort().join(',')] as const,
  reactions: (userId: string | null, ids: readonly string[]) => ['together', 'reactions', userId, [...ids].sort().join(',')] as const,
  nudges: (userId: string | null, ids: readonly string[]) => ['together', 'nudges', userId, [...ids].sort().join(',')] as const,
  notifications: (userId: string | null) => ['together', 'notifications', userId] as const,
  settings: (userId: string | null) => ['together', 'settings', userId] as const,
};

/** Mis avisos de Together, los más nuevos primero (RF-TG25). Realtime los recarga cuando llega uno. */
export function useNotifications() {
  const { userId } = useAuth();
  return useQuery<TogetherNotification[]>({
    queryKey: togetherKeys.notifications(userId),
    queryFn: () => listNotifications(userId as string),
    enabled: !!userId,
  });
}

/** El número de la pestaña de Fitness: avisos sin leer. */
export function useUnreadNotificationCount(): number {
  const avisos = useNotifications();
  return noLeidos(avisos.data ?? []);
}

/** Marca como leídos; el número baja en cuanto se llama, sin esperar a la red. */
export function useMarkNotificationsRead() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: readonly string[]) => markNotificationsRead(userId as string, ids),
    onMutate: (ids) => {
      const cuando = new Date().toISOString();
      queryClient.setQueryData<TogetherNotification[]>(togetherKeys.notifications(userId), (lista) =>
        lista?.map((a) => (ids.includes(a.id) && !a.read_at ? { ...a, read_at: cuando } : a)),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: togetherKeys.notifications(userId) }),
  });
}

/** Mis ajustes de Together (RF-TG28). */
export function useTogetherSettings() {
  const { userId } = useAuth();
  return useQuery<TogetherSettings>({
    queryKey: togetherKeys.settings(userId),
    queryFn: () => getTogetherSettings(userId as string),
    enabled: !!userId,
  });
}

export function useSaveTogetherSettings() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cambios: Partial<TogetherSettings>) => saveTogetherSettings(userId as string, cambios),
    // Se ve al instante; dos toques seguidos parten de lo ya cambiado y no se pisan.
    onMutate: (cambios) => {
      queryClient.setQueryData<TogetherSettings>(togetherKeys.settings(userId), (antes) => (antes ? { ...antes, ...cambios } : antes));
    },
    onSuccess: (ajustes) => queryClient.setQueryData(togetherKeys.settings(userId), ajustes),
    onError: () => queryClient.invalidateQueries({ queryKey: togetherKeys.settings(userId) }),
  });
}

/** Reacciones a esos check-ins, de las dos personas (RF-TG23). */
export function useCheckinReactions(checkinIds: readonly string[]) {
  const { userId } = useAuth();
  return useQuery<CheckinReaction[]>({
    queryKey: togetherKeys.reactions(userId, checkinIds),
    queryFn: () => listCheckinReactions(userId as string, checkinIds),
    enabled: !!userId && checkinIds.length > 0,
  });
}

/** Poner, cambiar o quitar (`null`) mi reacción. Se ve al instante; si falla, vuelve a lo que diga el servidor. */
export function useSetReaction() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ checkinId, reaction }: { checkinId: string; reaction: CheckinReactionKind | null }) =>
      setCheckinReaction(userId as string, checkinId, reaction),
    onMutate: ({ checkinId, reaction }) => {
      const cuando = new Date().toISOString();
      queryClient.setQueriesData<CheckinReaction[]>({ queryKey: ['together', 'reactions', userId] }, (lista) => {
        if (!lista) return lista;
        const otras = lista.filter((r) => !(r.checkin_id === checkinId && r.user_id === userId));
        return reaction === null ? otras : [...otras, { checkin_id: checkinId, user_id: userId as string, reaction, created_at: cuando }];
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['together', 'reactions', userId] }),
  });
}

/** Los empujoncitos que mandé en esos retos (para saber cuántos me quedan hoy, RF-TG24). */
export function useNudges(challengeIds: readonly string[]) {
  const { userId } = useAuth();
  return useQuery<ChallengeNudge[]>({
    queryKey: togetherKeys.nudges(userId, challengeIds),
    queryFn: () => listNudges(userId as string, challengeIds),
    enabled: !!userId && challengeIds.length > 0,
  });
}

export function useSendNudge() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ challengeId, recipientId, phrase }: { challengeId: string; recipientId: string; phrase: NudgePhrase }) =>
      sendNudge(userId as string, challengeId, recipientId, phrase),
    // Si el servidor dice que ya no quedan, la cuenta se pone al día con lo que de verdad se mandó.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['together', 'nudges', userId] }),
  });
}

/** Tableros de Bingo de esos retos (RF-TG17 – RF-TG19). */
export function useBingoBoards(challengeIds: readonly string[]) {
  const { userId } = useAuth();
  return useQuery<BingoBoard[]>({
    queryKey: togetherKeys.bingo(userId, challengeIds),
    queryFn: () => listBingoBoards(userId as string, challengeIds),
    enabled: !!userId && challengeIds.length > 0,
  });
}

/** Armar, barajar, cambiar y marcar casillas del Bingo. */
export function useBingoMutations() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const recargar = () => queryClient.invalidateQueries({ queryKey: togetherKeys.all });
  const yo = userId as string;
  return {
    create: useMutation({
      mutationFn: ({ challengeId, shared, activities }: { challengeId: string; shared: boolean; activities: readonly (string | null)[] }) =>
        createBingoBoard(yo, challengeId, shared, activities),
      onSuccess: recargar,
    }),
    /** Tira el tablero que no ha empezado y arma otro. */
    reshuffle: useMutation({
      mutationFn: async ({ board, shared, activities }: { board: BingoBoard; shared: boolean; activities: readonly (string | null)[] }) => {
        await deleteBingoBoard(yo, board.id);
        return createBingoBoard(yo, board.challenge_id, shared, activities);
      },
      onSettled: recargar,
    }),
    setSquare: useMutation({
      mutationFn: ({ squareId, activityId }: { squareId: string; activityId: string }) => setBingoSquare(yo, squareId, activityId),
      onSuccess: recargar,
    }),
    mark: useMutation({
      mutationFn: ({ squareId, checkinId }: { squareId: string; checkinId: string | null }) => markBingoSquare(yo, squareId, checkinId),
      onSuccess: recargar,
    }),
  };
}

/** Cambios de la Misión del día en esos retos (RF-TG21). */
export function useMissionSwaps(challengeIds: readonly string[]) {
  const { userId } = useAuth();
  return useQuery<MissionSwap[]>({
    queryKey: togetherKeys.swaps(userId, challengeIds),
    queryFn: () => listMissionSwaps(userId as string, challengeIds),
    enabled: !!userId && challengeIds.length > 0,
  });
}

/** Mis retos (spec 14, RF-TG1). Realtime los recarga cuando el pal acepta, registra o reacciona. */
export function useChallenges() {
  const { userId } = useAuth();
  return useQuery<ChallengeWithPeople[]>({
    queryKey: togetherKeys.challenges(userId),
    queryFn: () => listChallenges(userId as string),
    enabled: !!userId,
  });
}

/** Los check-ins de esos retos, de las dos personas. */
export function useChallengeCheckins(challengeIds: readonly string[]) {
  const { userId } = useAuth();
  return useQuery<ChallengeCheckin[]>({
    queryKey: togetherKeys.checkins(userId, challengeIds),
    queryFn: () => listCheckins(userId as string, challengeIds),
    enabled: !!userId && challengeIds.length > 0,
  });
}

export type Persona = { id: string; nombre: string; avatar_url: string | null; username: string | null };

/**
 * Nombre y avatar de cada participante: yo desde mi perfil, el pal desde mis contactos. Si dejó de ser contacto
 * se queda sin nombre ("Tu pal"): el reto no da acceso a su perfil.
 */
export function usePeopleInChallenges(): (id: string) => Persona {
  const { userId } = useAuth();
  const perfil = useMyProfile();
  const contactos = useContacts();
  const yo = perfil.data;
  const lista = contactos.data;
  return useMemo(() => {
    const mapa = new Map<string, Persona>();
    for (const c of lista ?? []) {
      mapa.set(c.profile.id, { id: c.profile.id, nombre: c.profile.display_name || c.profile.username, avatar_url: c.profile.avatar_url, username: c.profile.username });
    }
    if (userId && yo) mapa.set(userId, { id: userId, nombre: yo.display_name || yo.username, avatar_url: yo.avatar_url, username: yo.username });
    return (id: string) => mapa.get(id) ?? { id, nombre: '', avatar_url: null, username: null };
  }, [lista, yo, userId]);
}

export function useTogetherMutations() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const recargar = () => queryClient.invalidateQueries({ queryKey: togetherKeys.all });
  const yo = userId as string;
  return {
    create: useMutation({ mutationFn: (input: NewChallengeInput) => createChallenge(yo, input), onSuccess: recargar }),
    respond: useMutation({
      mutationFn: ({ id, accept }: { id: string; accept: boolean }) => respondToInvitation(yo, id, accept),
      onSuccess: recargar,
    }),
    setStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: 'active' | 'paused' | 'left' }) => setMyChallengeStatus(yo, id, status),
      onSuccess: recargar,
    }),
    setTarget: useMutation({
      mutationFn: ({ id, target }: { id: string; target: number }) => setMyChallengeTarget(yo, id, target),
      onSuccess: recargar,
    }),
    end: useMutation({ mutationFn: (id: string) => endChallenge(yo, id), onSuccess: recargar }),
    cancel: useMutation({ mutationFn: (id: string) => cancelChallenge(yo, id), onSuccess: recargar }),
    swapMission: useMutation({
      mutationFn: ({ id, day }: { id: string; day: string }) => swapMission(yo, id, day),
      onSuccess: recargar,
    }),
  };
}

/** Retos donde puedo registrar algo hoy o ayer: los únicos cuyos check-ins se tocan. */
function retosAbiertos(retos: readonly ChallengeWithPeople[], userId: string, hoy: string, ayer: string) {
  const ids = new Set([...retosDondeCuenta(retos, userId, hoy), ...retosDondeCuenta(retos, userId, ayer)].map((r) => r.id));
  return retos.filter((r) => ids.has(r.id));
}

/**
 * Sesiones de otras apps de ayer y hoy (RF-TG9a), o `null` si no hay Health Connect, falta el permiso de
 * entrenamientos o no se pudieron leer: con `null` no se toca ningún check-in de Health Connect.
 */
async function sesionesDeOtrasApps(qc: QueryClient, ayer: Date): Promise<ExternalSession[] | null> {
  try {
    const disponible = await qc.fetchQuery({ queryKey: healthKeys.availability, queryFn: () => healthApi.availability(), staleTime: Infinity });
    if (disponible.status !== 'available') return null;
    const permisos = await qc.fetchQuery({ queryKey: healthKeys.permissions, queryFn: () => healthApi.permissions() });
    if (!permisos.exercise_sessions) return null;
    return await healthApi.exerciseSessions(startOfDay(ayer).toISOString(), startOfDay(addDays(ayer, 2)).toISOString());
  } catch {
    return null;
  }
}

/**
 * Lo automático cuenta solo: los entrenos de KAVI (RF-TG9) y, con Health Connect conectado, los de otras apps
 * (RF-TG9a, P-3). Pone al día los check-ins de hoy y ayer. Se llama al terminar una sesión, al abrir Together y al
 * abrir o volver a KAVI; como compara antes de escribir, llamarla de más no cuesta nada, y si falla (sin conexión)
 * la siguiente vez lo arregla.
 */
export function useSyncWorkoutCheckins() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    if (!userId) return;
    const ahora = new Date();
    const hoy = toDayKey(ahora);
    const ayer = toDayKey(addDays(ahora, -1));
    const retos = await queryClient.fetchQuery({ queryKey: togetherKeys.challenges(userId), queryFn: () => listChallenges(userId) });
    const abiertos = retosAbiertos(retos, userId, hoy, ayer);
    if (abiertos.length === 0) return;
    const [existentes, sesiones, deOtrasApps] = await Promise.all([
      listCheckins(userId, abiertos.map((r) => r.id)),
      listWorkouts(userId),
      sesionesDeOtrasApps(queryClient, addDays(ahora, -1)),
    ]);
    const cerca = sesiones.filter((w) => w.status === 'completed' && diaAbierto(toDayKey(new Date(w.performed_at)), hoy));
    // Las series solo hacen falta si algún reto suma repeticiones; si no, basta la lista.
    const conReps = abiertos.some((r) => r.unit === 'reps');
    const entrenos = conReps ? await Promise.all(cerca.map((w) => getWorkout(w.id))) : cerca.map((w) => ({ ...w, exercises: [], groups: [] }));
    const deKavi = planDeEntrenos(entrenos, abiertos, existentes, userId, hoy);
    const deSalud = deOtrasApps ? planDeSesiones(deOtrasApps, cerca, abiertos, existentes, userId, hoy) : { guardar: [], borrar: [] };
    const guardar = [...deKavi.guardar, ...deSalud.guardar];
    const borrar = [...deKavi.borrar, ...deSalud.borrar];
    if (guardar.length === 0 && borrar.length === 0) return;
    if (guardar.length > 0) await saveCheckins(userId, guardar);
    await Promise.all(borrar.map((id) => deleteCheckin(userId, id)));
    await queryClient.invalidateQueries({ queryKey: togetherKeys.all });
  }, [userId, queryClient]);
}

/**
 * Con Health Connect conectado, los entrenos de otras apps cuentan sin abrir Together (RF-TG9a): pone al día los
 * retos al abrir KAVI y al volver a la app. Se monta una vez en el layout; sin Health Connect no hace nada.
 */
export function useHealthCheckinSync() {
  const sincronizar = useSyncWorkoutCheckins();
  const disponible = useHealthAvailability();
  const conectado = disponible.data?.status === 'available';
  const permisos = useHealthPermissions(conectado);
  const leerEntrenos = conectado && !!permisos.data?.exercise_sessions;
  useEffect(() => {
    if (!leerEntrenos) return;
    sincronizar().catch(() => undefined);
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') sincronizar().catch(() => undefined);
    });
    return () => sub.remove();
  }, [leerEntrenos, sincronizar]);
}

export type CambiosDeMovimiento = { tipo: string; minutos: number; reps?: number | null; nota?: string | null };

/**
 * "Me moví" (RF-TG10) y sus correcciones hasta el día siguiente (RF-TG13). Un movimiento vive en todos los retos
 * donde contó con el mismo `source_id`, así que corregirlo o borrarlo lo cambia en todos a la vez.
 */
export function useMoveMutations() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const recargar = () => queryClient.invalidateQueries({ queryKey: togetherKeys.all });
  const yo = userId as string;

  /** Mis check-ins con ese `source_id` en los retos donde todavía se puede corregir, con la unidad de su reto. */
  const delMovimiento = async (sourceId: string) => {
    const retos = await queryClient.fetchQuery({ queryKey: togetherKeys.challenges(yo), queryFn: () => listChallenges(yo) });
    if (retos.length === 0) return [];
    const unidad = new Map(retos.map((r) => [r.id, r.unit]));
    const hoy = toDayKey(new Date());
    return (await listCheckins(yo, retos.map((r) => r.id)))
      .filter((c) => c.user_id === yo && c.source_id === sourceId && diaAbierto(c.day, hoy))
      .map((c) => ({ ...c, sumaReps: unidad.get(c.challenge_id) === 'reps' }));
  };

  return {
    /** `sourceId` fijo para lo que no debe contar dos veces aunque se marque dos (la Misión del día). */
    register: useMutation({
      mutationFn: ({ retos, movimiento, sourceId }: { retos: readonly ChallengeWithPeople[]; movimiento: Movimiento; sourceId?: string }) =>
        saveCheckins(yo, checkinsDeMovimiento(movimiento, retos, yo, sourceId ?? uuidv4())),
      onSuccess: recargar,
    }),
    update: useMutation({
      mutationFn: async ({ sourceId, cambios }: { sourceId: string; cambios: CambiosDeMovimiento }) => {
        const actuales = await delMovimiento(sourceId);
        return saveCheckins(
          yo,
          actuales.map((c) => ({
            challenge_id: c.challenge_id,
            day: c.day,
            source: c.source,
            source_id: c.source_id,
            // Lo que viene de un entreno solo admite nota: los minutos y las reps salen de la sesión.
            activity_type: c.source === 'manual' ? cambios.tipo : c.activity_type,
            minutes: c.source === 'manual' ? cambios.minutos : c.minutes,
            reps: c.source === 'manual' && c.sumaReps ? (cambios.reps ?? null) : c.reps,
            note: cambios.nota?.trim() || null,
          })),
        );
      },
      onSuccess: recargar,
    }),
    remove: useMutation({
      mutationFn: async (sourceId: string) => {
        const actuales = await delMovimiento(sourceId);
        await Promise.all(actuales.filter((c) => c.source === 'manual').map((c) => deleteCheckin(yo, c.id)));
      },
      onSuccess: recargar,
    }),
  };
}
