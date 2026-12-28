import type { TipoDeCheckin } from '@/constants/together-moves';

/**
 * Lista de actividades seguras (spec 14, RF-TG22): la única fuente de la Misión del día y del Bingo. Cosas amables y
 * de bajo riesgo, nada extremo. El nombre vive en `i18n/*\/together.ts` (`activities`), el icono sale del tipo de
 * movimiento y los minutos son una sugerencia: cumplirla registra un check-in de ese tipo con esos minutos.
 * `mision` marca las cortas (≤ 20 min), que son las que puede proponer la Misión del día.
 */
export const ACTIVIDADES_SEGURAS = [
  { id: 'walk_10', tipo: 'walk', minutos: 10, mision: true },
  { id: 'walk_20', tipo: 'walk', minutos: 20, mision: true },
  { id: 'walk_no_phone', tipo: 'walk', minutos: 15, mision: true },
  { id: 'walk_30', tipo: 'walk', minutos: 30, mision: false },
  { id: 'walk_with_someone', tipo: 'walk', minutos: 30, mision: false },
  { id: 'nature_walk', tipo: 'walk', minutos: 45, mision: false },
  { id: 'move_10', tipo: 'other', minutos: 10, mision: true },
  { id: 'active_break', tipo: 'other', minutos: 5, mision: true },
  { id: 'stairs', tipo: 'other', minutos: 5, mision: true },
  { id: 'stretch_10', tipo: 'stretch', minutos: 10, mision: true },
  { id: 'stretch_bedtime', tipo: 'stretch', minutos: 10, mision: true },
  { id: 'mobility_morning', tipo: 'stretch', minutos: 10, mision: true },
  { id: 'balance', tipo: 'stretch', minutos: 5, mision: true },
  { id: 'yoga_15', tipo: 'yoga', minutos: 15, mision: true },
  { id: 'yoga_30', tipo: 'yoga', minutos: 30, mision: false },
  { id: 'dance_two_songs', tipo: 'dance', minutos: 8, mision: true },
  { id: 'dance_15', tipo: 'dance', minutos: 15, mision: false },
  { id: 'easy_jog', tipo: 'run', minutos: 15, mision: false },
  { id: 'bike_20', tipo: 'bike', minutos: 20, mision: false },
  { id: 'swim_20', tipo: 'swim', minutos: 20, mision: false },
  { id: 'play_sport', tipo: 'sport', minutos: 30, mision: false },
  { id: 'outdoor_workout', tipo: 'other', minutos: 20, mision: false },
  { id: 'new_exercise', tipo: 'gym', minutos: 15, mision: false },
  { id: 'gym_session', tipo: 'gym', minutos: 45, mision: false },
  { id: 'gentle_core', tipo: 'other', minutos: 10, mision: false },
  { id: 'rest_day_walk', tipo: 'walk', minutos: 20, mision: false },
] as const satisfies readonly { id: string; tipo: TipoDeCheckin; minutos: number; mision: boolean }[];

export type ActividadSegura = (typeof ACTIVIDADES_SEGURAS)[number];
export type ActividadId = ActividadSegura['id'];

export const ACTIVIDADES_DE_MISION: readonly ActividadSegura[] = ACTIVIDADES_SEGURAS.filter((a) => a.mision);

export function actividadPorId(id: string): ActividadSegura | undefined {
  return ACTIVIDADES_SEGURAS.find((a) => a.id === id);
}
