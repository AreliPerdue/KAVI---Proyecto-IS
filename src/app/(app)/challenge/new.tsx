import { addDays, addMonths, isBefore, startOfDay } from 'date-fns';
import { useRouter } from 'expo-router';
import { Check, Minus, Plus } from 'lucide-react-native';
import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ModalHeader } from '@/components/modal-header';
import { metaEnTexto } from '@/components/together/challenge-parts';
import {
  AppText,
  Avatar,
  Button,
  Chip,
  DatePickerSheet,
  EmptyState,
  FieldButton,
  IconButton,
  LoadingState,
  Screen,
  Segmented,
  SwitchRow,
  TextField,
} from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useContacts } from '@/hooks/use-connections';
import { useTheme } from '@/hooks/use-theme';
import { useTogetherMutations } from '@/hooks/use-together';
import { type Dictionary, useLanguage, useT } from '@/i18n';
import { formatShortDate, toDayKey } from '@/lib/dates';
import { useSnackbar } from '@/providers';
import type { ChallengeCadence, ChallengeKind, ChallengeMode, ChallengeUnit, NewChallengeInput } from '@/types/domain';

const TIPOS: readonly ChallengeKind[] = ['active_days', 'workouts', 'minutes', 'reps', 'custom'];
const UNIDADES: readonly ChallengeUnit[] = ['days', 'workouts', 'minutes', 'reps'];

/** Valores por omisión de cada tipo (RF-TG4: todo menos tipo, pal, meta y fechas ya viene puesto). */
const POR_TIPO: Record<ChallengeKind, { unit: ChallengeUnit; cadence: ChallengeCadence; personal: number; juntos: number }> = {
  active_days: { unit: 'days', cadence: 'week', personal: 3, juntos: 6 },
  workouts: { unit: 'workouts', cadence: 'week', personal: 3, juntos: 6 },
  minutes: { unit: 'minutes', cadence: 'week', personal: 150, juntos: 300 },
  reps: { unit: 'reps', cadence: 'total', personal: 500, juntos: 1000 },
  custom: { unit: 'days', cadence: 'week', personal: 3, juntos: 6 },
};

/** De cuánto en cuánto sube cada unidad con los botones. */
const PASO: Record<ChallengeUnit, number> = { days: 1, workouts: 1, minutes: 10, reps: 50 };

type Fin = 'none' | '2w' | '1m' | '3m' | 'custom';

function tope(unit: ChallengeUnit, cadence: ChallengeCadence, mode: ChallengeMode): number {
  // Una persona no se mueve más de 7 días por semana; los dos juntos, 14.
  if (unit === 'days' && cadence === 'week') return mode === 'together' ? 14 : 7;
  return 100000;
}

