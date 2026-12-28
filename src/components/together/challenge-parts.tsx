import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, IconButton } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Persona } from '@/hooks/use-together';
import type { Dictionary } from '@/i18n';
import type { Avance } from '@/lib/together/progress';
import type { ChallengeUnit, ChallengeWithPeople } from '@/types/domain';

/** "3 días por semana", "600 min en total" (spec 14, RF-TG6). */
export function metaEnTexto(tx: Dictionary, unit: ChallengeUnit, cadence: ChallengeWithPeople['cadence'], meta: number): string {
  return `${tx.together.units[unit](meta)} ${tx.together.cadence[cadence]}`;
}

/** Nombre que se muestra de alguien del reto: "Tú" para mí y "Tu pal" si ya no es contacto. */
export function nombreEnReto(tx: Dictionary, persona: Persona, soyYo: boolean): string {
  if (soyYo) return tx.together.you;
  return persona.nombre || tx.together.yourPal;
}

/** Barra de avance: color de la persona sobre el fondo alterno. Solo dibuja; el texto va aparte. */
export function Barra({ fraccion, color }: { fraccion: number; color: string }) {
  const theme = useTheme();
  const ancho = `${Math.round(Math.max(0, Math.min(1, fraccion)) * 100)}%` as const;
  return (
    <View style={[styles.pista, { backgroundColor: theme.surfaceAlt }]} accessible={false}>
      <View style={[styles.relleno, { width: ancho, backgroundColor: color }]} />
    </View>
  );
}

/** Una fila de avance personal: avatar, nombre, "2 de 3 días" y su barra. */
export function FilaDeAvance({
  persona,
  nombre,
  avance,
  texto,
  color,
}: {
  persona: Persona;
  nombre: string;
  avance: Avance;
  /** Lo hecho contra la meta en palabras, para el lector de pantalla ("2 de 3 días"). */
  texto: string;
  color: string;
}) {
  const valor = avance.meta ? `${avance.valor} / ${avance.meta}` : String(avance.valor);
  return (
    <View style={styles.fila} accessible accessibilityLabel={`${nombre}: ${texto}`}>
      <Avatar profile={{ username: persona.username ?? nombre, display_name: nombre, avatar_url: persona.avatar_url }} size={32} />
      <View style={styles.columna}>
        <View style={styles.renglon}>
          <AppText variant="label" numberOfLines={1} style={styles.nombre}>
            {nombre}
          </AppText>
          <AppText variant="caption" color="textSecondary" tabular>
            {valor}
          </AppText>
        </View>
        <Barra fraccion={avance.fraccion ?? 0} color={color} />
      </View>
    </View>
  );
}

/** Un número con botones de menos y más, en pasos (metas del reto, minutos de un "Me moví"). */
export function Contador({
  tx,
  etiqueta,
  valor,
  onCambio,
  paso,
  max,
  min = paso,
  texto,
}: {
  tx: Dictionary;
  etiqueta: string;
  valor: number;
  onCambio: (n: number) => void;
  paso: number;
  max: number;
  min?: number;
  texto: string;
}) {
  const theme = useTheme();
  const w = tx.together.wizard;
  return (
    <View style={[styles.contador, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.columna}>
        <AppText variant="label" color="textSecondary">
          {etiqueta}
        </AppText>
        <AppText variant="bodyStrong" tabular accessibilityLiveRegion="polite">
          {texto}
        </AppText>
      </View>
      <IconButton label={`${w.less}: ${etiqueta}`} onPress={() => onCambio(Math.max(min, valor - paso))} disabled={valor <= min}>
        <Minus size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
      </IconButton>
      <IconButton label={`${w.more}: ${etiqueta}`} onPress={() => onCambio(Math.min(max, valor + paso))} disabled={valor >= max}>
        <Plus size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  pista: { height: 8, borderRadius: Radius.full, borderCurve: 'continuous', overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: Radius.full, borderCurve: 'continuous' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  columna: { flex: 1, gap: Spacing.xs },
  renglon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  nombre: { flexShrink: 1 },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
});
