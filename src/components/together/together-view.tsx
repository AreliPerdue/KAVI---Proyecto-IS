import { useRouter } from 'expo-router';
import { Plus, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChallengeCard } from '@/components/together/challenge-card';
import { AppText, Button, EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { usePeopleColors } from '@/hooks/use-connections';
import { useTheme } from '@/hooks/use-theme';
import { useChallengeCheckins, useChallenges, usePeopleInChallenges } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { toDayKey } from '@/lib/dates';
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
  const persona = usePeopleInChallenges();
  const colores = usePeopleColors();
  const hoy = toDayKey(new Date());
  const yo = userId ?? '';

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
            onPress={() => abrir(r.id)}
          />
        ))}
      </View>
    );

  if (retos.isError) return <ErrorState message={retos.error.message} onRetry={() => retos.refetch()} />;
  if (retos.isPending) return <LoadingState />;

  const vacio = invitaciones.length + activos.length + terminados.length === 0;
  return (
    <View style={styles.contenedor}>
      <AppText color="textSecondary">{tx.together.intro}</AppText>
      <Button
        title={tx.together.newChallenge}
        icon={<Plus size={IconSize.inline} strokeWidth={IconStroke} color={theme.onInk} />}
        onPress={() => router.push('/(app)/challenge/new')}
      />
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
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: Spacing.lg },
  seccion: { gap: Spacing.sm },
});
