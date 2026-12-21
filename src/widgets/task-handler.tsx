'use no memo';
/**
 * Lo que corre cuando Android pide pintar un widget o se toca algo en él (spec 04, RF-C21; T355), aunque la app esté
 * cerrada: lee la foto que dejó la app y pinta el widget, en claro y en oscuro. Palomear un pendiente lo quita de la
 * foto al momento y lo manda al servidor; si no se puede (sin red), queda en cola y la app lo sube al abrirse.
 */
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import type { FotoDeWidgets, NombreDeWidget } from '@/lib/widgets/snapshot';
import { sinPendiente } from '@/lib/widgets/snapshot';
import { guardarFoto, guardarPalomeados, leerFoto, leerPalomeados } from '@/lib/widgets/store';
import { toggleListItem } from '@/services/lists';
import { ACCION_PALOMEAR, WidgetHoy, WidgetLectura, WidgetLista } from '@/widgets/kavi-widgets';

/** El widget de un nombre, en los dos esquemas: Android elige según el modo del teléfono. */
export function dibujarWidget(nombre: NombreDeWidget | string, foto: FotoDeWidgets | null, ahora: Date) {
  const uno = (esquema: 'light' | 'dark') =>
    nombre === 'KaviLectura' ? (
      <WidgetLectura foto={foto} esquema={esquema} />
    ) : nombre === 'KaviLista' ? (
      <WidgetLista foto={foto} esquema={esquema} />
    ) : (
      <WidgetHoy foto={foto} ahora={ahora} esquema={esquema} />
    );
  return { light: uno('light'), dark: uno('dark') };
}

/** Palomea en el servidor; si falla, lo deja en cola para cuando se abra la app. */
export async function palomearDesdeWidget(itemId: string, userId: string | null) {
  if (!userId) return;
  try {
    await toggleListItem(itemId, userId, true);
  } catch {
    const cola = await leerPalomeados();
    if (!cola.some((p) => p.itemId === itemId)) await guardarPalomeados([...cola, { itemId, userId }]);
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  let foto = await leerFoto();
  if (props.widgetAction === 'WIDGET_CLICK' && props.clickAction === ACCION_PALOMEAR) {
    const itemId = props.clickActionData?.itemId;
    if (foto && typeof itemId === 'string') {
      foto = sinPendiente(foto, itemId);
      await guardarFoto(foto);
      props.renderWidget(dibujarWidget(props.widgetInfo.widgetName, foto, new Date()));
      await palomearDesdeWidget(itemId, foto.usuario);
      return;
    }
  }
  props.renderWidget(dibujarWidget(props.widgetInfo.widgetName, foto, new Date()));
}
