import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ModalHeader } from '@/components/modal-header';
import { AppText, Avatar, Chip, EmptyState, ErrorState, IconButton, LoadingState, Screen, Segmented, type SegmentedOption } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useAvailability } from '@/hooks/use-availability';
import { useContacts } from '@/hooks/use-connections';
import { useColorblind, useTheme } from '@/hooks/use-theme';
import { PEOPLE_PALETTE, SAFE_PEOPLE_PALETTE } from '@/lib/color-vision';
import { severidadDe } from '@/lib/color-vision-pref';
import { elegirColores } from '@/lib/color-vision-sim';
import { useColorVision } from '@/hooks/use-color-vision';
import { clampToDay, findFreeSlots, formatHourLabel, formatShortDate, formatTime, formatWeekTitle, fromIso, isToday, minutesSinceMidnight, rangeForView, shiftAnchor, toDayKey, weekdayShort, weekDays } from '@/lib/dates';
import { useAuth } from '@/providers';
import { useLanguage, useT } from '@/i18n';

const MAX_WIDTH = 1100;
const HOUR_HEIGHT = 28;
/** Cabe "00:00" en tabular de 12 px sin recortarse. */
const GUTTER_WIDTH = 48;
const DAY_START = 6;
const DAY_END = 23;
const HOURS = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i);
const DURATIONS: readonly SegmentedOption<'30' | '60' | '90' | '120'>[] = [
  { value: '30', label: '30 min' },
  { value: '60', label: '1 h' },
  { value: '90', label: '1.5 h' },
  { value: '120', label: '2 h' },
];

