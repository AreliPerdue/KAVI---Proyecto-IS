import { Check, Eye } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Segmented, SettingsGroup, SettingsRow, ThemeIcon, Toggle } from '@/components/ui';
import { DIMENSIONS } from '@/constants/dimensions';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useColorVision, useSaveColorVision } from '@/hooks/use-color-vision';
import { useDimensionPalette, useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';
import { textOn } from '@/lib/color';
import type { AjusteDeVision } from '@/lib/color-vision-pref';
import { INTENSIDADES_DE_VISION, TIPOS_DE_VISION } from '@/lib/color-vision-sim';
import { dimensionName } from '@/lib/theme-name';

import { ColorVisionTest } from './color-vision-test';

/**
 * Colores para daltonismo (spec 05, RF-T12 – RF-T13; T387): encenderlo, el tipo (con lo que significa en palabras de
 * todos los días) y la intensidad, con la vista previa de las 7 dimensiones como se pintarán. Se guarda en la cuenta.
 */
export function ColorVisionSettings() {
  const theme = useTheme();
  const v = useT().profile.colorVision;
  const idioma = useLanguage();
  const ajuste = useColorVision();
  const guardar = useSaveColorVision();
  const paleta = useDimensionPalette();
  const cambiar = (cambio: Partial<AjusteDeVision>) => guardar.mutate({ ...ajuste, ...cambio });
  return (
    <View style={styles.cuerpo}>
      <SettingsGroup footer={v.privacy}>
        <SettingsRow
          icon={<Eye size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={v.on}
          hint={v.onHint}
          right={<Toggle label={v.on} value={ajuste.activo} onValueChange={(activo) => cambiar({ activo })} />} />
      </SettingsGroup>
      {ajuste.activo ? (
        <>
          <SettingsGroup title={v.type}>
            <View style={styles.tipos} accessibilityRole="radiogroup" accessibilityLabel={v.type}>
              {TIPOS_DE_VISION.map((t) => {
                const elegido = ajuste.tipo === t;
                return (
                  <Pressable
                    key={t}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: elegido }}
                    accessibilityLabel={`${v.types[t].title}. ${v.types[t].hint}`}
                    onPress={() => cambiar({ tipo: t, parecidos: [], propios: {} })}
                    style={({ pressed }) => [styles.tipo, { borderColor: elegido ? theme.ink : theme.border, backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}>
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">{v.types[t].title}</AppText>
                      <AppText variant="label" color="textSecondary">
                        {v.types[t].hint}
                      </AppText>
                    </View>
                    {elegido ? <Check size={IconSize.action} strokeWidth={IconStroke} color={theme.ink} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </SettingsGroup>
          {ajuste.tipo !== 'unknown' && ajuste.tipo !== 'mono' ? (
            <SettingsGroup title={v.intensity} footer={v.intensityHint}>
              <View style={styles.relleno}>
                <Segmented
                  fullWidth
                  label={v.intensity}
                  options={INTENSIDADES_DE_VISION.map((i) => ({ value: i, label: v.intensities[i] }))}
                  value={ajuste.intensidad}
                  onChange={(intensidad) => cambiar({ intensidad, parecidos: [], propios: {} })}
                />
              </View>
            </SettingsGroup>
          ) : null}
          <SettingsGroup title={v.preview} footer={v.previewHint}>
            <View style={styles.muestras} accessibilityLabel={v.preview}>
              {DIMENSIONS.map((d) => {
                const color = paleta?.[d.key] ?? d.colorblind;
                return (
                  <View key={d.key} style={[styles.muestra, { backgroundColor: color }]}>
                    <ThemeIcon name={d.icon} color={textOn(color)} size={IconSize.inline} />
                    <AppText variant="label" style={{ color: textOn(color) }} numberOfLines={1}>
                      {dimensionName(d.key, idioma)}
                    </AppText>
                  </View>
                );
              })}
            </View>
          </SettingsGroup>
          {paleta ? (
            <SettingsGroup title={v.test}>
              <ColorVisionTest ajuste={ajuste} paleta={paleta} onParecidos={(par) => cambiar({ parecidos: [...ajuste.parecidos, par] })} />
            </SettingsGroup>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: Spacing.lg },
  tipos: { gap: Spacing.sm, padding: Spacing.md },
  tipo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous', minHeight: 56 },
  flex: { flex: 1, gap: 2 },
  relleno: { padding: Spacing.md },
  muestras: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.md },
  muestra: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderCurve: 'continuous' },
});
