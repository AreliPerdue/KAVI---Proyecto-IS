import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type AjusteDeVision, AJUSTE_POR_OMISION, ajusteValido } from '@/lib/color-vision-pref';
import { useAuth } from '@/providers';
import { getColorVision, saveColorVision } from '@/services/color-vision';
import { usePreferencesStore } from '@/store/preferences-store';

export const colorVisionKeys = { me: (userId: string | null) => ['color-vision', userId] as const };

/**
 * El ajuste de daltonismo de la persona (spec 05, RF-T12 – RF-T18; T387), de su cuenta. Mientras carga, sin sesión o
 * si nunca lo guardó, se usa el interruptor del dispositivo de antes (RF-T7), así nadie pierde su modo encendido.
 */
export function useColorVision(): AjusteDeVision {
  const { userId } = useAuth();
  const delDispositivo = usePreferencesStore((s) => s.colorblind);
  const consulta = useQuery({
    queryKey: colorVisionKeys.me(userId),
    queryFn: () => getColorVision(userId as string),
    enabled: !!userId,
    staleTime: Infinity,
  });
  if (consulta.data) return ajusteValido(consulta.data);
  return { ...AJUSTE_POR_OMISION, activo: delDispositivo };
}

/**
 * Guardar el ajuste: se ve al instante (se pone en la caché antes de mandarlo) y el encendido también queda en el
 * dispositivo, para abrir con él aunque no haya red.
 */
export function useSaveColorVision() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const setColorblind = usePreferencesStore((s) => s.setColorblind);
  return useMutation({
    mutationFn: (ajuste: AjusteDeVision) => saveColorVision(userId as string, ajuste as unknown as Record<string, unknown>),
    onMutate: (ajuste) => {
      const antes = queryClient.getQueryData(colorVisionKeys.me(userId));
      queryClient.setQueryData(colorVisionKeys.me(userId), ajuste);
      setColorblind(ajuste.activo);
      return { antes };
    },
    onError: (_e, _ajuste, contexto) => {
      queryClient.setQueryData(colorVisionKeys.me(userId), contexto?.antes ?? null);
    },
  });
}
