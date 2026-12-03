import { Check, Eye, Grid3x3 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Segmented, SettingsGroup, SettingsRow, ThemeIcon, Toggle } from '@/components/ui';
import { type Dimension, DIMENSIONS } from '@/constants/dimensions';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useColorVision, useSaveColorVision } from '@/hooks/use-color-vision';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';
import { textOn } from '@/lib/color';
import { type AjusteDeVision, ajusteValido, paletaDe } from '@/lib/color-vision-pref';
import { INTENSIDADES_DE_VISION, TIPOS_DE_VISION } from '@/lib/color-vision-sim';
import { dimensionName } from '@/lib/theme-name';

import { ColorVisionTest } from './color-vision-test';
import { DimensionTexture } from '@/components/calendar/dimension-texture';
import { DimensionColorSheet } from './dimension-color-sheet';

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
  // La paleta del ajuste que se está editando (la misma que reparte el proveedor a la app).
  const clave = JSON.stringify(ajuste);
  const paleta = useMemo(() => paletaDe(ajusteValido(JSON.parse(clave))), [clave]);
  const cambiar = (cambio: Partial<AjusteDeVision>) => guardar.mutate({ ...ajuste, ...cambio });
  // La dimensión cuyo color se elige a mano (T389).
  const [eligiendo, setEligiendo] = useState<Dimension | null>(null);
  const hayAjustes = ajuste.claridad > 0 || ajuste.parecidos.length > 0 || Object.keys(ajuste.propios).length > 0;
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
                    {ajuste.texturas ? <DimensionTexture dimension={d.key} color={textOn(color)} opacidad={0.3} /> : null}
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
          {/* Texturas en los bloques (RF-T17; T390): además del color y el icono. */}
          <SettingsGroup footer={v.texturesHint}>
            <SettingsRow
              icon={<Grid3x3 size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
              label={v.textures}
              right={<Toggle label={v.textures} value={ajuste.texturas} onValueChange={(texturas) => cambiar({ texturas })} />}
            />
          </SettingsGroup>
          {/* Separar por claridad (RF-T16; T389): más diferencia entre claros y oscuros. */}
          <SettingsGroup title={v.lightness} footer={v.lightnessHint}>
            <View style={styles.relleno}>
              <Segmented
                fullWidth
                label={v.lightness}
                options={[0, 1, 2].map((n) => ({ value: String(n) as '0' | '1' | '2', label: v.lightnessLevels[n] }))}
                value={String(ajuste.claridad) as '0' | '1' | '2'}
                onChange={(n) => cambiar({ claridad: Number(n) })}
              />
            </View>
          </SettingsGroup>
          {/* El color de cada dimensión a mano (RF-T15; T389). */}
          <SettingsGroup title={v.manual} footer={v.manualHint}>
            {DIMENSIONS.map((d) => {
              const color = paleta?.[d.key] ?? d.colorblind;
              return (
                <SettingsRow
                  key={d.key}
                  icon={<View style={[styles.punto, { backgroundColor: color }]} />}
                  label={dimensionName(d.key, idioma)}
                  hint={ajuste.propios[d.key] ? v.manualChosen : undefined}
                  onPress={() => setEligiendo(d.key)}
                />
              );
            })}
          </SettingsGroup>
          {hayAjustes ? <Button title={v.reset} variant="ghost" onPress={() => cambiar({ claridad: 0, parecidos: [], propios: {} })} /> : null}
          {paleta ? (
            <DimensionColorSheet
              dimension={eligiendo}
              ajuste={ajuste}
              paleta={paleta}
              onClose={() => setEligiendo(null)}
              onElegir={(hex) => {
                const dimension = eligiendo;
                setEligiendo(null);
                if (!dimension) return;
                const { [dimension]: _quitado, ...resto } = ajuste.propios;
                cambiar({ propios: hex ? { ...ajuste.propios, [dimension]: hex } : resto });
              }}
            />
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
  punto: { width: 20, height: 20, borderRadius: 10 },
  muestra: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderCurve: 'continuous' },
});
