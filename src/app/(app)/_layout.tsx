import { BeforeYouStart } from '@/components/account/before-you-start';
import { ErrorFallback } from '@/components/error-fallback';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useConsentGate } from '@/hooks/use-consent';
import { useHealthAccountSync } from '@/hooks/use-health';
import { useHealthCheckinSync } from '@/hooks/use-together';
import { useRealtimeInvalidation } from '@/hooks/use-realtime';
import { useClubLiveNotices } from '@/hooks/use-club-live-notices';
import { useReminderSync } from '@/hooks/use-reminders';
import { usePushRegistration } from '@/hooks/use-push';
import { useSocialNotifications } from '@/hooks/use-social-notifications';
import { useWidgetSync } from '@/hooks/use-widget-sync';
import { useGymStore } from '@/store/gym-store';
import { usePreferencesStore } from '@/store/preferences-store';

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ErrorFallback {...props} />;
}

/** Programa/reprograma notificaciones locales según los reminders (RF-C10). */
function ReminderSync() {
  useReminderSync();
  useRealtimeInvalidation();
  useSocialNotifications();
  // Sesiones en vivo de los clubes de lectura (13f, T309).
  useClubLiveNotices();
  // Widgets de la pantalla de inicio en Android (spec 04, RF-C21; T355).
  useWidgetSync();
  // Push de Together en Android (spec 14, RF-TG26; T422).
  usePushRegistration();
  // Totales de Health Connect en la cuenta, para verlos en la web (spec 11, RF-H10; T430a).
  useHealthAccountSync();
  // Entrenos de otras apps que cuentan solos en Together (spec 14, RF-TG9a; T430b).
  useHealthCheckinSync();
  return null;
}

/**
 * Carga la preferencia de reloj antes de pintar nada del área autenticada. Va
 * aquí y no en el calendario porque el formato de hora se usa también en
 * Fitness y en los avisos de recordatorio.
 */
function Preferencias() {
  const hydrate = usePreferencesStore((s) => s.hydrate);
  const hydrateGym = useGymStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
    // El descanso en curso y las unidades del gym también viven en el dispositivo.
    void hydrateGym();
  }, [hydrate, hydrateGym]);
  return null;
}

/**
 * Stack nativo del área autenticada: tabs + rutas modales (actividad, entrenamiento…).
 *
 * Antes, "Antes de empezar" (RF-A13): mientras la cuenta no haya aceptado el aviso vigente
 * —o, si tiene 16 o 17, mientras su madre, padre o tutor no apruebe— no se monta nada de la
 * app, tampoco la sincronización de avisos.
 */
export default function AppLayout() {
  const consent = useConsentGate();
  if (consent.isPending) {
    return (
      <Screen>
        <Preferencias />
        <LoadingState />
      </Screen>
    );
  }
  if (consent.isError) {
    return (
      <Screen>
        <ErrorState message={consent.error.message} onRetry={() => void consent.refetch()} />
      </Screen>
    );
  }
  if (consent.data.kind !== 'listo') {
    return (
      <>
        <Preferencias />
        <BeforeYouStart gate={consent.data} />
      </>
    );
  }
  return <App />;
}

function App() {
  const modal = Platform.OS === 'web' ? 'card' : 'modal';
  return (
    <>
      <ReminderSync />
      <Preferencias />
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="activity/new" options={{ presentation: modal }} />
      <Stack.Screen name="activity/share" options={{ presentation: modal }} />
      <Stack.Screen name="shared/availability" options={{ presentation: modal }} />
      <Stack.Screen name="workout/[id]" options={{ presentation: modal }} />
      <Stack.Screen name="exercise/[id]" options={{ presentation: modal }} />
      <Stack.Screen name="progress" options={{ presentation: modal }} />
      <Stack.Screen name="glossary" options={{ presentation: modal }} />
      <Stack.Screen name="themes" options={{ presentation: modal }} />
      <Stack.Screen name="admin" options={{ presentation: modal }} />
      <Stack.Screen name="theme/new" options={{ presentation: modal }} />
      <Stack.Screen name="challenge/new" options={{ presentation: modal }} />
      <Stack.Screen name="challenge/[id]" options={{ presentation: modal }} />
      <Stack.Screen name="together-notices" options={{ presentation: modal }} />
      {/*
        * El detalle se presentaba como `formSheet` en iOS y daba problemas: el contenido
        * abría fuera de la zona visible y desaparecía al desplazar o tocar. La causa es
        * estructural — dentro lleva un `Sheet` (el de "¿solo esta ocurrencia o toda la
        * serie?"), que es un `Modal` de React Native, y presentar un Modal desde dentro
        * de un formSheet desprende el contenido de la hoja. Usa la misma presentación
        * que el resto de modales de la app, que no tienen ese conflicto.
        */}
      <Stack.Screen name="activity/[id]" options={{ presentation: modal }} />
    </Stack>
    </>
  );
}
