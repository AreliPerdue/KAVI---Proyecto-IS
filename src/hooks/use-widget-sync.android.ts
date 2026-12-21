import { useQueryClient } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { useActivitiesRange } from '@/hooks/use-activities-range';
import { useLibraryItems } from '@/hooks/use-library';
import { listKeys, useList, useLists } from '@/hooks/use-lists';
import { useReadingSessions } from '@/hooks/use-reading-sessions';
import { t, useLanguage } from '@/i18n';
import { formatShortDate, formatTime } from '@/lib/dates';
import { colorDePortada, rutaDePortada } from '@/lib/library/shelf';
import {
  actividadesDelDia,
  diaLocal,
  type FotoDeWidgets,
  libroEnCurso,
  listaDelWidget,
  listaParaWidget,
  NOMBRES_DE_WIDGETS,
} from '@/lib/widgets/snapshot';
import { guardarFoto, guardarPalomeados, leerPalomeados } from '@/lib/widgets/store';
import { useAuth } from '@/providers';
import { libraryFileUrl } from '@/services/library';
import { toggleListItem } from '@/services/lists';
import { dibujarWidget } from '@/widgets/task-handler';

/** Ancho de la portada que se guarda para el widget: chica, para que la foto pese poco. */
const ANCHO_DE_PORTADA = 128;

/** La portada chiquita como `data:` (las direcciones de R2 caducan en una hora y el widget vive más). */
async function portadaChica(ruta: string): Promise<string | null> {
  try {
    const url = await libraryFileUrl(ruta);
    const imagen = await ImageManipulator.manipulate(url).resize({ width: ANCHO_DE_PORTADA }).renderAsync();
    const { base64 } = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
    return base64 ? `data:image/jpeg;base64,${base64}` : null;
  } catch {
    return null;
  }
}

/**
 * Los widgets de Android (spec 04, RF-C21; T355): cada vez que cambian el día, las actividades, el libro en curso o la
 * lista, se arma la foto que leen los widgets y se les pide repintarse. Al volver a la app, se suben los pendientes
 * que se palomearon desde el widget sin red.
 */
export function useWidgetSync() {
  const { userId } = useAuth();
  const idioma = useLanguage();
  const qc = useQueryClient();

  // Hoy y mañana: a medianoche el widget ya tiene el día siguiente aunque la app no se abra.
  const [hoy, setHoy] = useState(() => diaLocal(new Date()));
  const rango = useMemo(() => {
    const [a, m, d] = hoy.split('-').map(Number);
    return { from: new Date(a, m - 1, d), to: new Date(a, m - 1, d + 2) };
  }, [hoy]);
  const actividades = useActivitiesRange(rango);
  const items = useLibraryItems();
  const sesiones = useReadingSessions();
  const listas = useLists();
  const elegida = listaDelWidget(listas.data ?? []);
  const detalle = useList(elegida?.id);

  const libro = libroEnCurso(items.data ?? [], sesiones.data ?? []);
  const rutaPortada = libro ? rutaDePortada(libro) : null;
  const [portada, setPortada] = useState<{ ruta: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!rutaPortada || portada?.ruta === rutaPortada) return;
    let vivo = true;
    void portadaChica(rutaPortada).then((uri) => {
      if (vivo) setPortada({ ruta: rutaPortada, uri });
    });
    return () => {
      vivo = false;
    };
  }, [rutaPortada, portada?.ruta]);

  // Al volver a la app: el día pudo cambiar, y lo palomeado sin red se sube.
  useEffect(() => {
    const subir = async () => {
      const cola = await leerPalomeados();
      if (!cola.length) return;
      const quedan = [];
      for (const p of cola) {
        try {
          await toggleListItem(p.itemId, p.userId, true);
        } catch {
          quedan.push(p);
        }
      }
      await guardarPalomeados(quedan);
      if (quedan.length < cola.length) void qc.invalidateQueries({ queryKey: listKeys.all });
    };
    void subir();
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      setHoy(diaLocal(new Date()));
      void subir();
    });
    return () => sub.remove();
  }, [qc]);

  useEffect(() => {
    if (!actividades.data && !items.data && !listas.data) return;
    const w = t(idioma).calendar.widgets;
    const lib = t(idioma).library;
    const hora = (d: Date) => formatTime(d, idioma);
    const [a, m, d] = hoy.split('-').map(Number);
    const dias = [new Date(a, m - 1, d), new Date(a, m - 1, d + 1)];
    const foto: FotoDeWidgets = {
      version: 1,
      generada: new Date().toISOString(),
      usuario: userId,
      dias: Object.fromEntries(dias.map((dia) => [diaLocal(dia), actividadesDelDia(actividades.data ?? [], dia, hora)])),
      titulos: Object.fromEntries(dias.map((dia) => [diaLocal(dia), w.today(formatShortDate(dia, idioma))])),
      libro: libro
        ? {
            id: libro.id,
            titulo: libro.title,
            avance:
              libro.kind === 'pdf' && libro.page_count
                ? lib.progressPage(Math.max(1, Math.round(libro.progress * libro.page_count)), libro.page_count)
                : lib.progressPercent(Math.round(libro.progress * 100)),
            fraccion: libro.progress,
            portada: portada?.ruta === rutaPortada ? portada.uri : null,
            color: colorDePortada(libro),
          }
        : null,
      lista: elegida && detalle.data ? listaParaWidget(elegida, detalle.data.items, w.more) : null,
      textos: {
        nadaMas: w.nothingLeft,
        abreKavi: w.openKavi,
        sinLibro: w.noBook,
        sinLista: w.noList,
        seguirLeyendo: w.keepReading,
        todoElDia: w.allDay,
      },
    };
    // Se espera un momento: al abrir la app llegan varias consultas seguidas y basta con pintar una vez.
    const espera = setTimeout(() => {
      void guardarFoto(foto).then(() => {
        for (const widgetName of NOMBRES_DE_WIDGETS) {
          void requestWidgetUpdate({ widgetName, renderWidget: () => dibujarWidget(widgetName, foto, new Date()), widgetNotFound: () => undefined });
        }
      });
    }, 800);
    return () => clearTimeout(espera);
  }, [actividades.data, items.data, listas.data, detalle.data, libro, elegida, portada, rutaPortada, hoy, idioma, userId]);
}
