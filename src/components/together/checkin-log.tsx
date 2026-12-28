import { Pencil, SmilePlus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { nombreEnReto } from '@/components/together/challenge-parts';
import { AppText } from '@/components/ui';
import { ICONO_DE_REACCION } from '@/constants/together-cheers';
import { ICONO_DE_MOVIMIENTO, esTipoDeCheckin } from '@/constants/together-moves';
import { IconSize, IconStroke, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Persona } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { formatShortDate, fromDayKey } from '@/lib/dates';
import { diaAbierto } from '@/lib/together/checkins';
import type { ChallengeCheckin, CheckinReaction, CheckinReactionKind } from '@/types/domain';

const MAXIMO = 20;
const SIN_REACCIONES: readonly CheckinReaction[] = [];

/**
 * Registros del reto (spec 14, RF-TG11): de cada quien solo el resumen —qué, cuánto, cuándo y la nota que quiso
 * dejar—, nunca las series ni los pesos del entreno. Lo hecho a mano se marca como tal (RF-TG10). Los míos de hoy
 * y ayer se pueden corregir (RF-TG13); a los del pal les puedo reaccionar mientras sigo en el reto (RF-TG23).
 */
export function CheckinLog({
  checkins,
  yo,
  persona,
  hoy,
  onEditar,
  reacciones,
  onReaccionar = null,
}: {
  checkins: readonly ChallengeCheckin[];
  yo: string;
  persona: (id: string) => Persona;
  hoy: string;
  onEditar: (c: ChallengeCheckin) => void;
  /** Reacciones por check-in. */
  reacciones?: ReadonlyMap<string, readonly CheckinReaction[]>;
  /** `null` cuando ya no puedo reaccionar (salí o el reto terminó): las reacciones se ven, pero no se tocan. */
  onReaccionar?: ((c: ChallengeCheckin, actual: CheckinReactionKind | null) => void) | null;
}) {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const lg = tx.together.log;
  const ch = tx.together.cheer;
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
          const mio = c.user_id === yo;
          const editable = mio && diaAbierto(c.day, hoy);
          const deEste = reacciones?.get(c.id) ?? SIN_REACCIONES;
          const miReaccion = deEste.find((r) => r.user_id === yo)?.reaction ?? null;
          const texto = (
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
              {deEste.length > 0 ? (
                <View style={styles.reacciones}>
                  {deEste.map((r) => {
                    const IconoR = ICONO_DE_REACCION[r.reaction];
                    return (
                      <View key={r.user_id} style={[styles.reaccion, { backgroundColor: theme.surfaceAlt }]}>
                        <IconoR size={14} strokeWidth={IconStroke} color={theme.text} />
                        <AppText variant="caption">
                          {ch.fromPal(nombreEnReto(tx, persona(r.user_id), r.user_id === yo), ch.reactions[r.reaction])}
                        </AppText>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
          const icono = <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />;

          if (editable) {
            return (
              <Pressable
                key={c.id}
                onPress={() => onEditar(c)}
                accessibilityRole="button"
                accessibilityLabel={lg.edit(`${que}, ${cuando}`)}
                accessibilityHint={lg.editable}
                style={({ pressed }) => [styles.fila, pressed ? { backgroundColor: theme.surfaceAlt } : null]}
              >
                {icono}
                {texto}
                <Pencil size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
              </Pressable>
            );
          }
          const MiIcono = miReaccion ? ICONO_DE_REACCION[miReaccion] : SmilePlus;
          return (
            <View key={c.id} style={styles.fila}>
              {icono}
              <View style={styles.columna} accessible>
                {texto}
              </View>
              {!mio && onReaccionar ? (
                <Pressable
                  onPress={() => onReaccionar(c, miReaccion)}
                  accessibilityRole="button"
                  accessibilityLabel={miReaccion ? ch.yourReaction(ch.reactions[miReaccion], `${que}, ${cuando}`) : ch.react(`${que}, ${cuando}`)}
                  hitSlop={4}
                  style={({ pressed }) => [
                    styles.reaccionar,
                    { backgroundColor: miReaccion || pressed ? theme.surfaceAlt : 'transparent' },
                  ]}
                >
                  <MiIcono size={IconSize.inline} strokeWidth={IconStroke} color={miReaccion ? theme.text : theme.textSecondary} />
                </Pressable>
              ) : null}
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
  reacciones: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, paddingTop: Spacing.xs },
  reaccion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
  },
  reaccionar: {
    width: MinTouchTarget,
    height: MinTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    borderCurve: 'continuous',
  },
});
