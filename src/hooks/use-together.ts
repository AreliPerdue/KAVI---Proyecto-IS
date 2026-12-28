import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useContacts } from '@/hooks/use-connections';
import { useMyProfile } from '@/hooks/use-profile';
import { useAuth } from '@/providers';
import {
  cancelChallenge,
  createChallenge,
  endChallenge,
  listChallenges,
  listCheckins,
  respondToInvitation,
  setMyChallengeStatus,
  setMyChallengeTarget,
} from '@/services/together';
import type { ChallengeCheckin, ChallengeWithPeople, NewChallengeInput } from '@/types/domain';

export const togetherKeys = {
  all: ['together'] as const,
  challenges: (userId: string | null) => ['together', 'challenges', userId] as const,
  checkins: (userId: string | null, ids: readonly string[]) => ['together', 'checkins', userId, [...ids].sort().join(',')] as const,
};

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
  };
}
