/** Totales diarios de Health Connect en la cuenta (spec 11, RF-H10; T430a). Fachada sobre el backend activo. */
import { healthDailyApi } from '@/services/backend';

export const listHealthDaily = healthDailyApi.list;
export const saveHealthDaily = healthDailyApi.save;
export const clearHealthDaily = healthDailyApi.clear;
