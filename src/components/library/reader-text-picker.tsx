import { AArrowDown, AArrowUp } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Chip, IconButton, Segmented } from '@/components/ui';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { ALINEACIONES_DE_LECTURA, INTERLINEADOS, LETRAS_DE_LECTURA, MARGENES, otroTamano, TAMANO_MAX, TAMANO_MIN } from '@/lib/library/reader-text';
import { usePreferencesStore } from '@/store/preferences-store';

/**
 * Tamaño y letra del texto (spec 13c, RF-BH2 – RF-BH3; T288), en la hoja "Lectura". Uno para todos los
 * libros, en el dispositivo; el libro se ve cambiar detrás de la hoja. En un PDF solo el tamaño (T340): es
 * cuánto se acerca la página, desde 100 % (la página entera), y se lee por pantallas sin cambiar las páginas.
 */
export function ReaderTextPicker({ esPdf }: { esPdf: boolean }) {
  const theme = useTheme();
  const r = useT().library.reader;
  const texto = usePreferencesStore((s) => s.readerText);
  const setTexto = usePreferencesStore((s) => s.setReaderText);

  const icono = (activo: boolean) => ({ size: IconSize.action, strokeWidth: IconStroke, color: activo ? theme.text : theme.textTertiary });
  // En PDF no hay letra más chica que la página entera.
  const minimo = esPdf ? 100 : TAMANO_MIN;
  const tamano = Math.max(minimo, texto.tamano);
  const menos = tamano > minimo;
  const mas = texto.tamano < TAMANO_MAX;
  return (
    <View style={styles.seccion}>
      <AppText variant="label">{r.textSize}</AppText>
      <View style={styles.tamano}>
        <IconButton label={r.textSmaller} onPress={() => setTexto({ ...texto, tamano: Math.max(minimo, otroTamano(tamano, -1)) })} disabled={!menos}>
          <AArrowDown {...icono(menos)} />
        </IconButton>
        <AppText variant="bodyStrong" tabular style={styles.valor} accessibilityLabel={`${r.textSize}: ${r.textSizeValue(tamano)}`}>
          {r.textSizeValue(tamano)}
        </AppText>
        <IconButton label={r.textBigger} onPress={() => setTexto({ ...texto, tamano: otroTamano(tamano, 1) })} disabled={!mas}>
          <AArrowUp {...icono(mas)} />
        </IconButton>
      </View>
      {esPdf ? (
        <>
          <AppText variant="caption" color="textSecondary">
            {r.textPdfHint}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {r.zoomPdfHint}
          </AppText>
        </>
      ) : (
        <>
          <AppText variant="label">{r.textFont}</AppText>
          <View style={styles.letras} accessibilityRole="radiogroup" accessibilityLabel={r.textFont}>
            {LETRAS_DE_LECTURA.map((l) => (
              <Chip key={l} label={r.fonts[l]} selected={texto.letra === l} onPress={() => setTexto({ ...texto, letra: l })} compact />
            ))}
          </View>
          {/* Interlineado, márgenes y alineación (spec 13g, RF-BX4; T321). */}
          <AppText variant="label">{r.lineHeight}</AppText>
          <Segmented
            label={r.lineHeight}
            options={INTERLINEADOS.map((v) => ({ value: v, label: r.lineHeights[v] }))}
            value={texto.interlineado}
            onChange={(v) => setTexto({ ...texto, interlineado: v })}
            fullWidth
          />
          <AppText variant="label">{r.margins}</AppText>
          <Segmented
            label={r.margins}
            options={MARGENES.map((v) => ({ value: v, label: r.marginOptions[v] }))}
            value={texto.margenes}
            onChange={(v) => setTexto({ ...texto, margenes: v })}
            fullWidth
          />
          <AppText variant="label">{r.textAlign}</AppText>
          <Segmented
            label={r.textAlign}
            options={ALINEACIONES_DE_LECTURA.map((v) => ({ value: v, label: r.textAligns[v] }))}
            value={texto.alineacion}
            onChange={(v) => setTexto({ ...texto, alineacion: v })}
            fullWidth
          />
          <AppText variant="caption" color="textSecondary">
            {r.textHint}
          </AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  tamano: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  valor: { minWidth: 56, textAlign: 'center' },
  letras: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
