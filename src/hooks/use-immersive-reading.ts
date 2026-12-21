import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Un aparato táctil sin mouse: teléfono o tableta en el navegador. No se decide por el ancho (13b, RF-BR7c). */
const TACTIL = '(hover: none) and (pointer: coarse)';

function tactilEnWeb(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(TACTIL).matches;
}

/**
 * Si el lector va en lectura inmersiva (spec 13b, RF-BR7c; T402): siempre en la app (teléfonos y tabletas) y en la web
 * cuando el aparato es táctil. En la web de escritorio, no: ahí el lector queda como siempre. Si a una tableta se le
 * conecta un mouse, cambia al momento.
 */
export function useLecturaInmersiva(): boolean {
  const [tactil, setTactil] = useState(() => Platform.OS !== 'web' || tactilEnWeb());

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const consulta = window.matchMedia(TACTIL);
    const alCambiar = () => setTactil(consulta.matches);
    consulta.addEventListener?.('change', alCambiar);
    return () => consulta.removeEventListener?.('change', alCambiar);
  }, []);

  return tactil;
}
