import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { ColorblindColors, Colors, type ColorScheme, type ThemeColors } from '@/constants/theme';
import { PALETA_SEGURA, type Paleta } from '@/lib/color-vision-sim';
import { usePreferencesStore } from '@/store/preferences-store';

/** Punto de partida cuando no hay preferencia guardada: KAVI nació en oscuro. */
export const DEFAULT_SCHEME: ColorScheme = 'dark';

/**
 * Esquema activo, resuelto desde la preferencia (NFR-18).
 *
 * Con `system` se sigue al teléfono; con `light` o `dark` se fija. El valor del
 * sistema puede llegar `null` —en web antes de hidratar, o en un dispositivo sin
 * preferencia—, y en ese caso se cae al oscuro en lugar de parpadear a claro.
 */
export function useSchemeFromPreference(): ColorScheme {
  const appearance = usePreferencesStore((s) => s.appearance);
  const delSistema = useColorScheme();
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return delSistema === 'light' || delSistema === 'dark' ? delSistema : DEFAULT_SCHEME;
}

/**
 * El esquema se reparte por contexto y **no** lo resuelve cada componente por su
 * cuenta (RF-N/NFR-18).
 *
 * Con una suscripción por componente basta con que uno no se vuelva a renderizar para
 * que se quede pintado con el tema anterior, y la pantalla acaba a medias: fondos
 * oscuros con contenido claro. Pasaba en Android bajo la barra de pestañas nativa, que
 * mantiene montadas las pantallas de cada pestaña y no las re-renderiza al cambiar un
 * estado de arriba. Un cambio de contexto sí atraviesa memoización y contenedores
 * nativos: o cambia todo el subárbol, o no cambia nada.
 *
 * `null` significa "sin proveedor". Se distingue de un esquema válido para que el
 * respaldo sea deliberado y no un valor por omisión que tape un árbol mal montado.
 */
const SchemeContext = createContext<ColorScheme | null>(null);
/** El modo daltonismo (spec 05, RF-T7) viaja igual que el esquema, por la misma razón. */
const ColorblindContext = createContext<boolean | null>(null);
/**
 * Y la paleta de la persona (RF-T12 – RF-T15; T387): la de su tipo e intensidad con sus ajustes. Viaja por contexto
 * para que cambiar un color repinte toda la pantalla, igual que el esquema. `null` = modo apagado.
 */
const PaletteContext = createContext<Paleta | null | undefined>(undefined);
/** Las texturas en los bloques (RF-T17). */
const TexturesContext = createContext<boolean>(false);

export function ThemeSchemeProvider({
  scheme,
  colorblind = false,
  paleta,
  texturas = false,
  children,
}: {
  scheme: ColorScheme;
  colorblind?: boolean;
  /** Sin darla, con el modo encendido va la paleta segura (RF-T8). */
  paleta?: Paleta | null;
  texturas?: boolean;
  children: React.ReactNode;
}) {
  const valor = colorblind ? (paleta ?? PALETA_SEGURA) : null;
  return (
    <SchemeContext.Provider value={scheme}>
      <ColorblindContext.Provider value={colorblind}>
        <PaletteContext.Provider value={valor}>
          <TexturesContext.Provider value={colorblind && texturas}>{children}</TexturesContext.Provider>
        </PaletteContext.Provider>
      </ColorblindContext.Provider>
    </SchemeContext.Provider>
  );
}

/**
 * Esquema activo. Fuera del proveedor —una prueba que monta un componente suelto— se
 * resuelve igual que antes, para que montar sin él siga funcionando.
 */
export function useResolvedScheme(): ColorScheme {
  const delContexto = useContext(SchemeContext);
  const propio = useSchemeFromPreference();
  return delContexto ?? propio;
}

/** ¿Está encendido "Colores para daltonismo"? Fuera del proveedor se lee de la preferencia. */
export function useColorblind(): boolean {
  const delContexto = useContext(ColorblindContext);
  const propio = usePreferencesStore((s) => s.colorblind);
  return delContexto ?? propio;
}

/** La paleta de las dimensiones con el modo encendido, o `null` si está apagado. Fuera del proveedor, la segura. */
export function useDimensionPalette(): Paleta | null {
  const delContexto = useContext(PaletteContext);
  const encendido = useColorblind();
  if (delContexto !== undefined) return delContexto;
  return encendido ? PALETA_SEGURA : null;
}

/** Si van texturas en los bloques (RF-T17). */
export function useTextures(): boolean {
  return useContext(TexturesContext);
}

export function useTheme(): ThemeColors {
  const scheme = useResolvedScheme();
  return useColorblind() ? ColorblindColors[scheme] : Colors[scheme];
}
