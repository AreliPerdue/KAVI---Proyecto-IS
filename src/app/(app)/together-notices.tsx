import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { ModalHeader } from '@/components/modal-header';
import { NoticeRow } from '@/components/together/notice-list';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { IconStroke, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useChallenges, useMarkNotificationsRead, useNotifications, usePeopleInChallenges } from '@/hooks/use-together';
import { useT } from '@/i18n';
import { useAuth } from '@/providers';
import type { TogetherNotification } from '@/types/domain';

/**
 * Avisos de Together (spec 14, RF-TG25): lo que pasó en mis retos, lo más nuevo arriba. Abrir la lista los marca
 * como leídos (baja el número de Fitness) pero los que eran nuevos siguen resaltados mientras está abierta.
 */
export default function TogetherNoticesScreen() {
  const theme = useTheme();
  const tx = useT();
  const router = useRouter();
  const { userId } = useAuth();
  const avisos = useNotifications();
  const retos = useChallenges();
  const persona = usePeopleInChallenges();
  const { mutate: marcar } = useMarkNotificationsRead();
  const [abiertaEn] = useState(() => new Date().toISOString());
  const ahora = new Date();

  const sinLeer = useMemo(() => (avisos.data ?? []).filter((a) => !a.read_at).map((a) => a.id), [avisos.data]);
  const claveSinLeer = sinLeer.join(',');
  useEffect(() => {
    if (claveSinLeer) marcar(claveSinLeer.split(','));
  }, [claveSinLeer, marcar]);

  // Solo se abre un reto en el que sigo (no los que rechacé).
  const nombres = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of retos.data ?? []) if (r.participants.some((p) => p.user_id === userId)) m.set(r.id, r.name);
    return m;
  }, [retos.data, userId]);
  const abrir = useCallback((id: string) => router.push({ pathname: '/(app)/challenge/[id]', params: { id } }), [router]);

  const renderItem = ({ item }: { item: TogetherNotification }) => {
    const nombre = item.challenge_id ? (nombres.get(item.challenge_id) ?? null) : null;
    return (
      <NoticeRow
        aviso={item}
        nuevo={!item.read_at || item.read_at >= abiertaEn}
        persona={persona}
        nombreDeReto={nombre}
        ahora={ahora}
        onOpen={nombre ? abrir : null}
      />
    );
  };

  return (
    <Screen modal maxWidth={640}>
      <ModalHeader back title={tx.together.notices.title} />
      {avisos.isError ? (
        <ErrorState message={avisos.error.message} onRetry={() => avisos.refetch()} />
      ) : avisos.isPending ? (
        <LoadingState />
      ) : (
        <FlatList
          data={avisos.data}
          keyExtractor={(a) => a.id}
          renderItem={renderItem}
          contentContainerStyle={styles.lista}
          style={styles.flex}
          ListEmptyComponent={
            <EmptyState
              icon={<Bell size={32} strokeWidth={IconStroke} color={theme.textTertiary} />}
              title={tx.together.notices.emptyTitle}
              description={tx.together.notices.emptyDescription}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lista: { gap: Spacing.sm, paddingBottom: Spacing['2xl'] },
});
