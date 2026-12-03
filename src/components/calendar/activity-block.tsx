import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { activityColor, tint } from './activity-style';
import { PersonInitial } from './person-initial';

import { useLanguage, useT } from '@/i18n';
import { AppText, ThemeIcon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useColorblind, useTextures, useTheme } from '@/hooks/use-theme';

import { DimensionTexture } from './dimension-texture';
import { formatTimeRange } from '@/lib/dates';
import type { Activity } from '@/types/domain';

export type ActivityBlockProps = {
  activity: Activity;
  onPress: (activity: Activity) => void;
  /** Modo compacto para columnas estrechas (vista semanal en móvil). */
  compact?: boolean;
  /** Solo el título: en la vista diaria la hora ya la da la posición en el timeline. */
  titleOnly?: boolean;
  /** Estilo distintivo para actividades compartidas conmigo (RF-S5). */
  shared?: boolean;
  /** En modo compacto, cuántas líneas de título caben según el alto del bloque. */
  maxTitleLines?: number;
};

/** Bloque de actividad con color de dimensión/tema (RF-C2, RF-C3). */
export const ActivityBlock = memo(function ActivityBlock({ activity, onPress, compact = false, titleOnly = false, shared = false, maxTitleLines = 2 }: ActivityBlockProps) {
  // Las fechas y horas siguen el idioma activo (spec 12, RF-I2).
  const lang = useLanguage();
  const tx = useT();
  const theme = useTheme();
  const colorblind = useColorblind();
  const texturas = useTextures();
  const color = activityColor(activity, theme);
  const time = formatTimeRange(activity.start_at, activity.end_at, activity.all_day, lang);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shared ? `${activity.title}, ${time}, ${tx.calendar.sharedBy(activity.owner_name ?? null)}` : `${activity.title}, ${time}`}
      onPress={() => onPress(activity)}
      style={({ pressed }) => [
        styles.block,
        { backgroundColor: tint(color, 0.16), borderLeftColor: color },
        shared ? { borderWidth: 1, borderStyle: 'dashed', borderColor: color } : null,
        compact ? styles.compact : null,
        pressed ? styles.pressed : null,
      ]}>
      {/* La textura de su dimensión (RF-T17; T390), detrás del texto. */}
      {texturas && activity.dimension ? <DimensionTexture dimension={activity.dimension} color={color} /> : null}
      <View style={styles.row}>
        {/* Con el modo daltonismo el icono va siempre: los temas de una dimensión comparten color (RF-T8). */}
        {!compact || colorblind ? <ThemeIcon name={activity.icon} color={color} size={compact ? 10 : 12} /> : null}
        {colorblind && shared ? <PersonInitial name={activity.owner_name} color={color} /> : null}
        {/*
          Título en `caption` y no en `label`: a 14 px un bloque de media hora cabía
          apenas una línea y "Gimnasio · pierna" se cortaba a la mitad. Calendar y
          Google Calendar rondan los 11-12 px por lo mismo — en una rejilla de horas
          lo que escasea es el alto, y cada punto de tipografía son letras que se
          pierden. La jerarquía se sostiene con la hora un punto por debajo.
        */}
        {/*
          Compacto (semana en el teléfono, columnas de ~43 px): `micro` y menos relleno, que
          son unas dos letras más por renglón, y tantas líneas como quepan en el bloque
          (T190b). Aun así una palabra larga se parte: no cabe de otra forma.
        */}
        <AppText variant={compact ? 'micro' : 'caption'} numberOfLines={compact ? maxTitleLines : 1} style={styles.title}>
          {activity.title}
        </AppText>
      </View>
      {!compact && !titleOnly ? (
        <AppText variant="micro" color="textSecondary" tabular numberOfLines={1}>
          {shared && activity.owner_name ? `${time} · ${activity.owner_name}` : time}
        </AppText>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  block: {
    flex: 1,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    borderLeftWidth: 3,
    paddingHorizontal: Spacing.sm - 2,
    paddingVertical: 3,
    gap: 1,
    overflow: 'hidden',
  },
  compact: { paddingHorizontal: 3, borderLeftWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  title: { flex: 1 },
  pressed: { opacity: 0.8 },
});