/** Crear un reto en cuatro pasos: tipo → pal → meta → fechas (spec 14, RF-TG4). */
export default function NewChallengeScreen() {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const w = tx.together.wizard;
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const contactos = useContacts();
  const { create } = useTogetherMutations();

  const [paso, setPaso] = useState(0);
  const [kind, setKind] = useState<ChallengeKind>('active_days');
  const [palId, setPalId] = useState<string | null>(null);
  const [unit, setUnit] = useState<ChallengeUnit>('days');
  const [cadence, setCadence] = useState<ChallengeCadence>('week');
  const [mode, setMode] = useState<ChallengeMode>('personal');
  const [vs, setVs] = useState(false);
  const [miMeta, setMiMeta] = useState(3);
  const [metaPal, setMetaPal] = useState(3);
  const [metaJuntos, setMetaJuntos] = useState(6);
  const [inicio, setInicio] = useState(() => startOfDay(new Date()));
  const [fin, setFin] = useState<Fin>('none');
  const [finElegido, setFinElegido] = useState(() => addMonths(startOfDay(new Date()), 1));
  const [calendario, setCalendario] = useState<'inicio' | 'fin' | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState('');

  const pals = useMemo(() => (contactos.data ?? []).filter((c) => c.kind === 'accepted'), [contactos.data]);
  const pal = pals.find((c) => c.profile.id === palId) ?? null;
  const nombrePal = pal ? pal.profile.display_name || pal.profile.username : tx.together.yourPal;
  const nombreFinal = nombre ?? w.suggested[kind];

  const elegirTipo = (k: ChallengeKind) => {
    const base = POR_TIPO[k];
    setKind(k);
    setUnit(base.unit);
    setCadence(base.cadence);
    setMiMeta(base.personal);
    setMetaPal(base.personal);
    setMetaJuntos(base.juntos);
  };

  const fechaFin: Date | null =
    fin === 'none' ? null : fin === '2w' ? addDays(inicio, 13) : fin === '1m' ? addDays(addMonths(inicio, 1), -1) : fin === '3m' ? addDays(addMonths(inicio, 3), -1) : finElegido;
  const finAntes = fechaFin !== null && isBefore(fechaFin, inicio);

  const puedeSeguir = paso === 0 ? true : paso === 1 ? !!pal : paso === 2 ? true : nombreFinal.trim().length > 0 && !finAntes;

  const enviar = () => {
    if (!pal) return;
    const juntos = mode === 'together';
    const input: NewChallengeInput = {
      name: nombreFinal.trim(),
      description: descripcion.trim() || null,
      kind,
      unit,
      cadence,
      mode,
      vs: juntos ? false : vs,
      game: 'none',
      shared_target: juntos ? metaJuntos : null,
      starts_on: toDayKey(inicio),
      ends_on: fechaFin ? toDayKey(fechaFin) : null,
      my_target: juntos ? null : miMeta,
      pal_id: pal.profile.id,
      pal_target: juntos ? null : metaPal,
    };
    create.mutate(input, {
      onSuccess: (reto) => {
        showSnackbar({ message: w.sent(nombrePal) });
        router.replace({ pathname: '/(app)/challenge/[id]', params: { id: reto.id } });
      },
      onError: (e) => showSnackbar({ message: e.message }),
    });
  };

  const tope_ = tope(unit, cadence, mode);

  return (
    <Screen modal scroll maxWidth={640} contentStyle={styles.contenido}>
      <ModalHeader title={w.title} />
      <AppText variant="caption" color="textSecondary">
        {w.stepOf(paso + 1, w.steps.length)} · {w.steps[paso]}
      </AppText>

      {paso === 0 ? (
        <View style={styles.seccion}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {tx.together.groups.challenges}
          </AppText>
          {TIPOS.map((k) => (
            <Opcion key={k} titulo={tx.together.kinds[k].name} detalle={tx.together.kinds[k].hint} elegida={kind === k} onPress={() => elegirTipo(k)} />
          ))}
          <AppText variant="label" color="textSecondary" accessibilityRole="header" style={styles.grupo}>
            {tx.together.groups.games}
          </AppText>
          {(['meter', 'mission', 'bingo'] as const).map((g) => (
            <Opcion key={g} titulo={tx.together.games[g].name} detalle={`${tx.together.soon} · ${tx.together.games[g].hint}`} elegida={false} deshabilitada />
          ))}
        </View>
      ) : null}

      {paso === 1 ? (
        <View style={styles.seccion}>
          <AppText variant="heading">{w.pickPal}</AppText>
          {contactos.isPending ? (
            <LoadingState />
          ) : pals.length === 0 ? (
            <EmptyState
              title={w.noContacts}
              action={<Button title={w.addContact} variant="secondary" onPress={() => router.push('/(app)/(tabs)/shared')} />}
            />
          ) : (
            pals.map((c) => (
              <Opcion
                key={c.profile.id}
                titulo={c.profile.display_name || c.profile.username}
                detalle={`@${c.profile.username}`}
                elegida={palId === c.profile.id}
                onPress={() => setPalId(c.profile.id)}
                icono={<Avatar profile={c.profile} size={36} />}
              />
            ))
          )}
        </View>
      ) : null}

      {paso === 2 ? (
        <View style={styles.seccion}>
          {kind === 'custom' ? (
            <>
              <AppText variant="label" color="textSecondary">
                {w.unit}
              </AppText>
              <View style={styles.chips}>
                {UNIDADES.map((u) => (
                  <Chip key={u} label={tx.together.unitNames[u]} selected={unit === u} onPress={() => setUnit(u)} />
                ))}
              </View>
            </>
          ) : null}
          <AppText variant="label" color="textSecondary">
            {w.cadence}
          </AppText>
          <Segmented
            fullWidth
            options={[{ value: 'week', label: tx.together.cadenceNames.week }, { value: 'total', label: tx.together.cadenceNames.total }]}
            value={cadence}
            onChange={setCadence}
          />
          <AppText variant="label" color="textSecondary">
            {w.mode}
          </AppText>
          <Segmented
            fullWidth
            options={[{ value: 'personal', label: tx.together.modes.personal.name }, { value: 'together', label: tx.together.modes.together.name }]}
            value={mode}
            onChange={setMode}
          />
          <AppText variant="caption" color="textSecondary">
            {tx.together.modes[mode].hint}
          </AppText>
          {mode === 'personal' ? (
            <>
              <Contador tx={tx} etiqueta={w.myGoal} valor={miMeta} onCambio={setMiMeta} paso={PASO[unit]} max={tope_} texto={metaEnTexto(tx, unit, cadence, miMeta)} />
              <Contador tx={tx} etiqueta={w.palGoal(nombrePal)} valor={metaPal} onCambio={setMetaPal} paso={PASO[unit]} max={tope_} texto={metaEnTexto(tx, unit, cadence, metaPal)} />
              <SwitchRow label={tx.together.vs} hint={tx.together.vsHint} value={vs} onValueChange={setVs} />
            </>
          ) : (
            <Contador tx={tx} etiqueta={w.sharedGoal} valor={metaJuntos} onCambio={setMetaJuntos} paso={PASO[unit]} max={tope_} texto={metaEnTexto(tx, unit, cadence, metaJuntos)} />
          )}
        </View>
      ) : null}

      {paso === 3 ? (
        <View style={styles.seccion}>
          <TextField label={w.name} value={nombreFinal} onChangeText={setNombre} maxLength={80} />
          <TextField label={w.description} value={descripcion} onChangeText={setDescripcion} maxLength={500} multiline />
          <FieldButton label={w.starts} value={formatShortDate(inicio, lang)} onPress={() => setCalendario('inicio')} />
          <AppText variant="label" color="textSecondary">
            {w.ends}
          </AppText>
          <View style={styles.chips}>
            {(
              [
                ['none', w.noEnd],
                ['2w', w.twoWeeks],
                ['1m', w.oneMonth],
                ['3m', w.threeMonths],
              ] as const
            ).map(([valor, etiqueta]) => (
              <Chip key={valor} label={etiqueta} selected={fin === valor} onPress={() => setFin(valor)} />
            ))}
            <Chip
              label={fin === 'custom' ? formatShortDate(finElegido, lang) : w.pickDate}
              selected={fin === 'custom'}
              onPress={() => setCalendario('fin')}
            />
          </View>
          <View style={[styles.resumen, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="label" color="textSecondary">
              {w.summary}
            </AppText>
            <AppText variant="bodyStrong">{nombreFinal}</AppText>
            <AppText>
              {tx.together.kinds[kind].name} · {tx.together.modes[mode].name}
              {mode === 'personal' && vs ? ` · ${tx.together.vs}` : ''}
            </AppText>
            {mode === 'personal' ? (
              <>
                <AppText color="textSecondary">{tx.together.detail.goal(tx.together.you, metaEnTexto(tx, unit, cadence, miMeta))}</AppText>
                <AppText color="textSecondary">{tx.together.detail.goal(nombrePal, metaEnTexto(tx, unit, cadence, metaPal))}</AppText>
              </>
            ) : (
              <AppText color="textSecondary">{tx.together.detail.sharedGoal(metaEnTexto(tx, unit, cadence, metaJuntos))}</AppText>
            )}
            <AppText color="textSecondary">
              {tx.together.detail.dates(formatShortDate(inicio, lang), fechaFin ? formatShortDate(fechaFin, lang) : null)}
            </AppText>
            <AppText variant="caption" color="textTertiary">
              {w.noEvidence}
            </AppText>
          </View>
        </View>
      ) : null}

      <View style={styles.navegacion}>
        {paso > 0 ? <Button title={w.back} variant="secondary" onPress={() => setPaso(paso - 1)} style={styles.flex} /> : null}
        {paso < 3 ? (
          <Button title={w.next} onPress={() => setPaso(paso + 1)} disabled={!puedeSeguir} style={styles.flex} />
        ) : (
          <Button title={w.send} onPress={enviar} loading={create.isPending} disabled={!puedeSeguir} style={styles.flex} />
        )}
      </View>

      <DatePickerSheet
        visible={calendario !== null}
        value={calendario === 'fin' ? finElegido : inicio}
        title={calendario === 'fin' ? w.ends : w.starts}
        onClose={() => setCalendario(null)}
        onSelect={(fecha) => {
          if (calendario === 'fin') {
            setFinElegido(startOfDay(fecha));
            setFin('custom');
          } else {
            setInicio(startOfDay(fecha));
          }
          setCalendario(null);
        }}
      />
    </Screen>
  );
}

/** Una opción que se elige tocando (tipo de reto o pal), con su palomita. */
function Opcion({
  titulo,
  detalle,
  elegida,
  onPress,
  deshabilitada = false,
  icono,
}: {
  titulo: string;
  detalle: string;
  elegida: boolean;
  onPress?: () => void;
  deshabilitada?: boolean;
  icono?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida, disabled: deshabilitada }}
      accessibilityLabel={`${titulo}. ${detalle}`}
      disabled={deshabilitada}
      onPress={onPress}
      style={({ pressed }) => [
        styles.opcion,
        { borderColor: elegida ? theme.ink : theme.border, backgroundColor: pressed ? theme.surfaceAlt : theme.surface },
        elegida ? styles.opcionElegida : null,
        deshabilitada ? styles.deshabilitada : null,
      ]}>
      {icono}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{titulo}</AppText>
        <AppText variant="caption" color="textSecondary">
          {detalle}
        </AppText>
      </View>
      {elegida ? <Check size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} /> : null}
    </Pressable>
  );
}

