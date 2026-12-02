import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ColorSwatch, Sheet, TextField } from '@/components/ui';
import type { Dimension } from '@/constants/dimensions';
import { Spacing } from '@/constants/theme';
import { useLanguage, useT } from '@/i18n';
import { normalizarHex } from '@/lib/color';
import { type AjusteDeVision, severidadDe } from '@/lib/color-vision-pref';
import { type Paleta, porDistincion } from '@/lib/color-vision-sim';
import { dimensionName } from '@/lib/theme-name';

/**
 * El color de una dimensión a mano (spec 05, RF-T15; T389): los colores seguros, del que mejor se distingue de las
 * otras seis con tu forma de ver al que peor, o uno en HEX. "Usar el de mi tipo" quita el elegido a mano.
 */
export function DimensionColorSheet({
  dimension,
  ajuste,
  paleta,
  onClose,
  onElegir,
}: {
  dimension: Dimension | null;
  ajuste: AjusteDeVision;
  paleta: Paleta;
  onClose: () => void;
  /** `null`: volver al color de su tipo e intensidad. */
  onElegir: (hex: string | null) => void;
}) {
  const v = useT().profile.colorVision;
  const idioma = useLanguage();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState(false);
  if (!dimension) return null;
  const otros = Object.entries(paleta)
    .filter(([k]) => k !== dimension)
    .map(([, c]) => c);
  const { colores, bien } = porDistincion(otros, ajuste.tipo, severidadDe(ajuste), ajuste.claridad);
  const actual = paleta[dimension];
  const usarHex = () => {
    const hex = normalizarHex(texto);
    if (!hex) return setError(true);
    onElegir(hex);
  };
  const muestras = (lista: string[]) => (
    <View style={styles.muestras}>
      {lista.map((c) => (
        <ColorSwatch key={c} hex={c} label={c} selected={c === actual} onPress={() => onElegir(c)} size={40} />
      ))}
    </View>
  );
  return (
    <Sheet visible onClose={onClose} title={v.manualTitle(dimensionName(dimension, idioma))}>
      <View style={styles.cuerpo}>
        <AppText variant="label" color="textSecondary">
          {v.manualBest}
        </AppText>
        {muestras(colores.slice(0, Math.max(bien, 6)))}
        <AppText variant="label" color="textSecondary">
          {v.manualOthers}
        </AppText>
        {muestras(colores.slice(Math.max(bien, 6)))}
        <TextField
          label={v.manualHex}
          value={texto}
          onChangeText={(t) => {
            setTexto(t);
            setError(false);
          }}
          onSubmitEditing={usarHex}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          error={error ? v.manualHexInvalid : undefined}
        />
        <Button title={v.manualUseHex} variant="secondary" onPress={usarHex} disabled={!texto.trim()} />
        {ajuste.propios[dimension] ? <Button title={v.manualReset} variant="ghost" onPress={() => onElegir(null)} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: Spacing.md },
  muestras: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
