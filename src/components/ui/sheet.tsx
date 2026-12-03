import { X } from 'lucide-react-native';
import { createContext, type ReactNode, useContext } from 'react';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

import { IconSize, IconStroke, MinTouchTarget, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** Compensa la caja del botón de icono para que el glifo caiga en el borde del panel. */
const OPTICAL_INSET = (MinTouchTarget - IconSize.action) / 2;

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Altura máxima relativa a la ventana (0–1). */
  maxHeightRatio?: number;
  /**
   * El contenido trae su propio scroll (una `FlatList`). La hoja deja de envolverlo en un
   * `ScrollView`, que anidaría dos listas y apagaría la virtualización, y toma la altura
   * completa para que la lista sepa cuánto espacio tiene.
   */
  scrollable?: boolean;
  /**
   * En teléfono ocupa **toda** la pantalla: el fondo pasa por detrás de la barra de estado y
   * de la de navegación, y el contenido respeta esas zonas (el selector de ejercicios). En web
   * ancho sigue siendo un diálogo centrado.
   */
  fullScreen?: boolean;
};

/**
 * Alto del teclado en pantalla. Dentro de un `Modal` el ajuste automático de la ventana
 * no llega, así que sin esto el teclado tapaba por completo las hojas con formulario.
 */
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/**
 * Dentro de un `SheetDock` las hojas se acoplan: en vez de abrirse encima con su fondo oscuro, se dibujan ahí mismo, en
 * un panel a un lado (el lienzo creativo en la web ancha, spec 13h RF-CC32): así lo que cambian se ve al momento.
 */
const SheetDockContext = createContext(false);
export function SheetDock({ children }: { children: ReactNode }) {
  return <SheetDockContext.Provider value>{children}</SheetDockContext.Provider>;
}

/** Hoja inferior (móvil) / diálogo centrado (web ancho) con scrim y cierre accesible. */
export function Sheet({ visible, onClose, title, children, maxHeightRatio = 0.85, scrollable = true, fullScreen = false }: SheetProps) {
  const tx = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const centered = Platform.OS === 'web' && width >= 768;
  const keyboard = useKeyboardHeight();

  /*
   * Cuánto hay que subir la hoja por el teclado: solo lo que el sistema **no** subió ya.
   *
   * Según dónde corra la app, Android encoge la ventana del `Modal` al abrir el teclado (Expo
   * Go, algunos teléfonos) o no la toca (la compilación propia, de borde a borde). Antes se
   * sumaba siempre el alto del teclado, y donde el sistema ya había encogido la ventana la hoja
   * subía dos veces: quedaba un hueco del alto del teclado entre la hoja y el teclado. Ahora se
   * compara el alto real de la ventana con el que tenía sin teclado.
   */
  const [altoRaiz, setAltoRaiz] = useState(0);
  const [altoSinTeclado, setAltoSinTeclado] = useState(0);
  const yaEncogio = keyboard > 0 && altoSinTeclado > 0 ? Math.max(0, altoSinTeclado - altoRaiz) : 0;
  const subir = Math.max(0, keyboard - yaEncogio);
  const available = (altoRaiz || height) - subir;
  const completa = fullScreen && !centered;
  const acoplada = useContext(SheetDockContext);

  if (acoplada) {
    if (!visible) return null;
    return (
      <View style={styles.acoplada}>
        {title ? (
          <View style={styles.header}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            <IconButton label={tx.common.close} onPress={onClose}>
              <X size={IconSize.action} strokeWidth={IconStroke} color={theme.textSecondary} />
            </IconButton>
          </View>
        ) : null}
        {scrollable ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
        ) : (
          <View style={styles.contentFijo}>{children}</View>
        )}
      </View>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={centered ? 'fade' : 'slide'}
      onRequestClose={onClose}
      // Pantalla completa de verdad en Android: la ventana del Modal dibuja detrás de las barras.
      statusBarTranslucent={completa}
      navigationBarTranslucent={completa}>
      {/* En Android un Modal queda fuera de la raíz de gestos: sin esto, arrastrar no responde. */}
      <GestureHandlerRootView
        onLayout={(e) => {
          const alto = e.nativeEvent.layout.height;
          setAltoRaiz(alto);
          // Medida sin teclado: la referencia para saber si el sistema encogió la ventana.
          if (keyboard === 0) setAltoSinTeclado(alto);
        }}
        style={[styles.root, centered ? styles.rootCentered : null]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tx.common.close} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]} />
        <View
          style={[
            styles.panel,
            centered ? styles.panelCentered : completa ? styles.panelCompleto : styles.panelBottom,
            {
              backgroundColor: theme.surface,
              // Con scroll propio la hoja necesita alto fijo: una lista flexible dentro de
              // un alto máximo se encoge a nada. A pantalla completa, todo el alto disponible.
              ...(completa
                ? { height: available }
                : scrollable
                  ? { maxHeight: available * maxHeightRatio }
                  : { height: available * maxHeightRatio }),
              // Con el teclado abierto la hoja sube por encima de él y el inset ya no aplica.
              marginBottom: centered ? 0 : subir,
              paddingTop: completa ? insets.top + Spacing.sm : undefined,
              paddingBottom: centered || keyboard > 0 ? Spacing.lg : insets.bottom + Spacing.lg,
              boxShadow: completa ? undefined : Shadow.floating,
            },
          ]}>
          {!centered && !completa ? <View style={[styles.grabber, { backgroundColor: theme.border }]} /> : null}
          {title ? (
            <View style={styles.header}>
              <AppText variant="heading" accessibilityRole="header" style={styles.title}>
                {title}
              </AppText>
              <IconButton label={tx.common.close} onPress={onClose}>
                <X size={IconSize.action} strokeWidth={IconStroke} color={theme.textSecondary} />
              </IconButton>
            </View>
          ) : null}
          {scrollable ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              {children}
            </ScrollView>
          ) : (
            <View style={styles.contentFijo}>{children}</View>
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  rootCentered: { justifyContent: 'center', alignItems: 'center' },
  panel: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  panelBottom: { borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, borderCurve: 'continuous', paddingTop: Spacing.sm },
  /* Sin esquinas ni sombra: es la pantalla, no una hoja encima de ella. */
  panelCompleto: { paddingTop: Spacing.sm },
  panelCentered: { width: 480, maxWidth: '92%', borderRadius: Radius.xl, borderCurve: 'continuous', paddingTop: Spacing.lg },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -OPTICAL_INSET },
  title: { flex: 1 },
  content: { gap: Spacing.md, paddingBottom: Spacing.sm },
  contentFijo: { flex: 1, gap: Spacing.md },
  acoplada: { flex: 1, gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.lg },
});
