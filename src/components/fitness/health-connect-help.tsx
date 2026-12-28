import { ChevronDown, ChevronUp, CircleHelp, Footprints } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useOpenHealthSettings } from '@/hooks/use-health';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/**
 * Ayuda para que los pasos lleguen a Health Connect (spec 11, RF-H9). Android no deja que KAVI prenda el permiso de
 * otra app, así que KAVI lo detecta y lo explica: si no llega ningún paso (`faltan`), la tarjeta aparece sola y
 * abierta con lo que falta; si sí llegan, queda una fila discreta por si los números no cuadran.
 */
export function HealthConnectHelp({ faltan }: { faltan: boolean }) {
  const theme = useTheme();
  const h = useT().fitness.activity.help;
  const abrirAjustes = useOpenHealthSettings();
  const [abierta, setAbierta] = useState(false);
  const visible = faltan || abierta;
  // Si faltan, KAVI ya puede leer: lo que falta es lo de la otra app y la prioridad.
  const pasos = faltan ? [h.steps[0], h.steps[2]] : h.steps;

  return (
    <View style={[styles.tarjeta, { backgroundColor: faltan ? theme.surfaceAlt : 'transparent', borderColor: theme.border }]}>
      {faltan ? (
        <View style={styles.encabezado}>
          <Footprints size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
          <AppText variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
            {h.missingTitle}
          </AppText>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: abierta }}
          onPress={() => setAbierta((v) => !v)}
          hitSlop={8}
          style={({ pressed }) => [styles.encabezado, styles.fila, pressed ? styles.presionado : null]}>
          <CircleHelp size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
          <AppText variant="label" color="textSecondary" style={styles.flex}>
            {h.title}
          </AppText>
          {abierta ? (
            <ChevronUp size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
          ) : (
            <ChevronDown size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
          )}
        </Pressable>
      )}
      {visible ? (
        <View style={styles.cuerpo}>
          <AppText color="textSecondary">{faltan ? h.missingIntro : h.intro}</AppText>
          {pasos.map((texto, i) => (
            <View key={texto} style={styles.paso} accessible accessibilityLabel={h.stepA11y(i + 1, texto)}>
              <View style={[styles.numero, { backgroundColor: theme.ink }]}>
                <AppText variant="caption" style={{ color: theme.onInk }} tabular>
                  {i + 1}
                </AppText>
              </View>
              <AppText style={styles.flex}>{texto}</AppText>
            </View>
          ))}
          <AppText variant="caption" color="textTertiary">
            {h.account}
          </AppText>
          <Button title={h.open} variant={faltan ? 'primary' : 'secondary'} onPress={() => void abrirAjustes()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.lg, borderCurve: 'continuous', borderWidth: 1 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  fila: { minHeight: 44 },
  presionado: { opacity: 0.85 },
  flex: { flex: 1 },
  cuerpo: { gap: Spacing.sm },
  paso: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  numero: { width: 24, height: 24, borderRadius: Radius.full, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
