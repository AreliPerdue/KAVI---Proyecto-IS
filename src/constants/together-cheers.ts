import { Flame, Hand, Medal, ThumbsUp } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

import type { CheckinReactionKind } from '@/types/domain';

/**
 * Iconos de las reacciones (spec 14, RF-TG23). Los nombres viven en `i18n/*\/together.ts` (`cheer.reactions`).
 * Iconos, no emojis (kavi-design §2).
 */
export const ICONO_DE_REACCION: Record<CheckinReactionKind, LucideIcon> = {
  bien: ThumbsUp,
  orgullo: Medal,
  vamos: Flame,
  choca: Hand,
};
