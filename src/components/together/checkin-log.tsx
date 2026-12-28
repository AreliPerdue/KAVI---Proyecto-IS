import { Pencil } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { nombreEnReto } from '@/components/together/challenge-parts';
import { AppText } from '@/components/ui';
import { ICONO_DE_MOVIMIENTO, esTipoDeCheckin } from '@/constants/together-moves';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Persona } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { formatShortDate, fromDayKey } from '@/lib/dates';
import { diaAbierto } from '@/lib/together/checkins';
import type { ChallengeCheckin } from '@/types/domain';

const MAXIMO = 20;

/**
 * Registros del reto (spec 14, RF-TG11): de cada quien solo el resumen —qué, cuánto, cuándo y la nota que quiso
 * dejar—, nunca las series ni los pesos del entreno. Lo hecho a mano se marca como tal (RF-TG10). Los míos de hoy
 * y ayer se pueden corregir (RF-TG13).
 */
export function CheckinLog({
  checkins,
  yo,
  persona,
  hoy,
  onEditar,
}: {
  checkins: readonly ChallengeCheckin[];
  yo: string;
  persona: (id: string) => Persona;
  hoy: string;
  onEditar: (c: ChallengeCheckin) => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const lg = tx.together.log;
  const recientes = [...checkins].sort((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at)).slice(0, MAXIMO);

  return (
    <View style={styles.seccion}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {lg.title}
      </AppText>
      <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        {recientes.length === 0 ? <AppText color="textSecondary">{lg.empty}</AppText> : null}
        {recientes.map((c) => {
          const tipo = esTipoDeCheckin(c.activity_type) ? c.activity_type : 'other';
          const Icono = ICONO_DE_MOVIMIENTO[tipo];
          const que = tx.together.moves[tipo];
          const cuanto = [c.minutes ? lg.minutes(c.minutes) : null, c.reps ? lg.reps(c.reps) : null].filter(Boolean).join(' · ');
          const quien = nombreEnReto(tx, persona(c.user_id), c.user_id === yo);
          const cuando = formatShortDate(fromDayKey(c.day), lang);
          const editable = c.user_id === yo && diaAbierto(c.day, hoy);
          const cuerpo = (
            <>
              <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
              <View style={styles.columna}>
                <AppText variant="label" numberOfLines={1}>
                  {quien} · {que}
                  {cuanto ? ` · ${cuanto}` : ''}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {cuando}
                  {c.source === 'manual' ? ` · ${lg.manual}` : ''}
                </AppText>
                {c.note ? <AppText variant="caption">{c.note}</AppText> : null}
              </View>
              {editable ? <Pencil size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} /> : null}
            </>
          );
          return editable ? (
            <Pressable
              key={c.id}
              onPress={() => onEditar(c)}
              accessibilityRole="button"
              accessibilityLabel={lg.edit(`${que}, ${cuando}`)}
              accessibilityHint={lg.editable}
              style={({ pressed }) => [styles.fila, pressed ? { backgroundColor: theme.surfaceAlt } : null]}
            >
              {cuerpo}
            </Pressable>
          ) : (
            <View key={c.id} style={styles.fila} accessible>
              {cuerpo}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  caja: { gap: Spacing.xs, padding: Spacing.sm, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48, padding: Spacing.sm, borderRadius: Radius.sm, borderCurve: 'continuous' },
  columna: { flex: 1, gap: 2 },
});
