import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format, parseISO } from 'date-fns';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { totalesParaGuardar } from '@/lib/health/account-totals';
import { useAuth } from '@/providers';
import type { SavedDailyTotals } from '@/services/contracts';
import { healthApi, type DailyTotals, type ExternalSession, type HealthAvailability, type HealthMetric, type HealthPermissions } from '@/services/health';
import { clearHealthDaily, listHealthDaily, saveHealthDaily } from '@/services/health-daily';

/**
 * Datos de actividad de la plataforma de salud (spec 11). Viven solo en la caché de esta
 * sesión de la app (decisión S4): nada se guarda en el servidor y "Desconectar" los borra.
 */
export const healthKeys = {
  all: ['health'] as const,
  availability: ['health', 'availability'] as const,
  permissions: ['health', 'permissions'] as const,
  totals: (from: string, to: string) => ['health', 'totals', from, to] as const,
  sessions: (from: string, to: string) => ['health', 'sessions', from, to] as const,
  /** Lo guardado en la cuenta (RF-H10): vive aparte de lo leído en el teléfono. */
  saved: (userId: string, from: string, to: string) => ['health-daily', userId, from, to] as const,
};

export function useHealthAvailability() {
  return useQuery<HealthAvailability>({ queryKey: healthKeys.availability, queryFn: () => healthApi.availability(), staleTime: Infinity });
}

export function useHealthPermissions(enabled = true) {
  return useQuery<HealthPermissions>({ queryKey: healthKeys.permissions, queryFn: () => healthApi.permissions(), enabled });
}

/** Algún permiso concedido: ya hay algo que mostrar. */
export const anyPermission = (p: HealthPermissions | undefined) => !!p && Object.values(p).some(Boolean);

/** Cada cuánto se vuelve a leer mientras Actividad está a la vista: Samsung Health y otras apps escriben en Health
 * Connect por tandas, así que los pasos cambian aunque nadie toque la pantalla. */
export const RELEER_CADA_MS = 5 * 60_000;

const diaDeHoy = () => format(new Date(), 'yyyy-MM-dd');

/**
 * Hoy, y releer al volver a la app (spec 11 §3: KAVI lee al abrir Actividad). Android deja la app viva en segundo
 * plano: sin esto, quien sale a caminar y regresa vería los pasos de antes, y pasada la medianoche, los de ayer como
 * si fueran hoy. También relee los permisos, por si los cambió en Health Connect.
 */
function useHoyAlVolver(): string {
  const qc = useQueryClient();
  const [hoy, setHoy] = useState(diaDeHoy);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      setHoy(diaDeHoy());
      void qc.invalidateQueries({ queryKey: healthKeys.all });
    });
    return () => sub.remove();
  }, [qc]);
  return hoy;
}

/** Los últimos `days` días, hoy incluido; cambia solo cuando cambia el día. */
function useRango(days: number) {
  const hoy = parseISO(useHoyAlVolver());
  return { from: addDays(hoy, -(days - 1)), to: hoy, end: addDays(hoy, 1) };
}

export function useDailyTotals(days: number, enabled: boolean) {
  const r = useRango(days);
  const from = format(r.from, 'yyyy-MM-dd');
  const to = format(r.to, 'yyyy-MM-dd');
  return useQuery<DailyTotals[]>({ queryKey: healthKeys.totals(from, to), queryFn: () => healthApi.dailyTotals(from, to), enabled, staleTime: 60_000, refetchInterval: RELEER_CADA_MS });
}

export function useExternalSessions(days: number, enabled: boolean) {
  const r = useRango(days);
  const from = r.from.toISOString();
  const to = r.end.toISOString();
  return useQuery<ExternalSession[]>({ queryKey: healthKeys.sessions(from, to), queryFn: () => healthApi.exerciseSessions(from, to), enabled, staleTime: 60_000 });
}

/** Abre Health Connect para revisar permisos y prioridad (RF-H9). */
export function useOpenHealthSettings() {
  return () => healthApi.openSettings();
}

/** Los totales guardados en la cuenta, para la web y los dispositivos sin Health Connect (RF-H10). */
export function useSavedDailyTotals(days: number, enabled: boolean) {
  const { userId } = useAuth();
  const r = useRango(days);
  const from = format(r.from, 'yyyy-MM-dd');
  const to = format(r.to, 'yyyy-MM-dd');
  return useQuery<SavedDailyTotals[]>({
    queryKey: healthKeys.saved(userId ?? '', from, to),
    queryFn: () => listHealthDaily(userId as string, from, to),
    enabled: enabled && !!userId,
  });
}

/**
 * Guarda solo en la cuenta los totales de los últimos 7 días (RF-H10, S8): al abrir KAVI, al volver a la app y cada vez
 * que se vuelven a leer. Se monta una vez en el layout; en web o sin permisos no hace nada.
 */
export function useHealthAccountSync() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const disponible = useHealthAvailability();
  const real = disponible.data?.status === 'available' && disponible.data.source !== 'demo';
  const permisos = useHealthPermissions(real);
  const totales = useDailyTotals(7, real && anyPermission(permisos.data));
  const leidoEn = totales.dataUpdatedAt;
  const datos = totales.data;
  useEffect(() => {
    if (!userId || !datos) return;
    const dias = totalesParaGuardar(datos);
    if (dias.length === 0) return;
    saveHealthDaily(userId, dias)
      .then(() => qc.invalidateQueries({ queryKey: ['health-daily', userId] }))
      // Sin conexión se reintenta en la siguiente lectura: no hay nada que avisar.
      .catch(() => undefined);
  }, [userId, datos, leidoEn, qc]);
}

export function useHealthConnection() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return {
    connect: useMutation({
      mutationFn: (metrics: readonly HealthMetric[]) => healthApi.requestPermissions(metrics),
      onSuccess: (p) => {
        qc.setQueryData(healthKeys.permissions, p);
        void qc.invalidateQueries({ queryKey: healthKeys.all });
      },
    }),
    /** RF-H8: olvida lo leído y los permisos; lo de la plataforma no queda en el dispositivo. */
    disconnect: useMutation({
      mutationFn: async () => {
        await healthApi.disconnect();
        // RF-H8 con S8: también se borran los totales guardados en la cuenta.
        if (userId) await clearHealthDaily(userId);
      },
      onSuccess: () => {
        qc.removeQueries({ queryKey: ['health', 'totals'] });
        qc.removeQueries({ queryKey: ['health', 'sessions'] });
        qc.removeQueries({ queryKey: ['health-daily'] });
        void qc.invalidateQueries({ queryKey: healthKeys.permissions });
      },
    }),
  };
}
