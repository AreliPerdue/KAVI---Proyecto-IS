import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ban, CirclePause, CirclePlay, DoorOpen, Flag, Flame, Footprints, HandHeart, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ModalHeader } from '@/components/modal-header';
import { BingoSection } from '@/components/together/bingo-board';
import { FilaDeAvance, metaEnTexto, nombreEnReto } from '@/components/together/challenge-parts';
import { NudgeSheet, ReactionSheet } from '@/components/together/cheer-sheets';
import { CheckinLog } from '@/components/together/checkin-log';
import { MissionCard } from '@/components/together/mission-card';
import { MoveSheet } from '@/components/together/move-sheet';
import { CheckinCounts, DayOfChallenge, StreakTiles, TodayCard, WeekBars, WeekCircles } from '@/components/together/progress-parts';
import { SharedMeter, VsBoard } from '@/components/together/shared-meter';
import { ActionRow, AppText, Button, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { usePeopleColors } from '@/hooks/use-connections';
import { useTheme } from '@/hooks/use-theme';
import {
  useBingoBoards,
  useChallengeCheckins,
  useChallenges,
  useCheckinReactions,
  useMissionSwaps,
  useMoveMutations,
  useNudges,
  usePeopleInChallenges,
  useTogetherMutations,
} from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { formatShortDate, fromDayKey, toDayKey } from '@/lib/dates';
import { palParaAnimar, quedanHoy, reaccionesPorCheckin, sigoJugando } from '@/lib/together/cheers';
import { retosDondeCuenta } from '@/lib/together/checkins';
import {
  avanceDe,
  diaDelReto,
  marcadorVs,
  medidor,
  minutosDeLaSemana,
  misRegistrosDeHoy,
  quienesJuegan,
  quienVaArriba,
  rachaJuntos,
  registrosDeCadaQuien,
  resumenDeRacha,
  semanaEnCirculos,
} from '@/lib/together/progress';
import { useAuth, useConfirm, useSnackbar } from '@/providers';
import type { ChallengeCheckin, CheckinReactionKind } from '@/types/domain';

/** Detalle de un reto (spec 14, RF-TG5 – RF-TG8, RF-TG14 – RF-TG16). */
export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const d = tx.together.detail;
  const router = useRouter();
  const confirm = useConfirm();
  const { userId } = useAuth();
  const yo = userId ?? '';
  const retos = useChallenges();
  const reto = retos.data?.find((r) => r.id === id) ?? null;
  const ids = useMemo(() => (reto ? [reto.id] : []), [reto]);
  const checkins = useChallengeCheckins(ids);
  const swaps = useMissionSwaps(reto?.game === 'mission' ? ids : []);
  const tableros = useBingoBoards(reto?.game === 'bingo' ? ids : []);
  const persona = usePeopleInChallenges();
  const colores = usePeopleColors();
  const m = useTogetherMutations();
  const movimientos = useMoveMutations();
  const showSnackbar = useSnackbar();
  const hoy = toDayKey(new Date());
  const [hoja, setHoja] = useState<{ editando: ChallengeCheckin | null } | null>(null);
  const [reaccionando, setReaccionando] = useState<{ checkinId: string; actual: CheckinReactionKind | null } | null>(null);
  const [animando, setAnimando] = useState(false);
  const idsDeCheckins = useMemo(() => (checkins.data ?? []).map((c) => c.id), [checkins.data]);
  const reacciones = useCheckinReactions(idsDeCheckins);
  const porCheckin = useMemo(() => reaccionesPorCheckin(reacciones.data ?? []), [reacciones.data]);
  const animados = useNudges(ids);

  if (retos.isError) {
    return (
      <Screen modal>
        <ModalHeader back title={tx.together.tab} />
        <ErrorState message={retos.error.message} onRetry={() => retos.refetch()} />
      </Screen>
    );
  }
  if (retos.isPending) {
    return (
      <Screen modal>
        <ModalHeader back title={tx.together.tab} />
        <LoadingState />
      </Screen>
    );
  }
  if (!reto) {
    return (
      <Screen modal>
        <ModalHeader back title={tx.together.tab} />
        <EmptyState icon={<Users size={32} strokeWidth={IconStroke} color={theme.textTertiary} />} title={d.gone} />
      </Screen>
    );
  }

  const mio = reto.participants.find((p) => p.user_id === yo);
  const pal = reto.participants.find((p) => p.user_id !== yo);
  const soyCreadora = reto.created_by === yo;
  const activo = reto.status === 'active';
  const juegan = quienesJuegan(reto);
  const lista = checkins.data ?? [];
  const racha = juegan.length === 2 ? rachaJuntos(reto, lista, hoy) : null;
  const lleno = juegan.length > 0 ? medidor(reto, lista, hoy) : null;
  const vs = juegan.length === 2 ? marcadorVs(reto, lista, hoy) : null;
  const nombre = (uid: string) => nombreEnReto(tx, persona(uid), uid === yo);
  const color = (uid: string) => colores.get(uid) ?? theme.neutralActivity;
  const ocupado = Object.values(m).some((x) => x.isPending) || movimientos.remove.isPending;
  const puedoMoverme = retosDondeCuenta([reto], yo, hoy).length > 0 && pal?.status !== 'invited';
  const juego = sigoJugando(reto, yo);
  const aQuienAnimo = palParaAnimar(reto, yo);
  const quedanAnimos = quedanHoy(animados.data ?? [], reto.id, yo, hoy);
  const p = tx.together.progress;
  const enCurso = diaDelReto(reto, hoy);
  const resumen = juegan.length > 0 ? resumenDeRacha(reto, lista, yo, hoy) : null;
  const deHoy = puedoMoverme ? misRegistrosDeHoy(reto, lista, yo, hoy) : [];
  const cuentas = registrosDeCadaQuien(reto, lista, hoy);
  const lider = quienVaArriba(vs);
  const minutos = minutosDeLaSemana(reto, lista, hoy);

  const deshacer = async (c: ChallengeCheckin) => {
    if (!(await confirm({ title: p.undo, message: p.undoConfirm, confirmLabel: p.undo, destructive: true }))) return;
    movimientos.remove.mutate(c.source_id, { onSuccess: () => showSnackbar({ message: p.undone }) });
  };

  const salir = async () => {
    if (await confirm({ title: d.leave, message: d.leaveConfirm, confirmLabel: d.leave, destructive: true })) {
      m.setStatus.mutate({ id: reto.id, status: 'left' });
    }
  };
  const terminar = async () => {
    if (await confirm({ title: d.end, message: d.endConfirm, confirmLabel: d.end, destructive: true })) m.end.mutate(reto.id);
  };
  const cancelar = async () => {
    if (await confirm({ title: d.cancel, message: d.cancelConfirm, confirmLabel: d.cancel, destructive: true })) {
      m.cancel.mutate(reto.id, { onSuccess: () => router.back() });
    }
  };
  const responder = (accept: boolean) => m.respond.mutate({ id: reto.id, accept }, { onSuccess: () => (accept ? undefined : router.back()) });

  const reglas: string[] = [tx.together.kinds[reto.kind].name];
  if (reto.mode === 'together' && reto.shared_target) {
    reglas.push(d.sharedGoal(metaEnTexto(tx, reto.unit, reto.cadence, reto.shared_target)));
  } else {
    for (const p of reto.participants) {
      if (p.target) reglas.push(d.goal(nombre(p.user_id), metaEnTexto(tx, reto.unit, reto.cadence, p.target)));
    }
  }
  if (reto.vs) reglas.push(`${tx.together.vs}: ${tx.together.vsHint}`);
  if (reto.game === 'bingo' && reto.bingo_size && reto.bingo_win) {
    const bg = tx.together.bingo;
    reglas.push(
      `${bg.title}: ${bg.sizeName(reto.bingo_size)} · ${bg.wins[reto.bingo_win]} · ${reto.bingo_shared ? bg.boards.shared : bg.boards.own}${reto.vs && !reto.bingo_shared ? ` · ${bg.vsHint}` : ''}`,
    );
  }
  if (reto.game === 'mission') reglas.push(`${tx.together.games.mission.name}: ${tx.together.games.mission.hint}`);
  reglas.push(
    d.dates(formatShortDate(fromDayKey(reto.starts_on), lang), reto.ends_on ? formatShortDate(fromDayKey(reto.ends_on), lang) : null),
  );
  if (reto.cadence === 'week') reglas.push(d.grace);
  reglas.push(tx.together.wizard.noEvidence);

  return (
    <Screen modal scroll maxWidth={720} contentStyle={styles.contenido}>
      <ModalHeader back title={reto.name} />
      {reto.description ? <AppText color="textSecondary">{reto.description}</AppText> : null}
      {enCurso && juegan.length > 0 ? <DayOfChallenge dia={enCurso} /> : null}

      {mio?.status === 'invited' && activo ? (
        <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          <AppText variant="bodyStrong">{tx.together.card.invitedBy(nombre(reto.created_by))}</AppText>
          <View style={styles.botones}>
            <Button title={d.accept} onPress={() => responder(true)} loading={m.respond.isPending} style={styles.boton} />
            <Button title={d.decline} variant="secondary" onPress={() => responder(false)} disabled={ocupado} style={styles.boton} />
          </View>
        </View>
      ) : null}

      {!activo ? <AppText color="textSecondary">{d.ended}</AppText> : null}
      {activo && pal?.status === 'invited' ? <AppText color="textSecondary">{d.pending}</AppText> : null}

      {resumen ? <StreakTiles resumen={resumen} /> : null}

      {juegan.length > 0 && activo ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {p.weekTitle}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            {juegan.map((j) => (
              <View key={j.user_id} style={styles.seccion}>
                <AppText variant="label">{nombre(j.user_id)}</AppText>
                <WeekCircles dias={semanaEnCirculos(reto, lista, j.user_id, hoy)} color={color(j.user_id)} nombre={nombre(j.user_id)} />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {deHoy.length > 0 ? (
        <TodayCard registros={deHoy} onDeshacer={(c) => void deshacer(c)} onMas={() => setHoja({ editando: null })} ocupado={ocupado} />
      ) : puedoMoverme ? (
        <Button
          title={tx.together.move.button}
          variant="secondary"
          icon={<Footprints size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
          onPress={() => setHoja({ editando: null })}
        />
      ) : null}

      {reto.game === 'mission' && puedoMoverme ? (
        <MissionCard
          reto={reto}
          retos={retos.data ?? []}
          checkins={lista}
          swaps={swaps.data ?? []}
          yo={yo}
          palId={pal?.joined_at && pal.status !== 'left' ? pal.user_id : null}
          nombre={nombre}
          hoy={hoy}
        />
      ) : null}

      {reto.game === 'bingo' && juegan.length > 0 ? (
        <BingoSection
          reto={reto}
          tableros={tableros.data ?? []}
          checkins={lista}
          yo={yo}
          palId={pal?.joined_at && pal.status !== 'declined' ? pal.user_id : null}
          nombre={nombre}
          colorDe={color}
          hoy={hoy}
          puedoJugar={puedoMoverme}
          onMoverme={() => setHoja({ editando: null })}
        />
      ) : null}

      {reto.mode === 'personal' && juegan.length > 0 ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {d.progress} · {reto.cadence === 'week' ? tx.together.card.thisWeek : tx.together.card.total}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            {juegan.map((p) => {
              const av = avanceDe(reto, lista, p.user_id, hoy);
              const hecho = tx.together.units[reto.unit](av.valor);
              return (
                <FilaDeAvance
                  key={p.user_id}
                  persona={persona(p.user_id)}
                  nombre={nombre(p.user_id)}
                  avance={av}
                  texto={av.meta ? tx.together.card.progressA11y(hecho, metaEnTexto(tx, reto.unit, reto.cadence, av.meta)) : hecho}
                  color={color(p.user_id)}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {lleno ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {tx.together.meter.title} · {reto.cadence === 'week' ? tx.together.card.thisWeek : tx.together.card.total}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <SharedMeter medidor={lleno} unit={reto.unit} nombre={nombre} colorDe={color} />
          </View>
        </View>
      ) : null}

      {vs ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {tx.together.board.title}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <VsBoard marcador={vs} yo={yo} nombre={nombre} colorDe={color} />
          </View>
        </View>
      ) : null}

      {racha ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {d.streak}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <View style={styles.renglon}>
              <Flame size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
              <AppText variant="caption" color="textSecondary" style={styles.flex}>
                {d.weeks(racha.actual)} · {d.bestStreak(racha.mejor)}
              </AppText>
            </View>
            <View style={styles.semanas}>
              {racha.semanas.slice(-8).map((s) => (
                <View key={s.semana} style={[styles.semana, { borderColor: theme.border, backgroundColor: s.estado === 'cumplida' ? theme.surfaceAlt : 'transparent' }]}>
                  <AppText variant="caption" color="textSecondary" tabular>
                    {formatShortDate(fromDayKey(s.semana), lang)}
                  </AppText>
                  <AppText variant="caption">{d.weekStates[s.estado]}</AppText>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {juegan.length > 0 ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {p.counts}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <CheckinCounts filas={cuentas} lider={lider} persona={persona} nombre={nombre} />
          </View>
        </View>
      ) : null}

      {juegan.length > 0 && activo ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {p.minutesTitle}
          </AppText>
          <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <WeekBars dias={minutos} colorDe={color} nombre={nombre} />
          </View>
        </View>
      ) : null}

      {aQuienAnimo ? (
        <View style={styles.seccion}>
          <Button
            title={tx.together.cheer.send}
            variant="secondary"
            icon={<HandHeart size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
            onPress={() => setAnimando(true)}
            disabled={quedanAnimos === 0}
          />
          {quedanAnimos === 0 ? (
            <AppText variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
              {tx.together.cheer.limit}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {juegan.length > 0 ? (
        <CheckinLog
          checkins={lista}
          yo={yo}
          persona={persona}
          hoy={hoy}
          onEditar={(c) => setHoja({ editando: c })}
          reacciones={porCheckin}
          onReaccionar={juego ? (c, actual) => setReaccionando({ checkinId: c.id, actual }) : null}
        />
      ) : null}

      <View style={styles.seccion}>
        <AppText variant="label" color="textSecondary" accessibilityRole="header">
          {d.rules}
        </AppText>
        <View style={[styles.caja, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          {reglas.map((r) => (
            <AppText key={r}>{r}</AppText>
          ))}
        </View>
      </View>

      {activo && mio && mio.status !== 'invited' && mio.status !== 'left' && mio.status !== 'declined' ? (
        <View style={styles.seccion}>
          {pal?.status === 'invited' ? null : mio.status === 'active' ? (
            <>
              <ActionRow
                icon={<CirclePause size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
                label={d.pause}
                onPress={() => m.setStatus.mutate({ id: reto.id, status: 'paused' })}
                disabled={ocupado}
              />
              <AppText variant="caption" color="textTertiary">
                {d.pauseHint}
              </AppText>
            </>
          ) : (
            <ActionRow
              icon={<CirclePlay size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
              label={d.resume}
              onPress={() => m.setStatus.mutate({ id: reto.id, status: 'active' })}
              disabled={ocupado}
            />
          )}
          {soyCreadora && pal?.status === 'invited' ? (
            <ActionRow icon={<Ban size={IconSize.action} strokeWidth={IconStroke} color={theme.danger} />} label={d.cancel} color="danger" onPress={cancelar} disabled={ocupado} />
          ) : null}
          {soyCreadora && pal?.status !== 'invited' ? (
            <ActionRow icon={<Flag size={IconSize.action} strokeWidth={IconStroke} color={theme.danger} />} label={d.end} color="danger" onPress={terminar} disabled={ocupado} />
          ) : null}
          {!soyCreadora ? (
            <ActionRow icon={<DoorOpen size={IconSize.action} strokeWidth={IconStroke} color={theme.danger} />} label={d.leave} color="danger" onPress={salir} disabled={ocupado} />
          ) : null}
        </View>
      ) : null}
      <MoveSheet visible={hoja !== null} onClose={() => setHoja(null)} retos={retos.data ?? []} editando={hoja?.editando ?? null} />
      <ReactionSheet checkinId={reaccionando?.checkinId ?? null} actual={reaccionando?.actual ?? null} onClose={() => setReaccionando(null)} />
      {aQuienAnimo ? (
        <NudgeSheet
          visible={animando}
          onClose={() => setAnimando(false)}
          challengeId={reto.id}
          palId={aQuienAnimo.user_id}
          palNombre={nombre(aQuienAnimo.user_id)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: Spacing.lg },
  seccion: { gap: Spacing.sm },
  caja: { gap: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  botones: { flexDirection: 'row', gap: Spacing.sm },
  boton: { flex: 1 },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  semanas: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  semana: { paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, borderWidth: 1, borderRadius: Radius.sm, borderCurve: 'continuous', gap: 2 },
});
