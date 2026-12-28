import { useRouter } from 'expo-router';
import { Bell, DoorOpen, Flag, Flame, Grid3x3, HandHeart, Heart, Hourglass, Mail, Trophy, UserCheck } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, SettingsGroup, SettingsRow } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import type { Persona } from '@/hooks/use-together';
import { useUnreadNotificationCount } from '@/hooks/use-together';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';
import { formatShortDate } from '@/lib/dates';
import { esFrase, esReaccion } from '@/lib/together/cheers';
import { esConteo, haceCuanto } from '@/lib/together/notifications';
import type { TogetherNotification, TogetherNotificationKind } from '@/types/domain';

const ICONO: Record<TogetherNotificationKind, typeof Bell> = {
  invited: Mail,
  accepted: UserCheck,
  left: DoorOpen,
  ended: Flag,
  pal_week_goal: Trophy,
  bingo_won: Grid3x3,
  reaction: Heart,
  nudge: HandHeart,
  streak: Flame,
  ending_soon: Hourglass,
};

/** La fila "Avisos" arriba de Together, con cuántos hay sin leer (RF-TG25). */
export function NoticesEntry() {
  const theme = useTheme();
  const tx = useT();
  const router = useRouter();
  const sinLeer = useUnreadNotificationCount();
  return (
    <SettingsGroup>
      <SettingsRow
        icon={<Bell size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
        label={tx.together.notices.title}
        value={sinLeer > 0 ? undefined : tx.together.notices.allRead}
        right={
          sinLeer > 0 ? (
            <View style={[styles.badge, { backgroundColor: theme.today }]} accessibilityLabel={tx.together.notices.unread(sinLeer)}>
              <AppText variant="caption" color="onInk">
                {sinLeer}
              </AppText>
            </View>
          ) : undefined
        }
        onPress={() => router.push('/(app)/together-notices')}
      />
    </SettingsGroup>
  );
}

/** El texto de un aviso con el nombre de quien lo provocó y del reto. */
export function textoDeAviso(
  aviso: TogetherNotification,
  tx: ReturnType<typeof useT>,
  quien: string,
  reto: string,
): string {
  const n = tx.together.notices;
  if (aviso.kind === 'bingo_won' && aviso.payload.shared === true) return n.bingoShared(reto);
  const { reaction, phrase, weeks, days, milestone, auto } = aviso.payload;
  if (aviso.kind === 'ended' && auto === true) return n.endedAuto(reto);
  if (aviso.kind === 'streak' && esConteo(days)) return n.streakDays(quien, days, reto);
  if (aviso.kind === 'streak' && esConteo(weeks)) {
    return milestone === true ? n.streakMilestone(quien, weeks, reto) : n.streakWeeks(quien, weeks, reto);
  }
  if (aviso.kind === 'reaction' && esReaccion(reaction)) return n.reactionWith(quien, tx.together.cheer.reactions[reaction], reto);
  if (aviso.kind === 'nudge' && esFrase(phrase)) return n.nudgeWith(quien, tx.together.cheer.phrases[phrase], reto);
  return n.kinds[aviso.kind](quien, reto);
}

type NoticeRowProps = {
  aviso: TogetherNotification;
  /** Sin leer al abrir la lista: se queda resaltado aunque ya se marcó. */
  nuevo: boolean;
  persona: (id: string) => Persona;
  nombreDeReto: string | null;
  ahora: Date;
  onOpen: ((challengeId: string) => void) | null;
};

export const NoticeRow = memo(function NoticeRow({ aviso, nuevo, persona, nombreDeReto, ahora, onOpen }: NoticeRowProps) {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const n = tx.together.notices;
  const Icono = ICONO[aviso.kind];
  const quien = aviso.actor_id ? persona(aviso.actor_id).nombre : tx.together.yourPal;
  const texto = textoDeAviso(aviso, tx, quien, nombreDeReto ?? n.aChallenge);
  const t = haceCuanto(aviso.created_at, ahora);
  const cuando = t.unidad === 'now' ? n.ago.now : t.unidad === 'date' ? formatShortDate(new Date(aviso.created_at), lang) : n.ago[t.unidad](t.n);
  const challengeId = aviso.challenge_id;
  const abrir = onOpen && challengeId ? () => onOpen(challengeId) : undefined;

  return (
    <Pressable
      onPress={abrir}
      disabled={!abrir}
      accessibilityRole={abrir ? 'button' : 'text'}
      accessibilityLabel={nuevo ? `${n.unreadA11y}. ${texto}. ${cuando}` : `${texto}. ${cuando}`}
      style={({ pressed }) => [
        styles.fila,
        { backgroundColor: pressed ? theme.surfaceAlt : nuevo ? theme.surface : 'transparent', borderColor: nuevo ? theme.border : 'transparent' },
      ]}
    >
      <View style={[styles.icono, { backgroundColor: theme.surfaceAlt }]}>
        <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
      </View>
      <View style={styles.texto}>
        <AppText variant={nuevo ? 'bodyStrong' : 'body'}>{texto}</AppText>
        <AppText variant="caption" color="textTertiary">
          {cuando}
        </AppText>
      </View>
      {nuevo ? <View style={[styles.punto, { backgroundColor: theme.today }]} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    minHeight: 56,
  },
  icono: { width: 36, height: 36, borderRadius: Radius.full, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1, gap: 2 },
  punto: { width: 10, height: 10, borderRadius: 5 },
});
