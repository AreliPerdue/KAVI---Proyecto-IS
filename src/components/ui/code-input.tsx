import { forwardRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextStyle, View } from 'react-native';

import { AppText } from './app-text';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type CodeInputProps = {
  label: string;
  value: string;
  onChangeText: (code: string) => void;
  /** Al completar todos los dígitos: así se verifica sin tener que tocar un botón. */
  onComplete?: (code: string) => void;
  length: number;
  error?: string;
  autoFocus?: boolean;
  editable?: boolean;
};

/**
 * Código de un solo uso en cuadritos, uno por dígito (spec 03, RF-A7, RF-A8), como lo piden casi todas las apps. Por
 * debajo es un solo campo invisible encima de los cuadros: pegar el código o tomarlo del teclado (iOS lo sugiere desde
 * el correo) llena todos de una vez, y el lector de pantalla lo lee como un campo normal.
 */
export const CodeInput = forwardRef<TextInput, CodeInputProps>(function CodeInput(
  { label, value, onChangeText, onComplete, length, error, autoFocus, editable = true },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const digits = value.split('');
  // El cuadro donde va el siguiente dígito; con todos llenos, el último.
  const activo = Math.min(digits.length, length - 1);

  const cambiar = (texto: string) => {
    const limpio = texto.replace(/\D/g, '').slice(0, length);
    onChangeText(limpio);
    if (limpio.length === length && limpio !== value) onComplete?.(limpio);
  };

  return (
    <View style={styles.container}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <View style={styles.fila}>
        {Array.from({ length }, (_, i) => {
          const borde = error ? theme.danger : focused && i === activo ? theme.ink : theme.border;
          return (
            <View
              key={i}
              aria-hidden
              accessible={false}
              style={[styles.caja, { backgroundColor: theme.surface, borderColor: borde }, focused && i === activo ? styles.cajaActiva : null]}>
              <AppText variant="title" style={styles.digito}>
                {digits[i] ?? ''}
              </AppText>
            </View>
          );
        })}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          value={value}
          onChangeText={cambiar}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoFocus={autoFocus}
          editable={editable}
          maxLength={length}
          caretHidden
          selectionColor="transparent"
          style={[StyleSheet.absoluteFill, styles.invisible, webSinMarco]}
        />
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

// El foco se ve en el cuadro activo, no en el contorno del navegador.
// justificación: react-native-web acepta outlineStyle 'none' aunque el tipo de RN no lo declare.
const webSinMarco = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle) : null;

const styles = StyleSheet.create({
  container: { gap: Spacing.xs },
  fila: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'space-between' },
  caja: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.82,
    borderWidth: 1,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cajaActiva: { borderWidth: 2 },
  digito: { fontVariant: ['tabular-nums'] },
  // Casi transparente y no 0: con opacidad 0 algunos navegadores no le dan el foco ni dejan pegar.
  invisible: { opacity: 0.011, color: 'transparent', fontSize: 1 },
});
