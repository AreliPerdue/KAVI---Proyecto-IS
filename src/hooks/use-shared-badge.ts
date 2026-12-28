import type { ModuleId } from '@/constants/modules';
import { useClubs } from '@/hooks/use-clubs';
import { useContacts } from '@/hooks/use-connections';
import { useInvitations } from '@/hooks/use-shares';
import { useUnreadNotificationCount } from '@/hooks/use-together';
import { useAuth } from '@/providers';

/** Invitaciones a actividades y a clubes de lectura (13f, T306) + solicitudes de conexión recibidas (RF-S5). */
export function useSharedBadgeCount(): number {
  const { userId } = useAuth();
  const contacts = useContacts();
  const invitations = useInvitations();
  const clubes = useClubs();
  const incoming = (contacts.data ?? []).filter((c) => c.kind === 'incoming').length;
  const deClub = clubes.members.filter((m) => m.person_id === userId && m.status === 'pending').length;
  return incoming + (invitations.data?.length ?? 0) + deClub;
}

/**
 * El número de cada módulo en la barra y en Más: Compartido con sus pendientes y Fitness con los avisos de Together
 * sin leer (RF-TG25). Los demás, cero.
 */
export function useModuleBadges(): (id: ModuleId) => number {
  const compartido = useSharedBadgeCount();
  const fitness = useUnreadNotificationCount();
  return (id) => (id === 'shared' ? compartido : id === 'fitness' ? fitness : 0);
}
