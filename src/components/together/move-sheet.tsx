import { addDays } from 'date-fns';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Contador } from '@/components/together/challenge-parts';
import { ActionRow, AppText, Button, Chip, Segmented, Sheet, TextField } from '@/components/ui';
import { ICONO_DE_MOVIMIENTO, MOVIMIENTOS, esTipoDeCheckin, type Movimiento } from '@/constants/together-moves';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMoveMutations } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { toDayKey } from '@/lib/dates';
import { retosDondeCuenta } from '@/lib/together/checkins';
import { useAuth, useConfirm, useSnackbar } from '@/providers';
import type { ChallengeCheckin, ChallengeWithPeople } from '@/types/domain';

const PASO_MIN = 5;
const MAX_MIN = 600;
const PASO_REPS = 10;
const MAX_REPS = 5000;

/**
 * "Me moví" (spec 14, RF-TG10): registrar a mano lo que no pasó por el Gym Tracker, o corregir un registro hasta el
 * día siguiente (RF-TG13). Con `editando` corrige ese registro en todos los retos donde contó; si viene de un
 * entreno de KAVI solo deja cambiar la nota, porque los minutos salen de la sesión.
 */
export function MoveSheet({
  visible,
  onClose,
  retos,
  editando = null,
}: {
  visible: boolean;
  onClose: () => void;
  retos: readonly ChallengeWithPeople[];
  editando?: ChallengeCheckin | null;
}) {
  return visible ? <Formulario key={editando?.id ?? 'nuevo'} onClose={onClose} retos={retos} editando={editando} /> : null;
}

function Formulario({ onClose, retos, editando }: { onClose: () => void; retos: readonly ChallengeWithPeople[]; editando: ChallengeCheckin | null }) {
  const theme = useTheme();
  const tx = useT();
  const mv = tx.together.move;
  const { userId } = useAuth();
  const confirm = useConfirm();
  const showSnackbar = useSnackbar();
  const m = useMoveMutations();
  const yo = userId ?? '';

  const hoy = toDayKey(new Date());
  const ayer = toDayKey(addDays(new Date(), -1));
  // Lo que llegó solo (KAVI o Health Connect) solo admite nota: los minutos salen del entreno (RF-TG9a).
  const deEntreno = editando?.source === 'kavi' || editando?.source === 'health';
  const [tipo, setTipo] = useState<Movimiento>(editando && esTipoDeCheckin(editando.activity_type) && editando.activity_type !== 'gym' ? editando.activity_type : 'walk');
  const [minutos, setMinutos] = useState(editando?.minutes ?? 30);
  const [reps, setReps] = useState(editando?.reps ?? 50);
  const [dia, setDia] = useState<'today' | 'yesterday'>(editando?.day === ayer ? 'yesterday' : 'today');
  const [nota, setNota] = useState(editando?.note ?? '');

  const day = editando?.day ?? (dia === 'today' ? hoy : ayer);
  const cuentan = retosDondeCuenta(retos, yo, day);
  const sumaReps = editando ? editando.reps !== null && !deEntreno : cuentan.some((r) => r.unit === 'reps');
  const ocupado = m.register.isPending || m.update.isPending || m.remove.isPending;

  const guardar = () => {
    const alTerminar = (mensaje: string) => ({
      onSuccess: () => {
        showSnackbar({ message: mensaje });
        onClose();
      },
      onError: (e: Error) => showSnackbar({ message: e.message }),
    });
    if (editando) {
      m.update.mutate({ sourceId: editando.source_id, cambios: { tipo, minutos, reps: sumaReps ? reps : null, nota } }, alTerminar(mv.updated));
    } else {
      m.register.mutate({ retos, movimiento: { tipo, minutos, reps: sumaReps ? reps : null, nota, day } }, alTerminar(mv.saved));
    }
  };

  const borrar = async () => {
    if (!editando) return;
    if (!(await confirm({ title: mv.delete, message: mv.deleteConfirm, confirmLabel: mv.delete, destructive: true }))) return;
    m.remove.mutate(editando.source_id, {
      onSuccess: () => {
        showSnackbar({ message: mv.deleted });
        onClose();
      },
      onError: (e) => showSnackbar({ message: e.message }),
    });
  };

  return (
    <Sheet visible onClose={onClose} title={editando ? mv.editTitle : mv.title}>
      <View style={styles.contenido}>
        <AppText color="textSecondary">{editando?.source === 'health' ? mv.fromHealthHint : deEntreno ? mv.fromKaviHint : mv.hint}</AppText>

        {deEntreno ? null : (
          <>
            <View style={styles.seccion}>
              <AppText variant="label" color="textSecondary" accessibilityRole="header">
                {mv.type}
              </AppText>
              <View style={styles.chips}>
                {MOVIMIENTOS.map((t) => {
                  const Icono = ICONO_DE_MOVIMIENTO[t];
                  const elegido = tipo === t;
                  return (
                    <Chip
                      key={t}
                      label={tx.together.moves[t]}
                      selected={elegido}
                      onPress={() => setTipo(t)}
                      icon={<Icono size={IconSize.inline} strokeWidth={IconStroke} color={elegido ? theme.onInk : theme.text} />}
                    />
                  );
                })}
              </View>
            </View>
            <Contador
              tx={tx}
              etiqueta={mv.minutes}
              valor={minutos}
              onCambio={setMinutos}
              paso={PASO_MIN}
              max={MAX_MIN}
              texto={tx.together.log.minutes(minutos)}
            />
            {sumaReps ? (
              <Contador tx={tx} etiqueta={mv.reps} valor={reps} onCambio={setReps} paso={PASO_REPS} max={MAX_REPS} texto={tx.together.log.reps(reps)} />
            ) : null}
            {editando ? null : (
              <View style={styles.seccion}>
                <AppText variant="label" color="textSecondary" accessibilityRole="header">
                  {mv.day}
                </AppText>
                <Segmented
                  fullWidth
                  label={mv.day}
                  value={dia}
                  onChange={setDia}
                  options={[
                    { value: 'today', label: mv.today },
                    { value: 'yesterday', label: mv.yesterday },
                  ]}
                />
              </View>
            )}
          </>
        )}

        <TextField label={mv.note} placeholder={mv.notePlaceholder} value={nota} onChangeText={setNota} maxLength={280} multiline />

        {editando ? null : (
          <AppText variant="caption" color={cuentan.length > 0 ? 'textSecondary' : 'today'} accessibilityLiveRegion="polite">
            {cuentan.length > 0 ? mv.countsIn(cuentan.length) : mv.noChallenges}
          </AppText>
        )}
        <Button title={mv.save} onPress={guardar} loading={m.register.isPending || m.update.isPending} disabled={ocupado || (!editando && cuentan.length === 0)} />
        {editando && !deEntreno ? (
          <ActionRow
            icon={<Trash2 size={IconSize.action} strokeWidth={IconStroke} color={theme.danger} />}
            label={mv.delete}
            color="danger"
            onPress={borrar}
            disabled={ocupado}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: Spacing.lg },
  seccion: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
