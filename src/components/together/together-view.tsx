import { addDays } from 'date-fns';
import { useRouter } from 'expo-router';
import { Footprints, Plus, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChallengeCard } from '@/components/together/challenge-card';
import { MoveSheet } from '@/components/together/move-sheet';
import { NoticesEntry } from '@/components/together/notice-list';
import { AppText, Button, EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { usePeopleColors } from '@/hooks/use-connections';
import { useTheme } from '@/hooks/use-theme';
import { useBingoBoards, useChallengeCheckins, useChallenges, useMissionSwaps, usePeopleInChallenges, useSyncWorkoutCheckins } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { toDayKey } from '@/lib/dates';
import { retosDondeCuenta } from '@/lib/together/checkins';
import { useAuth } from '@/providers';
import type { ChallengeWithPeople } from '@/types/domain';

/**
 * Together dentro de Fitness (spec 14, RF-TG1): invitaciones arriba, luego los retos activos y al final los
 * terminados. "Nuevo reto" abre el catálogo; nada de esto aparece todo junto en otra pantalla.
 */
export function TogetherView() {
  const theme = useTheme();
  const tx = useT();
  const router = useRouter();
  const { userId } = useAuth();
  const retos = useChallenges();
  const ids = useMemo(() => (retos.data ?? []).map((r) => r.id), [retos.data]);
  const checkins = useChallengeCheckins(ids);
  const idsConMision = useMemo(() => (retos.data ?? []).filter((r) => r.game === 'mission' && r.status === 'active').map((r) => r.id), [retos.data]);
  const swaps = useMissionSwaps(idsConMision);
  const idsConBingo = useMemo(() => (retos.data ?? []).filter((r) => r.game === 'bingo' && r.status === 'active').map((r) => r.id), [retos.data]);
  const tableros = useBingoBoards(idsConBingo);
  const persona = usePeopleInChallenges();
  const colores = usePeopleColors();
  const hoy = toDayKey(new Date());
  const yo = userId ?? '';
  const [moviendo, setMoviendo] = useState(false);
  const sincronizar = useSyncWorkoutCheckins();

  // Al abrir Together se ponen al día los entrenos de hoy y ayer (RF-TG9). Si falla, la próxima vez lo arregla.
  useEffect(() => {
    sincronizar().catch(() => undefined);
  }, [sincronizar]);

  const { invitaciones, activos, terminados } = useMemo(() => {
    const todos = retos.data ?? [];
    const miEstado = (r: ChallengeWithPeople) => r.participants.find((p) => p.user_id === yo)?.status;
    return {
      invitaciones: todos.filter((r) => r.status === 'active' && miEstado(r) === 'invited'),
      activos: todos.filter((r) => r.status === 'active' && miEstado(r) !== 'invited' && miEstado(r) !== 'left'),
      terminados: todos.filter((r) => r.status === 'ended' || miEstado(r) === 'left'),
    };
  }, [retos.data, yo]);

  const abrir = (id: string) => router.push({ pathname: '/(app)/challenge/[id]', params: { id } });
  const colorDe = (id: string) => colores.get(id) ?? theme.neutralActivity;

  const seccion = (titulo: string, lista: ChallengeWithPeople[]) =>
    lista.length === 0 ? null : (
      <View style={styles.seccion}>
        <AppText variant="label" color="textSecondary" accessibilityRole="header">
          {titulo}
        </AppText>
        {lista.map((r) => (
          <ChallengeCard
            key={r.id}
            reto={r}
            checkins={checkins.data ?? []}
            yo={yo}
            persona={persona}
            colorDe={colorDe}
            hoy={hoy}
            swaps={swaps.data ?? []}
            tableros={tableros.data ?? []}
            onPress={() => abrir(r.id)}
          />
        ))}
      </View>
    );

  if (retos.isError) return <ErrorState message={retos.error.message} onRetry={() => retos.refetch()} />;
  if (retos.isPending) return <LoadingState />;

  const vacio = invitaciones.length + activos.length + terminados.length === 0;
  const ayer = toDayKey(addDays(new Date(), -1));
  const puedoMoverme = retosDondeCuenta(activos, yo, hoy).length + retosDondeCuenta(activos, yo, ayer).length > 0;
  return (
    <View style={styles.contenedor}>
      <AppText color="textSecondary">{tx.together.intro}</AppText>
      <NoticesEntry />
      <Button
        title={tx.together.newChallenge}
        icon={<Plus size={IconSize.inline} strokeWidth={IconStroke} color={theme.onInk} />}
        onPress={() => router.push('/(app)/challenge/new')}
      />
      {puedoMoverme ? (
        <Button
          title={tx.together.move.button}
          variant="secondary"
          icon={<Footprints size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
          onPress={() => setMoviendo(true)}
        />
      ) : null}
      {vacio ? (
        <EmptyState
          icon={<Users size={32} strokeWidth={IconStroke} color={theme.textTertiary} />}
          title={tx.together.emptyTitle}
          description={tx.together.emptyDescription}
        />
      ) : null}
      {seccion(tx.together.invitations, invitaciones)}
      {seccion(tx.together.active, activos)}
      {seccion(tx.together.ended, terminados)}
      <MoveSheet visible={moviendo} onClose={() => setMoviendo(false)} retos={retos.data ?? []} />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: Spacing.lg },
  seccion: { gap: Spacing.sm },
});