/** Disponibilidad de contactos + Encontrar horario (RF-S8, RF-S9). */
export default function AvailabilityScreen() {
  const theme = useTheme();
  const colorblind = useColorblind();
  // Los colores de personas para su tipo de daltonismo (RF-T18; T390).
  const { tipo, intensidad, claridad } = useColorVision();
  const coloresSeguros = useMemo(() => elegirColores(SAFE_PEOPLE_PALETTE, tipo, severidadDe({ tipo, intensidad }), claridad), [tipo, intensidad, claridad]);
  const tx = useT();
  const lang = useLanguage();
  const router = useRouter();
  const { userId } = useAuth();
  const { width } = useWindowDimensions();
  const contacts = useContacts();
  const [anchor, setAnchor] = useState(new Date());
  const [selected, setSelected] = useState<string[]>([]);
  const [duration, setDuration] = useState<'30' | '60' | '90' | '120'>('60');
  const [now] = useState(() => Date.now());

  const sharing = (contacts.data ?? []).filter((c) => c.kind === 'accepted' && c.theirCalendarVisibility);
  const range = useMemo(() => rangeForView('week', anchor), [anchor]);
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const userIds = useMemo(() => (userId ? [userId, ...selected] : selected), [userId, selected]);
  const availability = useAvailability(userIds, range);

  const slots = useMemo(() => {
    if (!availability.data) return [];
    const busy = availability.data.map((b) => ({ start: fromIso(b.start_at), end: fromIso(b.end_at) }));
    const from = new Date(Math.max(range.from.getTime(), now));
    return findFreeSlots(busy, from, range.to, Number(duration), DAY_START + 1, DAY_END - 1).slice(0, 12);
  }, [availability.data, range, duration, now]);

  const colorFor = (id: string) => {
    if (id === userId) return theme.ink;
    const palette = colorblind ? coloresSeguros : PEOPLE_PALETTE;
    const index = selected.indexOf(id);
    return palette[index % palette.length] ?? theme.neutralActivity;
  };
  const nameFor = (id: string) => (id === userId ? tx.shared.availability.me : sharing.find((c) => c.profile.id === id)?.profile.display_name ?? tx.shared.contactFallback);

  const compact = width < 720;

  return (
    <Screen modal scroll maxWidth={MAX_WIDTH}>
      <ModalHeader title={tx.shared.availability.title} />

      {contacts.isPending ? <LoadingState /> : null}
      {/* Sin esta rama un fallo al cargar contactos dejaba la pantalla en blanco,
          sin explicacion ni forma de reintentar (NFR-11). */}
      {contacts.isError ? (
        <ErrorState message={contacts.error.message} onRetry={() => contacts.refetch()} />
      ) : null}
      {contacts.isSuccess && sharing.length === 0 ? (
        <EmptyState title={tx.shared.availability.nobodyTitle} description={tx.shared.availability.nobodyDescription} />
      ) : null}

      {sharing.length > 0 ? (
        <>
          <View style={styles.section}>
            <AppText variant="label" color="textSecondary">
              {tx.shared.availability.contacts}
            </AppText>
            <View style={styles.chips}>
              {sharing.map((c) => {
                const isSelected = selected.includes(c.profile.id);
                return (
                  <Chip
                    key={c.profile.id}
                    label={c.profile.display_name ?? tx.shared.contactFallback}
                    color={isSelected ? colorFor(c.profile.id) : undefined}
                    selected={isSelected}
                    icon={<Avatar profile={c.profile} size={20} />}
                    onPress={() => setSelected((prev) => (isSelected ? prev.filter((x) => x !== c.profile.id) : [...prev, c.profile.id]))}
                  />
                );
              })}
            </View>
          </View>

          <View style={styles.weekRow}>
            <IconButton label={tx.shared.availability.previousWeek} onPress={() => setAnchor(shiftAnchor('week', anchor, -1))}>
              <ChevronLeft size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
            </IconButton>
            <AppText variant="bodyStrong">{formatWeekTitle(anchor, lang)}</AppText>
            <IconButton label={tx.shared.availability.nextWeek} onPress={() => setAnchor(shiftAnchor('week', anchor, 1))}>
              <ChevronRight size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
            </IconButton>
          </View>

          {selected.length === 0 ? (
            <AppText color="textSecondary">{tx.shared.availability.pickSomeone}</AppText>
          ) : availability.isPending ? (
            <LoadingState label={tx.shared.availability.calculating} />
          ) : availability.isError ? (
            <ErrorState message={availability.error.message} onRetry={() => availability.refetch()} />
          ) : (
            <>
              <View style={styles.legend}>
                {userIds.map((id) => (
                  <View key={id} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colorFor(id) }]} />
                    <AppText variant="caption" color="textSecondary">
                      {nameFor(id)}
                    </AppText>
                  </View>
                ))}
              </View>

              <ScrollView horizontal={compact} showsHorizontalScrollIndicator={false}>
                <View style={[styles.grid, compact ? { width: 7 * 96 + GUTTER_WIDTH } : null]}>
                  <View style={styles.gutter}>
                    <View style={styles.dayHeader} />
                    {HOURS.map((h) => (
                      <View key={h} style={{ height: HOUR_HEIGHT }}>
                        <AppText variant="caption" color="textTertiary" tabular>
                          {formatHourLabel(h, lang)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                  {days.map((day, dayIndex) => (
                    <View key={toDayKey(day)} style={[styles.dayColumn, { borderLeftColor: theme.border }]}>
                      <View style={styles.dayHeader}>
                        <AppText variant="caption" color={isToday(day) ? 'today' : 'textSecondary'}>
                          {weekdayShort(lang)[dayIndex]} {day.getDate()}
                        </AppText>
                      </View>
                      <View style={{ height: HOURS.length * HOUR_HEIGHT }}>
                        {HOURS.map((h) => (
                          <View key={h} style={[styles.hourLine, { top: (h - DAY_START) * HOUR_HEIGHT, borderTopColor: theme.border }]} />
                        ))}
                        {availability.data.map((block, i) => {
                          const span = clampToDay(block.start_at, block.end_at, day);
                          if (!span) return null;
                          const top = Math.max(0, (span.start / 60 - DAY_START) * HOUR_HEIGHT);
                          const bottom = Math.min(HOURS.length * HOUR_HEIGHT, (span.end / 60 - DAY_START) * HOUR_HEIGHT);
                          if (bottom <= top) return null;
                          const lane = userIds.indexOf(block.user_id);
                          const laneWidth = 100 / Math.max(1, userIds.length);
                          return (
                            <View
                              key={`${block.user_id}-${i}`}
                              accessibilityLabel={tx.shared.availability.busyA11y(nameFor(block.user_id), formatTime(fromIso(block.start_at), lang), formatTime(fromIso(block.end_at), lang))}
                              style={[
                                styles.block,
                                { top, height: bottom - top, left: `${lane * laneWidth}%`, width: `${laneWidth}%`, backgroundColor: `${colorFor(block.user_id)}55` },
                              ]}>
                              {block.title && bottom - top > 18 ? (
                                <AppText variant="caption" numberOfLines={1} style={styles.blockText}>
                                  {block.title}
                                </AppText>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>

              <View style={styles.section}>
                <AppText variant="heading">{tx.shared.availability.findTime}</AppText>
                <Segmented options={DURATIONS} value={duration} onChange={setDuration} />
                {slots.length === 0 ? (
                  <AppText color="textSecondary">{tx.shared.availability.noSlots}</AppText>
                ) : (
                  <View style={styles.slots}>
                    {slots.map((slot) => (
                      <Pressable
                        key={slot.start.toISOString()}
                        accessibilityRole="button"
                        accessibilityLabel={tx.shared.availability.createAtA11y(formatShortDate(slot.start, lang), formatTime(slot.start, lang), formatTime(slot.end, lang))}
                        onPress={() =>
                          router.push({
                            pathname: '/(app)/activity/new',
                            params: {
                              date: toDayKey(slot.start),
                              start: String(minutesSinceMidnight(slot.start)),
                              end: String(minutesSinceMidnight(slot.end)),
                            },
                          })
                        }
                        style={({ pressed }) => [styles.slot, { borderColor: theme.border, backgroundColor: theme.surface }, pressed ? { backgroundColor: theme.surfaceAlt } : null]}>
                        <AppText variant="label">{formatShortDate(slot.start, lang)}</AppText>
                        <AppText variant="caption" color="textSecondary" tabular>
                          {formatTime(slot.start, lang)} – {formatTime(slot.end, lang)}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                )}
                <AppText variant="caption" color="textTertiary">
                  {tx.shared.availability.tapSlotHint}
                </AppText>
              </View>
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  weekRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  grid: { flexDirection: 'row', width: '100%' },
  gutter: { width: GUTTER_WIDTH },
  dayHeader: { height: 24, alignItems: 'center', justifyContent: 'center' },
  dayColumn: { flex: 1, minWidth: 96, borderLeftWidth: StyleSheet.hairlineWidth },
  hourLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  block: { position: 'absolute', borderRadius: 4, paddingHorizontal: 2, overflow: 'hidden' },
  blockText: { fontSize: 10, lineHeight: 12 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  slot: { minWidth: 140, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous', gap: 2 },
});
