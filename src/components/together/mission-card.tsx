import { Check, Shuffle } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { ICONO_DE_MOVIMIENTO } from '@/constants/together-moves';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMoveMutations, useTogetherMutations } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { cambioDelDia, idDeMision, misionDelDia, misionHecha } from '@/lib/together/mission';
import { useSnackbar } from '@/providers';
import type { ChallengeCheckin, ChallengeWithPeople, MissionSwap } from '@/types/domain';

/**
 * Misión del día de un reto (spec 14, RF-TG21): la misma para los dos, se cumple con un toque ("La hice", que es un
 * check-in de hoy en los retos donde cuenta) y se puede cambiar una vez al día para los dos. Sin castigo: si no se
 * hace, no pasa nada.
 */
export function MissionCard({
  reto,
  retos,
  checkins,
  swaps,
  yo,
  palId,
  nombre,
  hoy,
}: {
  reto: ChallengeWithPeople;
  /** Todos mis retos: "La hice" cuenta en cada uno donde aplique ese día (RF-TG12). */
  retos: readonly ChallengeWithPeople[];
  checkins: readonly ChallengeCheckin[];
  swaps: readonly MissionSwap[];
  yo: string;
  /** El pal, si ya entró al reto. */
  palId: string | null;
  nombre: (id: string) => string;
  hoy: string;
}) {
  const theme = useTheme();
  const tx = useT();
  const ms = tx.together.mission;
  const showSnackbar = useSnackbar();
  const { register } = useMoveMutations();
  const { swapMission } = useTogetherMutations();

  const cambio = cambioDelDia(swaps, reto.id, hoy);
  const mision = misionDelDia(reto.id, hoy, !!cambio);
  const Icono = ICONO_DE_MOVIMIENTO[mision.tipo];
  const hecha = misionHecha(checkins, reto.id, hoy, yo);
  const palHecha = palId ? misionHecha(checkins, reto.id, hoy, palId) : false;
  const que = tx.together.activities[mision.id];

  const hacerla = () =>
    register.mutate(
      {
        retos,
        movimiento: { tipo: mision.tipo, minutos: mision.minutos, day: hoy },
        sourceId: idDeMision(reto.id, hoy, yo),
      },
      { onSuccess: () => showSnackbar({ message: ms.saved }), onError: (e) => showSnackbar({ message: e.message }) },
    );
  const cambiar = () =>
    swapMission.mutate(
      { id: reto.id, day: hoy },
      { onSuccess: () => showSnackbar({ message: ms.swapped }), onError: (e) => showSnackbar({ message: e.message }) },
    );

  return (
    <View style={styles.seccion}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {ms.title}
      </AppText>
      <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        <View style={styles.renglon}>
          <View style={[styles.icono, { backgroundColor: theme.surfaceAlt }]}>
            <Icono size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityLiveRegion="polite">
              {que}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {ms.about(mision.minutos)}
            </AppText>
          </View>
        </View>

        {hecha ? (
          <View style={styles.renglon} accessible accessibilityLabel={`${ms.title}: ${ms.isDone}`}>
            <Check size={IconSize.inline} strokeWidth={IconStroke} color={theme.success} />
            <AppText variant="bodyStrong">{ms.isDone}</AppText>
          </View>
        ) : (
          <Button title={ms.done} onPress={hacerla} loading={register.isPending} />
        )}
        {palId ? (
          <AppText variant="caption" color="textSecondary">
            {palHecha ? ms.palDone(nombre(palId)) : ms.palPending(nombre(palId))}
          </AppText>
        ) : null}

        {/* Ya hecha no se cambia: la de hoy quedó cumplida y cambiarla solo confundiría. */}
        {cambio ? (
          <AppText variant="caption" color="textTertiary">
            {cambio.swapped_by === yo ? ms.youSwapped : ms.swappedBy(nombre(cambio.swapped_by))}
          </AppText>
        ) : hecha ? null : (
          <>
            <Button
              title={ms.swap}
              variant="secondary"
              icon={<Shuffle size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
              onPress={cambiar}
              loading={swapMission.isPending}
            />
            <AppText variant="caption" color="textTertiary">
              {ms.swapHint}
            </AppText>
          </>
        )}
        {hecha ? null : (
          <AppText variant="caption" color="textTertiary">
            {ms.noPressure}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  caja: { gap: Spacing.md, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  icono: { width: 44, height: 44, borderRadius: Radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
