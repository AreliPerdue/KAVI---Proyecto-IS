import { useMemo } from 'react';

import type { ColorScheme } from '@/constants/theme';
import { useColorVision } from '@/hooks/use-color-vision';
import { ThemeSchemeProvider } from '@/hooks/use-theme';
import { ajusteValido, paletaDe } from '@/lib/color-vision-pref';

/**
 * El esquema de color y el daltonismo de la persona para toda la app (spec 05, RF-T7, RF-T12 – RF-T17; T387): su
 * ajuste de la cuenta se vuelve una paleta (la que mejor se separa para su visión, con sus colores a mano) y viaja por
 * contexto. La paleta se calcula una vez por ajuste.
 */
export function VisionThemeProvider({ scheme, children }: { scheme: ColorScheme; children: React.ReactNode }) {
  const ajuste = useColorVision();
  const clave = JSON.stringify(ajuste);
  const paleta = useMemo(() => paletaDe(ajusteValido(JSON.parse(clave))), [clave]);
  return (
    <ThemeSchemeProvider scheme={scheme} colorblind={ajuste.activo} paleta={paleta} texturas={ajuste.texturas}>
      {children}
    </ThemeSchemeProvider>
  );
}
