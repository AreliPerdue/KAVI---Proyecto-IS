import type { ColorVisionApi } from '@/services/contracts';
import { delay } from '@/services/demo/store';

/** El ajuste de daltonismo en el demo (T387): en memoria, por persona. */
const ajustes = new Map<string, Record<string, unknown>>();

export const demoColorVision: ColorVisionApi = {
  async get(userId) {
    await delay(50);
    return ajustes.get(userId) ?? null;
  },
  async save(userId, settings) {
    await delay(50);
    ajustes.set(userId, { ...settings });
  },
};
