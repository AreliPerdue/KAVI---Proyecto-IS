import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { type AjusteDeVision, severidadDe } from '@/lib/color-vision-pref';
import { type Paleta, paresMasParecidos } from '@/lib/color-vision-sim';

/** Cuántos pares se preguntan: los más parecidos para esa visión, que son los que pueden confundirse. */
export const PARES_DE_LA_PRUEBA = 6;

const clave = (a: string, b: string) => [a, b].sort().join('|');

/**
 * Prueba rápida "¿Los distingues?" (spec 05, RF-T14; T388): dos colores lado a lado, sin nombre ni icono, del par más
 * parecido al menos. "Se ven iguales" los guarda como parecidos y KAVI los separa (la paleta cambia sola); "Se
 * distinguen" pasa al siguiente.
 */
export function ColorVisionTest({ ajuste, paleta, onParecidos }: { ajuste: AjusteDeVision; paleta: Paleta; onParecidos: (par: [string, string]) => void }) {
  const theme = useTheme();
  const v = useT().profile.colorVision;
  const [distintos, setDistintos] = useState<string[]>([]);
  const [empezada, setEmpezada] = useState(false);
  const marcados = new Set(ajuste.parecidos.map(([a, b]) => clave(a, b)));
  const pendientes = paresMasParecidos(paleta, ajuste.tipo, severidadDe(ajuste), ajuste.claridad)
    .slice(0, PARES_DE_LA_PRUEBA)
    .map(([x, y]) => [paleta[x], paleta[y]] as [string, string])
    .filter(([a, b]) => !distintos.includes(clave(a, b)) && !marcados.has(clave(a, b)));
  const par = pendientes[0];

  if (!empezada) {
    return (
      <View style={styles.caja}>
        <AppText variant="body" color="textSecondary">
          {v.testHint}
        </AppText>
        <Button title={v.testStart} variant="secondary" onPress={() => setEmpezada(true)} />
      </View>
    );
  }
  if (!par) {
    return (
      <View style={styles.caja}>
        <AppText variant="bodyStrong">{v.testDone}</AppText>
        <Button
          title={v.testAgain}
          variant="ghost"
          onPress={() => {
            setDistintos([]);
            setEmpezada(true);
          }}
        />
      </View>
    );
  }
  return (
    <View style={styles.caja}>
      <AppText variant="label" color="textSecondary">
        {v.testProgress(PARES_DE_LA_PRUEBA - pendientes.length + 1, PARES_DE_LA_PRUEBA)}
      </AppText>
      <View style={styles.colores} accessible accessibilityLabel={v.testA11y}>
        <View style={[styles.color, { backgroundColor: par[0], borderColor: theme.border }]} />
        <View style={[styles.color, { backgroundColor: par[1], borderColor: theme.border }]} />
      </View>
      <View style={styles.botones}>
        <Button title={v.testSame} variant="secondary" style={styles.flex} onPress={() => onParecidos(par)} />
        <Button title={v.testDifferent} style={styles.flex} onPress={() => setDistintos((d) => [...d, clave(par[0], par[1])])} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: Spacing.md, padding: Spacing.md },
  colores: { flexDirection: 'row', gap: Spacing.md },
  color: { flex: 1, height: 96, borderRadius: Radius.lg, borderCurve: 'continuous', borderWidth: 1 },
  botones: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
