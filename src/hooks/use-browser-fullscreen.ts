import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * La pantalla completa del navegador desde el lector (spec 13b, RF-BR7d; T405): esconde la barra de la dirección en
 * Chrome de Android y en el iPad. El iPhone no la deja para páginas (solo para videos): ahí `disponible` es falso y el
 * botón no se muestra; ahí sirve instalar KAVI en la pantalla de inicio (NFR-20). En la app nativa no aplica.
 */
export function usePantallaCompletaDelNavegador() {
  const web = Platform.OS === 'web' && typeof document !== 'undefined';
  const disponible = web && document.fullscreenEnabled === true && typeof document.documentElement.requestFullscreen === 'function';
  const [activa, setActiva] = useState(() => web && !!document.fullscreenElement);

  useEffect(() => {
    if (!disponible) return;
    const alCambiar = () => setActiva(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', alCambiar);
    return () => document.removeEventListener('fullscreenchange', alCambiar);
  }, [disponible]);

  // Lo pide un toque de la persona, como exige el navegador. Si lo niega, se sigue leyendo igual.
  const alternar = useCallback(() => {
    if (!disponible) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }, [disponible]);

  return { disponible, activa, alternar };
}
