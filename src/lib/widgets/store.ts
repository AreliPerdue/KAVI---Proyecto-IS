/**
 * Dónde viven la foto de los widgets y lo palomeado desde ellos (spec 04, RF-C21; T355): en el almacenamiento del
 * teléfono, que el widget puede leer aunque la app esté cerrada.
 */
import { storage } from '@/lib/storage';
import { type FotoDeWidgets, fotoValida } from '@/lib/widgets/snapshot';

const CLAVE_FOTO = 'kavi.widgets.foto';
const CLAVE_PALOMEADOS = 'kavi.widgets.palomeados';

export type Palomeado = { itemId: string; userId: string };

export async function leerFoto(): Promise<FotoDeWidgets | null> {
  return fotoValida(await storage.getItem(CLAVE_FOTO));
}

export function guardarFoto(foto: FotoDeWidgets): Promise<void> {
  return storage.setItem(CLAVE_FOTO, JSON.stringify(foto));
}

export async function leerPalomeados(): Promise<Palomeado[]> {
  try {
    const lista = JSON.parse((await storage.getItem(CLAVE_PALOMEADOS)) ?? '[]') as Palomeado[];
    return Array.isArray(lista) ? lista.filter((p) => typeof p?.itemId === 'string' && typeof p?.userId === 'string') : [];
  } catch {
    return [];
  }
}

export function guardarPalomeados(lista: readonly Palomeado[]): Promise<void> {
  return storage.setItem(CLAVE_PALOMEADOS, JSON.stringify(lista));
}
