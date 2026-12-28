import { Check, HandHeart, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Sheet } from '@/components/ui';
import { ICONO_DE_REACCION } from '@/constants/together-cheers';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useNudges, useSendNudge, useSetReaction } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { toDayKey } from '@/lib/dates';
import { FRASES, REACCIONES, quedanHoy } from '@/lib/together/cheers';
import { useAuth, useSnackbar } from '@/providers';
import type { CheckinReactionKind, NudgePhrase } from '@/types/domain';

/** Una opción grande de la hoja (≥ 52 px), con la palomita en la que está elegida. */
function Opcion({
  icono,
  texto,
  elegida,
  disabled,
  onPress,
}: {
  icono: ReactNode;
  texto: string;
  elegida: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ selected: elegida, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.opcion,
        { borderColor: elegida ? theme.ink : theme.border, backgroundColor: pressed ? theme.surfaceAlt : theme.surface },
        disabled ? styles.apagada : null,
      ]}
    >
      {icono}
      <AppText variant="bodyStrong" style={styles.flex}>
        {texto}
      </AppText>
      {elegida ? <Check size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} /> : null}
    </Pressable>
  );
}

/**
 * Reaccionar a un check-in del pal (spec 14, RF-TG23): una de cuatro, se puede cambiar o quitar. Se cierra en cuanto
 * se elige; la reacción se ve al instante y, si el servidor la rechaza, se avisa y vuelve a como estaba.
 */
export function ReactionSheet({
  checkinId,
  actual,
  onClose,
}: {
  /** `null` = cerrada. */
  checkinId: string | null;
  actual: CheckinReactionKind | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const ch = tx.together.cheer;
  const showSnackbar = useSnackbar();
  const poner = useSetReaction();

  const elegir = (reaction: CheckinReactionKind | null) => {
    if (!checkinId) return;
    onClose();
    if (reaction === actual) return;
    poner.mutate({ checkinId, reaction }, { onError: (e) => showSnackbar({ message: e.message }) });
  };

  return (
    <Sheet visible={checkinId !== null} onClose={onClose} title={ch.reactTitle}>
      <View style={styles.contenido}>
        <AppText color="textSecondary">{ch.reactHint}</AppText>
        <View style={styles.lista}>
          {REACCIONES.map((r) => {
            const Icono = ICONO_DE_REACCION[r];
            return (
              <Opcion
                key={r}
                icono={<Icono size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
                texto={ch.reactions[r]}
                elegida={actual === r}
                onPress={() => elegir(r)}
              />
            );
          })}
        </View>
        {actual ? (
          <Button
            title={ch.remove}
            variant="secondary"
            icon={<X size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
            onPress={() => elegir(null)}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

/**
 * "Mandar ánimo" (RF-TG24): tres frases cortas, hasta 3 al día por reto. Cuando ya no quedan, la hoja lo explica en
 * vez de dejar intentar; el servidor lo vuelve a revisar.
 */
export function NudgeSheet({
  visible,
  onClose,
  challengeId,
  palId,
  palNombre,
}: {
  visible: boolean;
  onClose: () => void;
  challengeId: string;
  palId: string;
  palNombre: string;
}) {
  const theme = useTheme();
  const tx = useT();
  const ch = tx.together.cheer;
  const { userId } = useAuth();
  const showSnackbar = useSnackbar();
  const enviados = useNudges([challengeId]);
  const mandar = useSendNudge();
  const quedan = quedanHoy(enviados.data ?? [], challengeId, userId ?? '', toDayKey(new Date()));

  const enviar = (phrase: NudgePhrase) =>
    mandar.mutate(
      { challengeId, recipientId: palId, phrase },
      {
        onSuccess: () => {
          onClose();
          showSnackbar({ message: ch.sent(palNombre) });
        },
        onError: (e) => showSnackbar({ message: e.message }),
      },
    );

  return (
    <Sheet visible={visible} onClose={onClose} title={ch.sendTitle(palNombre)}>
      <View style={styles.contenido}>
        <AppText color="textSecondary">{ch.sendHint}</AppText>
        <View style={styles.lista}>
          {FRASES.map((f) => (
            <Opcion
              key={f}
              icono={<HandHeart size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
              texto={ch.phrases[f]}
              elegida={false}
              disabled={quedan === 0 || mandar.isPending || enviados.isPending}
              onPress={() => enviar(f)}
            />
          ))}
        </View>
        <AppText variant="caption" color={quedan === 0 ? 'today' : 'textSecondary'} accessibilityLiveRegion="polite">
          {quedan === 0 ? ch.limit : ch.left(quedan)}
        </AppText>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: Spacing.lg },
  lista: { gap: Spacing.sm },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  apagada: { opacity: 0.4 },
  flex: { flex: 1 },
});
