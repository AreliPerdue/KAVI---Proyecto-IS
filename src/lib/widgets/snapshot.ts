/**
 * Lo que muestran los widgets de la pantalla de inicio en Android (spec 04, RF-C21; T355): una "foto" que arma la
 * app cada vez que cambian sus datos y que el widget lee sin red y sin sesión. Aquí solo hay funciones puras: armar
 * la foto y, del lado del widget, decidir qué se ve **ahora** (la hora avanza aunque la app no se abra).
 */
import type { Activity, KaviList, LibraryItem, LibraryReadingSession, ListItem } from '@/types/domain';

export const NOMBRES_DE_WIDGETS = ['KaviHoy', 'KaviLectura', 'KaviLista'] as const;
export type NombreDeWidget = (typeof NOMBRES_DE_WIDGETS)[number];

/** Cuántos renglones caben, a lo más, en un widget mediano. */
export const MAX_ACTIVIDADES = 6;
export const MAX_PENDIENTES = 6;

export type ActividadDeWidget = {
  id: string;
  titulo: string;
  /** ISO en UTC: el widget compara con la hora del momento en que se pinta. */
  inicio: string;
  fin: string;
  todoElDia: boolean;
  /** "14:30" o "2:30 p.m.", ya con el formato elegido; vacío si es de todo el día. */
  hora: string;
  color: string;
};

export type LibroDeWidget = {
  id: string;
  titulo: string;
  /** "p. 120 de 340" o "45 %". */
  avance: string;
  fraccion: number;
  /** La portada chiquita como `data:image/jpeg;base64,…`: las direcciones de R2 caducan en una hora. */
  portada: string | null;
  color: string;
};

export type ListaDeWidget = {
  id: string;
  nombre: string;
  color: string;
  pendientes: { id: string; titulo: string }[];
  /** "+3 más", o vacío si caben todos. */
  mas: string;
};

export type FotoDeWidgets = {
  version: 1;
  generada: string;
  usuario: string | null;
  /** Actividades por día local (`YYYY-MM-DD`): hoy y mañana, para que a medianoche no se quede en blanco. */
  dias: Record<string, ActividadDeWidget[]>;
  /** "Hoy · lun 21 dic" por día. */
  titulos: Record<string, string>;
  libro: LibroDeWidget | null;
  lista: ListaDeWidget | null;
  textos: {
    nadaMas: string;
    abreKavi: string;
    sinLibro: string;
    sinLista: string;
    seguirLeyendo: string;
    todoElDia: string;
  };
};

/** El día local de una fecha, `YYYY-MM-DD`. */
export function diaLocal(fecha: Date): string {
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${m}-${d}`;
}

/** Las actividades de un día local, ordenadas: primero las de todo el día, luego por hora. */
export function actividadesDelDia(actividades: readonly Activity[], dia: Date, hora: (d: Date) => string): ActividadDeWidget[] {
  const desde = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate()).getTime();
  const hasta = desde + 24 * 60 * 60 * 1000;
  return actividades
    .filter((a) => new Date(a.start_at).getTime() < hasta && new Date(a.end_at).getTime() > desde)
    .sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.start_at.localeCompare(b.start_at))
    .map((a) => ({
      id: a.id,
      titulo: a.title,
      inicio: a.start_at,
      fin: a.end_at,
      todoElDia: a.all_day,
      hora: a.all_day ? '' : hora(new Date(a.start_at)),
      color: a.color ?? '',
    }));
}

/** Lo que se ve ahora: las de todo el día y las que aún no terminan, hasta `MAX_ACTIVIDADES`. */
export function actividadesPorVenir(dia: readonly ActividadDeWidget[], ahora: Date): ActividadDeWidget[] {
  return dia.filter((a) => a.todoElDia || new Date(a.fin).getTime() > ahora.getTime()).slice(0, MAX_ACTIVIDADES);
}

/**
 * El libro que se sigue leyendo: el último que tuvo una sesión de lectura (o el último que se movió) y que no está
 * terminado ni sin empezar. Un Journal no cuenta: no se "lee" como un libro.
 */
export function libroEnCurso(items: readonly LibraryItem[], sesiones: readonly Pick<LibraryReadingSession, 'item_id' | 'started_at'>[]): LibraryItem | null {
  const enCurso = items.filter((i) => i.kind !== 'journal' && i.progress > 0 && i.progress < 0.995);
  if (!enCurso.length) return null;
  const ultimaSesion = new Map<string, string>();
  for (const s of sesiones) {
    const antes = ultimaSesion.get(s.item_id);
    if (!antes || s.started_at > antes) ultimaSesion.set(s.item_id, s.started_at);
  }
  const cuando = (i: LibraryItem) => ultimaSesion.get(i.id) ?? i.updated_at;
  return [...enCurso].sort((a, b) => cuando(b).localeCompare(cuando(a)))[0] ?? null;
}

/** La lista del widget: la primera fijada, o si no hay, la que se tocó más reciente con algo pendiente. */
export function listaDelWidget(listas: readonly KaviList[]): KaviList | null {
  const vivas = listas.filter((l) => !l.is_archived);
  const fijada = vivas.filter((l) => l.is_pinned).sort((a, b) => a.sort_order - b.sort_order)[0];
  if (fijada) return fijada;
  return [...vivas].filter((l) => l.pending_count > 0).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] ?? null;
}

/** Los pendientes de la lista, en su orden, sin los palomeados. */
export function pendientesDe(items: readonly ListItem[]): ListItem[] {
  return items.filter((i) => !i.completed_at).sort((a, b) => a.sort_order - b.sort_order);
}

/** Lo que el widget muestra de una lista: hasta `MAX_PENDIENTES` y "+n más". */
export function listaParaWidget(lista: KaviList, items: readonly ListItem[], mas: (n: number) => string): ListaDeWidget {
  const pendientes = pendientesDe(items);
  const quedan = pendientes.length - MAX_PENDIENTES;
  return {
    id: lista.id,
    nombre: lista.name,
    color: lista.color,
    pendientes: pendientes.slice(0, MAX_PENDIENTES).map((i) => ({ id: i.id, titulo: i.title })),
    mas: quedan > 0 ? mas(quedan) : '',
  };
}

/** Palomear desde el widget: el pendiente se va de la foto al momento, antes de que llegue al servidor. */
export function sinPendiente(foto: FotoDeWidgets, itemId: string): FotoDeWidgets {
  if (!foto.lista) return foto;
  return { ...foto, lista: { ...foto.lista, pendientes: foto.lista.pendientes.filter((p) => p.id !== itemId) } };
}

/** Lee una foto guardada; si viene de otra versión o está rota, como si no hubiera. */
export function fotoValida(texto: string | null): FotoDeWidgets | null {
  if (!texto) return null;
  try {
    const f = JSON.parse(texto) as FotoDeWidgets;
    return f && f.version === 1 && typeof f.dias === 'object' && f.textos ? f : null;
  } catch {
    return null;
  }
}
