/** El ajuste de daltonismo de la persona (spec 05, T387). Fachada sobre el backend activo. */
import { colorVisionApi } from '@/services/backend';

export const getColorVision = colorVisionApi.get;
export const saveColorVision = colorVisionApi.save;
