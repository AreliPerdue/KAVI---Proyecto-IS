import { Activity, Bike, Dumbbell, Flower2, Footprints, Music, PersonStanding, Sparkles, Trophy, Waves } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

/**
 * Tipos de "Me moví" (spec 14, RF-TG10): una lista corta con iconos para lo que no pasó por el Gym Tracker.
 * Los nombres viven en `i18n/*\/together.ts` (`moves`). `gym` es el tipo de los entrenos de KAVI (RF-TG9) y no
 * se ofrece a mano.
 */
export const MOVIMIENTOS = ['walk', 'run', 'bike', 'swim', 'yoga', 'dance', 'stretch', 'sport', 'other'] as const;
export type Movimiento = (typeof MOVIMIENTOS)[number];
export type TipoDeCheckin = Movimiento | 'gym';

export const ICONO_DE_MOVIMIENTO: Record<TipoDeCheckin, LucideIcon> = {
  gym: Dumbbell,
  walk: Footprints,
  run: Activity,
  bike: Bike,
  swim: Waves,
  yoga: Flower2,
  dance: Music,
  stretch: PersonStanding,
  sport: Trophy,
  other: Sparkles,
};

export function esTipoDeCheckin(valor: string): valor is TipoDeCheckin {
  return valor in ICONO_DE_MOVIMIENTO;
}
