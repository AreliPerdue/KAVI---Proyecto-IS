import { BookOpen, ChevronDown } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { IconSize, IconStroke } from '@/constants/theme';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';

/** El botón mide 52 px: buen blanco para el dedo y poco sobre la página. */
export const LADO_DEL_BOTON = 52;

/**
 * El botón del lector en lectura inmersiva (spec 13b, RF-BR7c; T402): un círculo carbón con el icono claro que abre
 * el panel de controles; con el panel abierto, lo cierra. En claro es la tinta; en oscuro, la superficie con borde,
 * para que se vea sobre el fondo oscuro y sobre la página blanca.
 */
export function ReaderFab({ abierto, label, onPress, bottom, right }: { abierto: boolean; label: string; onPress: () => void; bottom: number; right: number }) {
  const theme = useTheme();
  const oscuro = useResolvedScheme() === 'dark';
  const fondo = oscuro ? theme.surfaceAlt : theme.ink;
  const icono = oscuro ? theme.text : theme.onInk;
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)} style={[styles.caja, { bottom, right }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: abierto }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.boton,
          { backgroundColor: fondo, borderColor: oscuro ? theme.border : fondo },
          pressed ? styles.presionado : null,
        ]}>
        {abierto ? (
          <ChevronDown size={IconSize.action} strokeWidth={IconStroke} color={icono} />
        ) : (
          <BookOpen size={IconSize.action} strokeWidth={IconStroke} color={icono} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  caja: { position: 'absolute' },
  boton: {
    width: LADO_DEL_BOTON,
    height: LADO_DEL_BOTON,
    borderRadius: LADO_DEL_BOTON / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 16px rgba(0,0,0,0.28)',
  },
  presionado: { opacity: 0.85 },
});
