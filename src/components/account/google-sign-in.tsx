import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText, Banner, Button } from '@/components/ui';
import { GOOGLE_G } from '@/constants/brands';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { googleAvailable, signInWithGoogle } from '@/services/auth';

/** La "G" de Google, con sus cuatro colores, como pide su guía para los botones de entrar. */
function MarcaDeGoogle() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill={GOOGLE_G.rojo} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill={GOOGLE_G.azul} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill={GOOGLE_G.amarillo} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill={GOOGLE_G.verde} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

/**
 * "Continuar con Google" (spec 03, RF-A14; T400), con una línea "o" arriba que lo separa del correo y la contraseña.
 * Solo aparece si el servidor tiene Google activado: nunca hay un botón que falle. Si no hay cuenta, se crea sola;
 * si ya hay una con ese correo, entra a esa. En la web la página se va a Google y vuelve con sesión.
 */
export function GoogleSignIn() {
  const tx = useT();
  const theme = useTheme();
  const [disponible, setDisponible] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void googleAvailable().then((si) => {
      if (vivo) setDisponible(si);
    });
    return () => {
      vivo = false;
    };
  }, []);

  if (!disponible) return null;

  const entrar = async () => {
    setError(null);
    setEntrando(true);
    try {
      const persona = await signInWithGoogle();
      // En la web la página ya se está yendo a Google: el botón se queda ocupado. Cancelar en el teléfono, no es error.
      if (!persona && Platform.OS !== 'web') setEntrando(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx.errors.generic);
      setEntrando(false);
    }
  };

  return (
    <View style={styles.caja}>
      <View style={styles.o} accessible={false}>
        <View style={[styles.linea, { backgroundColor: theme.border }]} />
        <AppText variant="label" color="textSecondary">
          {tx.auth.or}
        </AppText>
        <View style={[styles.linea, { backgroundColor: theme.border }]} />
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
      <Button title={tx.auth.continueWithGoogle} variant="secondary" icon={<MarcaDeGoogle />} loading={entrando} onPress={() => void entrar()} />
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: Spacing.lg },
  o: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  linea: { flex: 1, height: StyleSheet.hairlineWidth },
});
