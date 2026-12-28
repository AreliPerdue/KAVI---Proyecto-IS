import { Check, ChevronRight, Flame, Target } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { FilaDeAvance, metaEnTexto, nombreEnReto } from '@/components/together/challenge-parts';
import { WeekCircles } from '@/components/together/progress-parts';
import { SharedMeter } from '@/components/together/shared-meter';
import { AppText } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Persona } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { formatShortDate } from '@/lib/dates';
import { estadoBingo, miTablero } from '@/lib/together/bingo';
import { cambioDelDia, misionDelDia, misionHecha } from '@/lib/together/mission';
import { avanceDe, marcadorVs, medidor, quienesJuegan, rachaJuntos, semanaEnCirculos } from '@/lib/together/progress';
import type { BingoBoard, ChallengeCheckin, ChallengeWithPeople, MissionSwap } from '@/types/domain';

/**
 * Tarjeta de un reto en Together (spec 14, RF-TG1): nombre, meta, el avance de cada quien en su color de persona
 * (RF-S15) y la racha juntos. Si falta que alguien acepte, o alguien pausó o salió, lo dice en una línea.
 */
export function ChallengeCard({
  reto,
  checkins,
  yo,
  persona,
  colorDe,
  hoy,
  swaps = [],
  tableros = [],
  onPress,
}: {
  reto: ChallengeWithPeople;
  checkins: readonly ChallengeCheckin[];
  /** Cambios de la Misión del día, para mostrar la de hoy. */
  swaps?: readonly MissionSwap[];
  /** Tableros de Bingo, para el avance en una línea. */
  tableros?: readonly BingoBoard[];
  yo: string;
  persona: (id: string) => Persona;
  colorDe: (id: string) => string;
  hoy: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const c = tx.together.card;
  const pal = reto.participants.find((p) => p.user_id !== yo);
  const mio = reto.participants.find((p) => p.user_id === yo);
  const nombrePal = pal ? nombreEnReto(tx, persona(pal.user_id), false) : tx.together.yourPal;
  const creador = nombreEnReto(tx, persona(reto.created_by), reto.created_by === yo);
  const juegan = quienesJuegan(reto);
  const racha = reto.status === 'active' && juegan.length === 2 ? rachaJuntos(reto, checkins, hoy) : null;
  // Mientras no acepto una invitación no hay avance que mostrar: primero se decide.
  const enJuego = juegan.length > 0 && reto.status === 'active' && mio?.status !== 'invited';
  const lleno = enJuego ? medidor(reto, checkins, hoy) : null;
  const vs = enJuego && juegan.length === 2 ? marcadorVs(reto, checkins, hoy) : null;
  const nombreDe = (id: string) => nombreEnReto(tx, persona(id), id === yo);
  const conMision = enJuego && reto.game === 'mission' && mio?.status === 'active' && pal?.status !== 'invited';
  const mision = conMision ? misionDelDia(reto.id, hoy, !!cambioDelDia(swaps, reto.id, hoy)) : null;
  const misionLista = conMision ? misionHecha(checkins, reto.id, hoy, yo) : false;
  const tablero = enJuego && reto.game === 'bingo' ? miTablero(reto, tableros, yo) : null;
  const bingo = tablero && reto.bingo_size && reto.bingo_win ? estadoBingo(tablero, reto.bingo_size, reto.bingo_win) : null;

  let aviso: string | null = null;
  if (reto.status === 'ended') aviso = c.endedOn(formatShortDate(new Date(reto.ended_at ?? reto.created_at), lang));
  else if (mio?.status === 'invited') aviso = c.invitedBy(creador);
  else if (pal?.status === 'invited') aviso = c.waiting(nombrePal);
  else if (pal?.status === 'declined') aviso = c.declined(nombrePal);
  else if (pal?.status === 'left') aviso = c.left(nombrePal);
  else if (mio?.status === 'paused' || pal?.status === 'paused') aviso = c.paused;

  const meta =
    reto.mode === 'together' && reto.shared_target
      ? tx.together.detail.sharedGoal(metaEnTexto(tx, reto.unit, reto.cadence, reto.shared_target))
      : `${tx.together.kinds[reto.kind].name} · ${tx.together.cadence[reto.cadence]}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={c.openA11y(reto.name)}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { borderColor: theme.border, backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}>
      <View style={styles.encabezado}>
        <View style={styles.titulos}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {reto.name}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {meta}
            {reto.vs ? ` · ${tx.together.vs}` : ''}
          </AppText>
        </View>
        <ChevronRight size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
      </View>
      {aviso ? (
        <AppText variant="caption" color={mio?.status === 'invited' ? 'text' : 'textSecondary'}>
          {aviso}
        </AppText>
      ) : null}
      {reto.mode === 'personal' && enJuego ? (
        <View style={styles.avances}>
          <AppText variant="caption" color="textTertiary">
            {reto.cadence === 'week' ? c.thisWeek : c.total}
          </AppText>
          {juegan.map((p) => {
            const av = avanceDe(reto, checkins, p.user_id, hoy);
            const nombre = nombreEnReto(tx, persona(p.user_id), p.user_id === yo);
            const hecho = tx.together.units[reto.unit](av.valor);
            return (
              <FilaDeAvance
                key={p.user_id}
                persona={persona(p.user_id)}
                nombre={nombre}
                avance={av}
                texto={av.meta ? c.progressA11y(hecho, metaEnTexto(tx, reto.unit, reto.cadence, av.meta)) : hecho}
                color={colorDe(p.user_id)}
              />
            );
          })}
        </View>
      ) : null}
      {mision ? (
        <View style={styles.racha}>
          {misionLista ? (
            <Check size={16} strokeWidth={IconStroke} color={theme.success} />
          ) : (
            <Target size={16} strokeWidth={IconStroke} color={theme.textSecondary} />
          )}
          <AppText variant="caption" color="textSecondary" style={styles.flex}>
            {tx.together.mission.today(tx.together.activities[mision.id])}
            {misionLista ? ` · ${tx.together.mission.isDone}` : ''}
          </AppText>
        </View>
      ) : null}
      {bingo ? (
        <AppText variant="caption" color="textSecondary" tabular>
          {tx.together.bingo.cardLine(bingo.hechas, bingo.total)}
          {bingo.faltan === 0 ? ` · ${tx.together.bingo.done}` : ''}
        </AppText>
      ) : null}
      {lleno ? (
        <View style={styles.avances}>
          <AppText variant="caption" color="textTertiary">
            {reto.cadence === 'week' ? c.thisWeek : c.total}
          </AppText>
          <SharedMeter medidor={lleno} unit={reto.unit} nombre={nombreDe} colorDe={colorDe} compacto />
        </View>
      ) : null}
      {vs ? (
        <AppText variant="caption" color="textSecondary" tabular>
          {tx.together.vs}: {vs.map((m) => `${nombreDe(m.user_id)} ${tx.together.meter.percent(Math.round(m.puntos * 100))}`).join(' · ')}
        </AppText>
      ) : null}
      {/* RF-TG32: mi semana, pequeña, solo mientras juego. */}
      {enJuego && mio && juegan.some((j) => j.user_id === yo) ? (
        <WeekCircles dias={semanaEnCirculos(reto, checkins, yo, hoy)} color={colorDe(yo)} nombre={nombreDe(yo)} compacto />
      ) : null}
      {racha && racha.actual > 0 ? (
        <View style={styles.racha}>
          <Flame size={16} strokeWidth={IconStroke} color={theme.textSecondary} />
          <AppText variant="caption" color="textSecondary">
            {c.streak(racha.actual)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  titulos: { flex: 1, gap: 2 },
  avances: { gap: Spacing.sm },
  racha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  flex: { flex: 1 },
});
