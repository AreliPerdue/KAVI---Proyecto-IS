import { Check, Footprints, Shuffle, Star, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActionRow, AppText, Button, Chip, Segmented, Sheet } from '@/components/ui';
import { ACTIVIDADES_SEGURAS, actividadPorId } from '@/constants/together-activities';
import { ICONO_DE_MOVIMIENTO, esTipoDeCheckin } from '@/constants/together-moves';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useBingoMutations } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { textOn } from '@/lib/color';
import { formatShortDate, fromDayKey } from '@/lib/dates';
import { estadoBingo, ganadorVs, miTablero, tableroAlAzar } from '@/lib/together/bingo';
import { diaAbierto } from '@/lib/together/checkins';
import { useSnackbar } from '@/providers';
import type { BingoBoard, BingoSquare, ChallengeCheckin, ChallengeWithPeople } from '@/types/domain';

/**
 * Bingo de un reto (spec 14, RF-TG17 – RF-TG19): armar el tablero al azar, cambiar casillas antes de empezar,
 * marcarlas con un check-in y ver quién completó. Con tableros de cada quien, el del pal se ve pero no se toca.
 */
export function BingoSection({
  reto,
  tableros,
  checkins,
  yo,
  palId,
  nombre,
  colorDe,
  hoy,
  puedoJugar,
  onMoverme,
}: {
  reto: ChallengeWithPeople;
  tableros: readonly BingoBoard[];
  checkins: readonly ChallengeCheckin[];
  yo: string;
  palId: string | null;
  nombre: (id: string) => string;
  colorDe: (id: string) => string;
  hoy: string;
  /** Activa en el reto y el pal ya entró. */
  puedoJugar: boolean;
  onMoverme: () => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const bg = tx.together.bingo;
  const showSnackbar = useSnackbar();
  const m = useBingoMutations();
  const [viendo, setViendo] = useState<'mio' | 'pal'>('mio');
  const [casilla, setCasilla] = useState<string | null>(null);

  const lado = reto.bingo_size;
  const regla = reto.bingo_win;
  if (!lado || !regla) return null;
  const compartido = !!reto.bingo_shared;
  const mio = miTablero(reto, tableros, yo);
  const delPal = !compartido && palId ? (tableros.find((t) => t.challenge_id === reto.id && t.owner_id === palId) ?? null) : null;
  const tablero = viendo === 'pal' && !compartido ? delPal : mio;
  const puedoMover = puedoJugar && viendo === 'mio';
  const ganador = ganadorVs(reto, tableros);
  const aviso = (mensaje: string) => ({ onSuccess: () => showSnackbar({ message: mensaje }), onError: (e: Error) => showSnackbar({ message: e.message }) });

  const armar = () => m.create.mutate({ challengeId: reto.id, shared: compartido, activities: tableroAlAzar(lado) }, aviso(bg.shuffledOk));
  const barajar = (t: BingoBoard) => m.reshuffle.mutate({ board: t, shared: compartido, activities: tableroAlAzar(lado) }, aviso(bg.shuffledOk));
  const abierta = tablero?.squares.find((q) => q.id === casilla) ?? null;

  return (
    <View style={styles.seccion}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {bg.title} · {bg.sizeName(lado)} · {bg.wins[regla]}
      </AppText>
      <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        {!compartido && palId ? (
          <Segmented
            fullWidth
            label={bg.board}
            value={viendo}
            onChange={setViendo}
            options={[
              { value: 'mio', label: bg.mine },
              { value: 'pal', label: bg.ofPal(nombre(palId)) },
            ]}
          />
        ) : null}

        {ganador ? (
          <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
            {ganador.user_id === yo ? bg.youWon : bg.winner(nombre(ganador.user_id))}
          </AppText>
        ) : null}

        {tablero ? (
          <Tablero
            tablero={tablero}
            lado={lado}
            regla={regla}
            colorDe={colorDe}
            onCasilla={(q) => setCasilla(q.id)}
          />
        ) : viendo === 'pal' && palId ? (
          <AppText color="textSecondary">{bg.palNoBoard(nombre(palId))}</AppText>
        ) : puedoJugar ? (
          <>
            <AppText color="textSecondary">{bg.buildHint}</AppText>
            <Button title={compartido ? bg.buildShared : bg.build} onPress={armar} loading={m.create.isPending} />
          </>
        ) : null}

        {tablero && puedoMover && !tablero.started_at ? (
          <>
            <AppText variant="caption" color="textTertiary">
              {bg.editHint}
            </AppText>
            <Button
              title={bg.shuffle}
              variant="secondary"
              icon={<Shuffle size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
              onPress={() => barajar(tablero)}
              loading={m.reshuffle.isPending}
            />
          </>
        ) : null}
        {tablero && !puedoMover && viendo === 'pal' ? (
          <AppText variant="caption" color="textTertiary">
            {bg.readOnly}
          </AppText>
        ) : null}
      </View>

      {abierta && tablero ? (
        <HojaDeCasilla
          casilla={abierta}
          tablero={tablero}
          checkins={checkins}
          yo={yo}
          hoy={hoy}
          puedoMover={puedoMover}
          nombre={nombre}
          onClose={() => setCasilla(null)}
          onMoverme={() => {
            setCasilla(null);
            onMoverme();
          }}
        />
      ) : null}
    </View>
  );
}

function Tablero({
  tablero,
  lado,
  regla,
  colorDe,
  onCasilla,
}: {
  tablero: BingoBoard;
  lado: number;
  regla: NonNullable<ChallengeWithPeople['bingo_win']>;
  colorDe: (id: string) => string;
  onCasilla: (q: BingoSquare) => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const bg = tx.together.bingo;
  const estado = estadoBingo(tablero, lado as 3 | 4 | 5, regla);
  const filas = [...Array(lado).keys()].map((f) => tablero.squares.filter((q) => Math.floor(q.position / lado) === f));

  return (
    <View style={styles.tablero}>
      <View style={styles.renglon}>
        <AppText variant="label" tabular>
          {bg.progress(estado.hechas, estado.total)}
        </AppText>
        <AppText variant="label" color={estado.faltan === 0 ? 'text' : 'textSecondary'} accessibilityLiveRegion="polite">
          {estado.faltan === 0 ? bg.done : bg.left(estado.faltan)}
        </AppText>
      </View>
      {filas.map((fila, f) => (
        <View key={f} style={styles.fila}>
          {fila.map((q) => {
            if (q.activity_id === null) {
              return (
                <View key={q.id} style={[styles.celda, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]} accessible accessibilityLabel={bg.free}>
                  <Star size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
                  <AppText variant="caption" color="textSecondary">
                    {bg.free}
                  </AppText>
                </View>
              );
            }
            const act = actividadPorId(q.activity_id);
            const Icono = act ? ICONO_DE_MOVIMIENTO[act.tipo] : Star;
            const que = act ? tx.together.activities[act.id] : q.activity_id;
            const color = q.marked_by ? colorDe(q.marked_by) : null;
            const tinta = color ? textOn(color) : theme.text;
            return (
              <Pressable
                key={q.id}
                onPress={() => onCasilla(q)}
                accessibilityRole="button"
                accessibilityLabel={bg.squareA11y(que, q.checkin_id ? bg.marked : bg.unmarked)}
                accessibilityState={{ checked: !!q.checkin_id }}
                style={({ pressed }) => [
                  styles.celda,
                  { borderColor: color ?? theme.border, backgroundColor: color ?? (pressed ? theme.surfaceAlt : theme.surface) },
                ]}>
                {q.checkin_id ? (
                  <Check size={IconSize.inline} strokeWidth={IconStroke} color={tinta} />
                ) : (
                  <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
                )}
                <AppText variant="caption" numberOfLines={lado === 5 ? 2 : 3} style={[styles.texto, { color: tinta }]}>
                  {que}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function HojaDeCasilla({
  casilla,
  tablero,
  checkins,
  yo,
  hoy,
  puedoMover,
  nombre,
  onClose,
  onMoverme,
}: {
  casilla: BingoSquare;
  tablero: BingoBoard;
  checkins: readonly ChallengeCheckin[];
  yo: string;
  hoy: string;
  puedoMover: boolean;
  nombre: (id: string) => string;
  onClose: () => void;
  onMoverme: () => void;
}) {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const bg = tx.together.bingo;
  const showSnackbar = useSnackbar();
  const m = useBingoMutations();
  const act = casilla.activity_id ? actividadPorId(casilla.activity_id) : undefined;
  const que = act ? tx.together.activities[act.id] : (casilla.activity_id ?? bg.free);
  const usados = new Set(tablero.squares.map((q) => q.checkin_id).filter(Boolean));
  const mios = checkins.filter((c) => c.challenge_id === tablero.challenge_id && c.user_id === yo && diaAbierto(c.day, hoy) && !usados.has(c.id));
  const enTablero = new Set(tablero.squares.map((q) => q.activity_id));
  const otras = ACTIVIDADES_SEGURAS.filter((a) => !enTablero.has(a.id));
  const aviso = (mensaje: string) => ({
    onSuccess: () => {
      showSnackbar({ message: mensaje });
      onClose();
    },
    onError: (e: Error) => showSnackbar({ message: e.message }),
  });

  return (
    <Sheet visible onClose={onClose} title={que}>
      <View style={styles.hoja}>
        {casilla.checkin_id && casilla.marked_by ? (
          <AppText color="textSecondary">{bg.markedBy(nombre(casilla.marked_by))}</AppText>
        ) : null}
        {casilla.checkin_id && casilla.marked_by === yo && puedoMover ? (
          <ActionRow
            icon={<X size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
            label={bg.unmark}
            onPress={() => m.mark.mutate({ squareId: casilla.id, checkinId: null }, aviso(bg.unmarkedOk))}
            disabled={m.mark.isPending}
          />
        ) : null}

        {!casilla.checkin_id && puedoMover ? (
          <View style={styles.seccion}>
            <AppText variant="label" color="textSecondary" accessibilityRole="header">
              {bg.mark}
            </AppText>
            <AppText variant="caption" color="textTertiary">
              {bg.markHint}
            </AppText>
            {mios.length === 0 ? (
              <>
                <AppText color="textSecondary">{bg.noCheckins}</AppText>
                <Button
                  title={tx.together.move.button}
                  variant="secondary"
                  icon={<Footprints size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
                  onPress={onMoverme}
                />
              </>
            ) : (
              mios.map((c) => {
                const tipo = esTipoDeCheckin(c.activity_type) ? c.activity_type : 'other';
                const texto = [tx.together.moves[tipo], c.minutes ? tx.together.log.minutes(c.minutes) : null, formatShortDate(fromDayKey(c.day), lang)]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => m.mark.mutate({ squareId: casilla.id, checkinId: c.id }, aviso(bg.markedOk))}
                    disabled={m.mark.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={texto}
                    style={({ pressed }) => [styles.registro, { borderColor: theme.border, backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}>
                    <AppText>{texto}</AppText>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {!tablero.started_at && puedoMover && casilla.activity_id ? (
          <View style={styles.seccion}>
            <AppText variant="label" color="textSecondary" accessibilityRole="header">
              {bg.change}
            </AppText>
            <View style={styles.chips}>
              {otras.map((a) => (
                <Chip
                  key={a.id}
                  label={tx.together.activities[a.id]}
                  selected={false}
                  onPress={() => m.setSquare.mutate({ squareId: casilla.id, activityId: a.id }, aviso(bg.changedOk))}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  caja: { gap: Spacing.md, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  // En pantallas anchas el tablero no crece sin fin: las casillas cuadradas lo harían enorme.
  tablero: { gap: Spacing.xs, width: '100%', maxWidth: 480, alignSelf: 'center' },
  renglon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, flexWrap: 'wrap' },
  fila: { flexDirection: 'row', gap: Spacing.xs },
  celda: {
    flex: 1,
    aspectRatio: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
  },
  texto: { textAlign: 'center' },
  hoja: { gap: Spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  registro: { minHeight: 48, justifyContent: 'center', padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
});