/** Meta con botones de menos y más, en pasos de la unidad. */
function Contador({
  tx,
  etiqueta,
  valor,
  onCambio,
  paso,
  max,
  texto,
}: {
  tx: Dictionary;
  etiqueta: string;
  valor: number;
  onCambio: (n: number) => void;
  paso: number;
  max: number;
  texto: string;
}) {
  const theme = useTheme();
  const w = tx.together.wizard;
  return (
    <View style={[styles.contador, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.flex}>
        <AppText variant="label" color="textSecondary">
          {etiqueta}
        </AppText>
        <AppText variant="bodyStrong" tabular accessibilityLiveRegion="polite">
          {texto}
        </AppText>
      </View>
      <IconButton label={`${w.less}: ${etiqueta}`} onPress={() => onCambio(Math.max(paso, valor - paso))} disabled={valor <= paso}>
        <Minus size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
      </IconButton>
      <IconButton label={`${w.more}: ${etiqueta}`} onPress={() => onCambio(Math.min(max, valor + paso))} disabled={valor >= max}>
        <Plus size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: Spacing.lg },
  seccion: { gap: Spacing.sm },
  grupo: { marginTop: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 56, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  opcionElegida: { borderWidth: 2, padding: Spacing.md - 1 },
  deshabilitada: { opacity: 0.5 },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  resumen: { gap: Spacing.xs, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  navegacion: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
