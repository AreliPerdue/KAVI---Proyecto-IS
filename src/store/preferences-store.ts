import { create } from 'zustand';

import { type Accesos, accesosValidos, DEFAULT_ACCESOS } from '@/constants/modules';
import type { ColorScheme } from '@/constants/theme';
import { type Language, type LanguagePreference, resolveLanguage, setLanguage } from '@/i18n/language';
import { type CalendarView, setTimeFormat, type TimeFormat } from '@/lib/dates';
import { conReciente, type PiezaDeAgregar, piezaValida, recientesValidas } from '@/lib/library/canvas-add';
import { type OrdenBiblioteca, ORDEN_POR_OMISION, ordenValido } from '@/lib/library/filters';
import { type FormaDeLeer, formasValidas, recordarForma } from '@/lib/library/reading-mode';
import { type PreferenciaDeTema, TEMA_POR_OMISION, temaValido } from '@/lib/library/reader-theme';
import { LAPIZ_POR_OMISION, lapizValido, type PreferenciaDeLapiz } from '@/lib/library/ink';
import { type VistaPdf, vistaValida } from '@/lib/library/pdf-view';
import { LUZ_POR_OMISION, luzValida, type PreferenciaDeLuz } from '@/lib/library/reader-light';
import { type PreferenciaDeTexto, TEXTO_POR_OMISION, textoValido } from '@/lib/library/reader-text';
import { type VistaDeSagas, VISTA_DE_SAGAS_POR_OMISION, vistaDeSagasValida } from '@/lib/library/series';
import { DEFAULT_LIBRARY_VIEW, type LibraryView, libraryViewValida } from '@/lib/library/shelf';
import { ALTO_DE_LOMOS_POR_OMISION, type AltoDeLomos, altoDeLomosValido } from '@/lib/library/spines';
import { getJson, setJson } from '@/lib/storage';

const PREFS_KEY = 'kavi.preferences';

/** `system` sigue al teléfono; las otras dos lo fijan (NFR-18). */
export type Appearance = 'system' | 'light' | 'dark';

/** KAVI nació en oscuro y se mantiene como punto de partida. */
export const DEFAULT_APPEARANCE: Appearance = 'dark';

/** Reloj de 24 h por omisión, que es lo habitual en es-MX. */
export const DEFAULT_TIME_FORMAT: TimeFormat = '24h';

/**
 * El reloj de quien nunca lo eligió sigue al idioma (spec 12, RF-I3): 24 h en español, 12 h en
 * inglés de EE. UU., que es lo que cada quien espera ver.
 */
export function timeFormatFor(language: Language): TimeFormat {
  return language === 'en' ? '12h' : DEFAULT_TIME_FORMAT;
}

/**
 * Vistas que aparecen en la pastilla del encabezado. Las demás viven en su menú y se
 * pueden fijar desde ahí (RF-C16). Arrancan las tres de siempre; tres días y agenda
 * quedan a un toque para quien las quiera a la mano.
 */
/** Cuántas fechas de "superpuesto" se guardan; de sobra para una barra de 20. */
const MAX_RECIENTES = 100;

export const DEFAULT_PINNED_VIEWS: CalendarView[] = ['day', 'week', 'month'];

type Prefs = {
  timeFormat: TimeFormat;
  /** `false` mientras la persona no haya tocado el ajuste: entonces el reloj sigue al idioma. */
  timeFormatChosen: boolean;
  language: LanguagePreference;
  lastWorkoutTitle: string | null;
  showWorkouts: boolean;
  showBirthdays: boolean;
  holidaysMx: boolean;
  holidaysUs: boolean;
  /** Falso solo hasta la primera vez que se abre la app. */
  visto: boolean;
  appearance: Appearance;
  colorblind: boolean;
  selfColor: string | null;
  pinnedViews: CalendarView[];
  accesos: Accesos;
  overlayRecientes: Record<string, string>;
  libraryView: LibraryView;
  libraryOrder: OrdenBiblioteca;
  librarySeriesView: VistaDeSagas;
  librarySpineHeights: AltoDeLomos;
  readingModes: Record<string, FormaDeLeer>;
  readerTheme: PreferenciaDeTema;
  readerText: PreferenciaDeTexto;
  readerLight: PreferenciaDeLuz;
  pdfViews: Record<string, VistaPdf>;
  readingLanguages: Language[];
  readerPen: PreferenciaDeLapiz;
  readerControlsPinned: boolean;
  recentColors: string[];
  recentCanvasPieces: PiezaDeAgregar[];
  boutiqueScheme: ColorScheme | null;
};

type PreferencesState = {
  timeFormat: TimeFormat;
  timeFormatChosen: boolean;
  /** Idioma de la interfaz (spec 12, RF-I1): el del sistema o uno fijo. */
  language: LanguagePreference;
  /**
   * Nombre del último entrenamiento al que se le puso uno. Se propone al crear el
   * siguiente, porque quien entrena suele repetir rutina —"Pierna", "Empuje A"— y
   * volver a escribirlo cada vez es trabajo que la app puede ahorrarse (RF-F7).
   */
  lastWorkoutTitle: string | null;
  /** Pintar los entrenamientos sueltos en el calendario (RF-F10). */
  showWorkouts: boolean;
  /** Pintar mi cumpleaños y el de mis contactos (RF-A10). */
  showBirthdays: boolean;
  /** Días festivos en el calendario (spec 04, RF-C22; T408): los de México prendidos por omisión, los de EE. UU. no. */
  holidaysMx: boolean;
  holidaysUs: boolean;
  setHolidays: (pais: 'mx' | 'us', mostrar: boolean) => void;
  /**
   * `false` solo la primera vez que alguien abre la app. Se usa para llevarla a
   * Perfil una vez —donde están el Nobi y el cumpleaños— en lugar de al calendario
   * vacío, que no dice qué hacer a continuación.
   */
  visto: boolean;
  /** Apariencia elegida: seguir al sistema, clara u oscura (NFR-18). */
  appearance: Appearance;
  /** Colores para daltonismo (spec 05, RF-T7): del dispositivo, apagado por omisión. */
  colorblind: boolean;
  /**
   * Mi color en el calendario superpuesto (RF-S15). `null` = automático, que es el
   * color de mi Nobi y, si no tengo, el azul. Va en el dispositivo y no en el perfil
   * porque es cómo **yo** me veo: a mis contactos los pinta su propia asignación.
   */
  selfColor: string | null;
  /** Vistas visibles en la pastilla del encabezado del calendario (RF-C16). */
  pinnedViews: CalendarView[];
  /** Los dos módulos de la barra del teléfono, después del Calendario (RF-N1). */
  accesos: Accesos;
  /**
   * Última vez (ISO) que superpuse el calendario de cada contacto (RF-S15b). Ordena la barra
   * de personas por recientes; vive en el dispositivo y no sale de él.
   */
  overlayRecientes: Record<string, string>;
  /** Vista de la librería de KAVI Library: portadas o lista (RF-BL4). */
  libraryView: LibraryView;
  /** Cómo se ordena la librería (RF-BL8), recordado como la vista. */
  libraryOrder: OrdenBiblioteca;
  /** Sagas apiladas o sueltas (RF-BL25), recordado como la vista. */
  librarySeriesView: VistaDeSagas;
  /** Alto de los lomos en el librero: variado o todos iguales (RF-BL2b). */
  librarySpineHeights: AltoDeLomos;
  /**
   * La forma de leer de cada libro (RF-BR8, T283), por id. Va en el dispositivo: en el teléfono se puede
   * preferir el scroll y en la web las páginas de lado. Sin entrada, scroll.
   */
  readingModes: Record<string, FormaDeLeer>;
  /** Los últimos colores usados en el lienzo creativo (13h, RF-CC12; T342), el más nuevo primero. */
  recentColors: string[];
  /** Las últimas piezas puestas desde el panel "Agregar" del lienzo (13h, RF-CC26; T391), la más nueva primero. */
  recentCanvasPieces: PiezaDeAgregar[];
  /** Tema del lector (RF-BH5): el mismo para todos los libros, aparte del tema de la app. */
  readerTheme: PreferenciaDeTema;
  readerText: PreferenciaDeTexto;
  /** Brillo y luz cálida al leer (spec 13g, RF-BX5 – RF-BX6; T322). */
  readerLight: PreferenciaDeLuz;
  /** La vista de cada PDF (13g, RF-BX10 – RF-BX11; T326): recorte y dobles partidas, por libro. */
  pdfViews: Record<string, VistaPdf>;
  /**
   * Los idiomas que la persona lee además del de la app (T339): con español, Definir manda a la RAE aunque la
   * app esté en inglés. Vacío = solo el de la app.
   */
  readingLanguages: Language[];
  setReadingLanguages: (idiomas: Language[]) => void;
  /** El lápiz del lector (T291): herramienta, color y grosor de cada una, y "solo lápiz". */
  readerPen: PreferenciaDeLapiz;
  setReaderPen: (lapiz: PreferenciaDeLapiz) => void;
  /** Lectura inmersiva (13b, RF-BR7c; T403): los controles del lector fijos a la vista. Por omisión, sueltos. */
  readerControlsPinned: boolean;
  setReaderControlsPinned: (fijos: boolean) => void;
  /**
   * La boutique de "Personalizar a Nobi" de día o de noche (spec 03, RF-A15). `null` = sigue el tema de la app;
   * al elegir, se queda así en este dispositivo sin cambiar el tema del resto de la app.
   */
  boutiqueScheme: ColorScheme | null;
  setBoutiqueScheme: (esquema: ColorScheme | null) => void;
  hydrated: boolean;
  setTimeFormat: (formato: TimeFormat) => void;
  setLanguage: (idioma: LanguagePreference) => void;
  setLastWorkoutTitle: (titulo: string | null) => void;
  setShowWorkouts: (mostrar: boolean) => void;
  setShowBirthdays: (mostrar: boolean) => void;
  marcarVisto: () => void;
  setAppearance: (valor: Appearance) => void;
  setColorblind: (encendido: boolean) => void;
  setSelfColor: (hex: string | null) => void;
  togglePinnedView: (view: CalendarView) => void;
  setAccesos: (accesos: Accesos) => void;
  marcarSuperpuesto: (userId: string) => void;
  setLibraryView: (vista: LibraryView) => void;
  setLibraryOrder: (orden: OrdenBiblioteca) => void;
  setLibrarySeriesView: (vista: VistaDeSagas) => void;
  setLibrarySpineHeights: (modo: AltoDeLomos) => void;
  setReadingMode: (itemId: string, forma: FormaDeLeer) => void;
  /** Un color usado en el lienzo: sube al principio de los recientes (máximo `MAX_COLORES_RECIENTES`). */
  addRecentColor: (hex: string) => void;
  /** Una pieza puesta desde el panel "Agregar": sube al principio de las recientes (T391). */
  addRecentCanvasPiece: (pieza: PiezaDeAgregar) => void;
  setReaderTheme: (tema: PreferenciaDeTema) => void;
  setReaderText: (texto: PreferenciaDeTexto) => void;
  setReaderLight: (luz: PreferenciaDeLuz) => void;
  setPdfView: (itemId: string, vista: VistaPdf) => void;
  hydrate: () => Promise<void>;
};

/**
 * Lo que ya eligió la persona en esta sesión, para que `hydrate` no lo pise.
 *
 * Leer del disco es asíncrono y en un teléfono tarda lo suficiente para que dé
 * tiempo a tocar un ajuste antes de que la lectura vuelva. Sin esto, `hydrate`
 * aplicaba el valor guardado encima del recién elegido y el cambio se deshacía
 * solo: se veía como que el ajuste «no funciona». En web no se notaba porque
 * `localStorage` responde en el mismo tick.
 */
const elegidoEnEstaSesion = new Set<keyof Prefs>();

/**
 * Preferencias de presentación que no dependen de la cuenta sino del dispositivo.
 *
 * Además de guardar el valor, cada cambio lo propaga a `lib/dates`, que es de
 * donde leen las funciones que formatean horas: así una sola llamada cambia el
 * reloj en el calendario, los recordatorios y el historial de entrenamientos a
 * la vez, sin tener que volver a renderizar nada a mano.
 */
export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  timeFormat: DEFAULT_TIME_FORMAT,
  timeFormatChosen: false,
  language: 'system',
  lastWorkoutTitle: null,
  showWorkouts: true,
  showBirthdays: true,
  holidaysMx: true,
  holidaysUs: false,
  visto: false,
  appearance: DEFAULT_APPEARANCE,
  colorblind: false,
  pinnedViews: DEFAULT_PINNED_VIEWS,
  selfColor: null,
  accesos: DEFAULT_ACCESOS,
  overlayRecientes: {},
  libraryView: DEFAULT_LIBRARY_VIEW,
  libraryOrder: ORDEN_POR_OMISION,
  librarySeriesView: VISTA_DE_SAGAS_POR_OMISION,
  librarySpineHeights: ALTO_DE_LOMOS_POR_OMISION,
  readingModes: {},
  recentColors: [],
  recentCanvasPieces: [],
  readerTheme: TEMA_POR_OMISION,
  readerText: TEXTO_POR_OMISION,
  readerLight: LUZ_POR_OMISION,
  pdfViews: {},
  readingLanguages: [],
  readerPen: LAPIZ_POR_OMISION,
  readerControlsPinned: false,
  boutiqueScheme: null,
  hydrated: false,

  setTimeFormat: (formato) => {
    elegidoEnEstaSesion.add('timeFormat');
    elegidoEnEstaSesion.add('timeFormatChosen');
    setTimeFormat(formato);
    set({ timeFormat: formato, timeFormatChosen: true });
    persistir({ ...get(), timeFormat: formato, timeFormatChosen: true });
  },

  setLanguage: (idioma) => {
    elegidoEnEstaSesion.add('language');
    const activo = resolveLanguage(idioma);
    // El reloj de quien nunca lo eligió sigue al idioma (RF-I3).
    const formato = get().timeFormatChosen ? get().timeFormat : timeFormatFor(activo);
    setTimeFormat(formato);
    setLanguage(activo);
    set({ language: idioma, timeFormat: formato });
    persistir({ ...get(), language: idioma, timeFormat: formato });
  },

  setLastWorkoutTitle: (titulo) => {
    elegidoEnEstaSesion.add('lastWorkoutTitle');
    const limpio = titulo?.trim() || null;
    set({ lastWorkoutTitle: limpio });
    persistir({ ...get(), lastWorkoutTitle: limpio });
  },

  setShowWorkouts: (mostrar) => {
    elegidoEnEstaSesion.add('showWorkouts');
    set({ showWorkouts: mostrar });
    persistir({ ...get(), showWorkouts: mostrar });
  },

  setShowBirthdays: (mostrar) => {
    elegidoEnEstaSesion.add('showBirthdays');
    set({ showBirthdays: mostrar });
    persistir({ ...get(), showBirthdays: mostrar });
  },

  setHolidays: (pais, mostrar) => {
    const clave = pais === 'mx' ? 'holidaysMx' : 'holidaysUs';
    elegidoEnEstaSesion.add(clave);
    set({ [clave]: mostrar });
    persistir({ ...get(), [clave]: mostrar });
  },

  setAppearance: (valor) => {
    elegidoEnEstaSesion.add('appearance');
    set({ appearance: valor });
    persistir({ ...get(), appearance: valor });
  },

  setColorblind: (encendido) => {
    elegidoEnEstaSesion.add('colorblind');
    set({ colorblind: encendido });
    persistir({ ...get(), colorblind: encendido });
  },

  setSelfColor: (hex) => {
    elegidoEnEstaSesion.add('selfColor');
    set({ selfColor: hex });
    persistir({ ...get(), selfColor: hex });
  },

  /**
   * Fija o quita una vista de la pastilla del encabezado (RF-C16).
   *
   * Nunca la deja vacía: sin ninguna vista fijada, el encabezado perdería su único
   * control para cambiar de vista y solo quedaría el menú. Se conserva el orden
   * canónico —día, tres días, semana, mes, agenda— en vez del orden en que se fueron
   * fijando, para que la pastilla no cambie de forma según cómo se configuró.
   */
  togglePinnedView: (view) => {
    const actuales = get().pinnedViews;
    const quitando = actuales.includes(view);
    if (quitando && actuales.length === 1) return;
    const orden: CalendarView[] = ['day', 'threeDays', 'week', 'month', 'agenda'];
    const siguiente = orden.filter((v) => (v === view ? !quitando : actuales.includes(v)));
    elegidoEnEstaSesion.add('pinnedViews');
    set({ pinnedViews: siguiente });
    persistir({ ...get(), pinnedViews: siguiente });
  },

  setAccesos: (accesos) => {
    elegidoEnEstaSesion.add('accesos');
    set({ accesos });
    persistir({ ...get(), accesos });
  },

  marcarSuperpuesto: (userId) => {
    elegidoEnEstaSesion.add('overlayRecientes');
    // Solo los más recientes: la barra muestra 20 y no hace falta guardar a todos para siempre.
    const siguiente = Object.fromEntries(
      Object.entries({ ...get().overlayRecientes, [userId]: new Date().toISOString() })
        .sort(([, a], [, b]) => b.localeCompare(a))
        .slice(0, MAX_RECIENTES),
    );
    set({ overlayRecientes: siguiente });
    persistir({ ...get(), overlayRecientes: siguiente });
  },

  setLibraryView: (vista) => {
    elegidoEnEstaSesion.add('libraryView');
    set({ libraryView: vista });
    persistir({ ...get(), libraryView: vista });
  },

  setLibraryOrder: (orden) => {
    elegidoEnEstaSesion.add('libraryOrder');
    set({ libraryOrder: orden });
    persistir({ ...get(), libraryOrder: orden });
  },

  setLibrarySeriesView: (vista) => {
    elegidoEnEstaSesion.add('librarySeriesView');
    set({ librarySeriesView: vista });
    persistir({ ...get(), librarySeriesView: vista });
  },

  setLibrarySpineHeights: (modo) => {
    elegidoEnEstaSesion.add('librarySpineHeights');
    set({ librarySpineHeights: modo });
    persistir({ ...get(), librarySpineHeights: modo });
  },

  addRecentColor: (hex) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    elegidoEnEstaSesion.add('recentColors');
    const color = hex.toUpperCase();
    const siguiente = [color, ...get().recentColors.filter((c) => c !== color)].slice(0, MAX_COLORES_RECIENTES);
    set({ recentColors: siguiente });
    persistir({ ...get(), recentColors: siguiente });
  },

  addRecentCanvasPiece: (pieza) => {
    if (!piezaValida(pieza)) return;
    elegidoEnEstaSesion.add('recentCanvasPieces');
    const siguiente = conReciente(get().recentCanvasPieces, pieza);
    set({ recentCanvasPieces: siguiente });
    persistir({ ...get(), recentCanvasPieces: siguiente });
  },

  setReadingMode: (itemId, forma) => {
    elegidoEnEstaSesion.add('readingModes');
    const siguiente = recordarForma(get().readingModes, itemId, forma);
    set({ readingModes: siguiente });
    persistir({ ...get(), readingModes: siguiente });
  },

  setReaderTheme: (tema) => {
    elegidoEnEstaSesion.add('readerTheme');
    set({ readerTheme: tema });
    persistir({ ...get(), readerTheme: tema });
  },

  setReaderText: (texto) => {
    elegidoEnEstaSesion.add('readerText');
    set({ readerText: texto });
    persistir({ ...get(), readerText: texto });
  },

  setReaderLight: (luz) => {
    elegidoEnEstaSesion.add('readerLight');
    set({ readerLight: luz });
    persistir({ ...get(), readerLight: luz });
  },

  setPdfView: (itemId, vista) => {
    elegidoEnEstaSesion.add('pdfViews');
    const pdfViews = { ...get().pdfViews, [itemId]: vista };
    set({ pdfViews });
    persistir({ ...get(), pdfViews });
  },

  setReaderControlsPinned: (fijos) => {
    elegidoEnEstaSesion.add('readerControlsPinned');
    set({ readerControlsPinned: fijos });
    persistir({ ...get(), readerControlsPinned: fijos });
  },

  setBoutiqueScheme: (esquema) => {
    elegidoEnEstaSesion.add('boutiqueScheme');
    set({ boutiqueScheme: esquema });
    persistir({ ...get(), boutiqueScheme: esquema });
  },

  setReaderPen: (lapiz) => {
    elegidoEnEstaSesion.add('readerPen');
    const limpio = lapizValido(lapiz);
    set({ readerPen: limpio });
    persistir({ ...get(), readerPen: limpio });
  },

  setReadingLanguages: (idiomas) => {
    elegidoEnEstaSesion.add('readingLanguages');
    const limpio = idiomasValidos(idiomas);
    set({ readingLanguages: limpio });
    persistir({ ...get(), readingLanguages: limpio });
  },

  marcarVisto: () => {
    if (get().visto) return;
    elegidoEnEstaSesion.add('visto');
    set({ visto: true });
    persistir({ ...get(), visto: true });
  },

  hydrate: async () => {
    if (get().hydrated) return;
    const prefs = await getJson<Prefs>(PREFS_KEY);

    /** Lo guardado solo se aplica si nadie lo cambió mientras se leía. */
    const guardado = <K extends keyof Prefs>(clave: K, valor: Prefs[K]): Prefs[K] =>
      elegidoEnEstaSesion.has(clave) ? (get()[clave] as Prefs[K]) : valor;

    const idioma = guardado('language', prefs?.language ?? 'system');
    const activo = resolveLanguage(idioma);
    // Quien guardó preferencias antes de la spec 12 no tiene `timeFormatChosen`. Un "12h" guardado
    // solo pudo venir de la persona, así que cuenta como elegido; un "24h" era el valor por omisión
    // y no prueba nada. Así nadie ve cambiar su reloj al actualizar.
    const elegido = guardado('timeFormatChosen', prefs?.timeFormatChosen ?? prefs?.timeFormat === '12h');
    const formato = elegido ? guardado('timeFormat', prefs?.timeFormat ?? DEFAULT_TIME_FORMAT) : timeFormatFor(activo);
    setTimeFormat(formato);
    setLanguage(activo);
    set({
      timeFormat: formato,
      timeFormatChosen: elegido,
      language: idioma,
      lastWorkoutTitle: guardado('lastWorkoutTitle', prefs?.lastWorkoutTitle ?? null),
      // Ausentes = activadas: son el comportamiento por defecto y quien ya tenía
      // preferencias guardadas no las vio nunca apagadas.
      showWorkouts: guardado('showWorkouts', prefs?.showWorkouts ?? true),
      showBirthdays: guardado('showBirthdays', prefs?.showBirthdays ?? true),
      holidaysMx: guardado('holidaysMx', prefs?.holidaysMx ?? true),
      holidaysUs: guardado('holidaysUs', prefs?.holidaysUs ?? false),
      pinnedViews: guardado('pinnedViews', prefs?.pinnedViews ?? DEFAULT_PINNED_VIEWS),
      visto: guardado('visto', prefs?.visto ?? false),
      appearance: guardado('appearance', prefs?.appearance ?? DEFAULT_APPEARANCE),
      colorblind: guardado('colorblind', prefs?.colorblind === true),
      selfColor: guardado('selfColor', prefs?.selfColor ?? null),
      accesos: guardado('accesos', accesosValidos(prefs?.accesos)),
      overlayRecientes: guardado('overlayRecientes', prefs?.overlayRecientes ?? {}),
      libraryView: guardado('libraryView', libraryViewValida(prefs?.libraryView)),
      libraryOrder: guardado('libraryOrder', ordenValido(prefs?.libraryOrder)),
      librarySeriesView: guardado('librarySeriesView', vistaDeSagasValida(prefs?.librarySeriesView)),
      librarySpineHeights: guardado('librarySpineHeights', altoDeLomosValido(prefs?.librarySpineHeights)),
      readingModes: guardado('readingModes', formasValidas(prefs?.readingModes)),
      readerTheme: guardado('readerTheme', temaValido(prefs?.readerTheme)),
      readerText: guardado('readerText', textoValido(prefs?.readerText)),
      readerLight: guardado('readerLight', luzValida(prefs?.readerLight)),
      pdfViews: guardado('pdfViews', Object.fromEntries(Object.entries(prefs?.pdfViews ?? {}).map(([k, v]) => [k, vistaValida(v)]))),
      readingLanguages: guardado('readingLanguages', idiomasValidos(prefs?.readingLanguages)),
      readerPen: guardado('readerPen', lapizValido(prefs?.readerPen)),
      readerControlsPinned: guardado('readerControlsPinned', prefs?.readerControlsPinned === true),
      recentColors: guardado('recentColors', coloresValidos(prefs?.recentColors)),
      recentCanvasPieces: guardado('recentCanvasPieces', recientesValidas(prefs?.recentCanvasPieces)),
      boutiqueScheme: guardado('boutiqueScheme', prefs?.boutiqueScheme === 'light' || prefs?.boutiqueScheme === 'dark' ? prefs.boutiqueScheme : null),
      hydrated: true,
    });
    // Lo elegido antes de hidratar se guardo con el resto de valores por omision;
    // ahora que estan los reales, se reescribe el conjunto completo.
    if (elegidoEnEstaSesion.size) persistir(get());
  },
}));

/** Se guarda el conjunto entero: son dos claves y así no pueden desincronizarse. */
function persistir(
  estado: Pick<PreferencesState, 'timeFormat' | 'timeFormatChosen' | 'language' | 'lastWorkoutTitle' | 'showWorkouts' | 'showBirthdays' | 'holidaysMx' | 'holidaysUs' | 'visto' | 'appearance' | 'colorblind' | 'selfColor' | 'pinnedViews' | 'accesos' | 'overlayRecientes' | 'libraryView' | 'libraryOrder' | 'librarySeriesView' | 'librarySpineHeights' | 'readingModes' | 'readerTheme' | 'readerText' | 'readerLight' | 'pdfViews' | 'readingLanguages' | 'readerPen' | 'readerControlsPinned' | 'recentColors' | 'recentCanvasPieces' | 'boutiqueScheme'>,
): void {
  void setJson(PREFS_KEY, {
    timeFormat: estado.timeFormat,
    timeFormatChosen: estado.timeFormatChosen,
    language: estado.language,
    lastWorkoutTitle: estado.lastWorkoutTitle,
    showWorkouts: estado.showWorkouts,
    showBirthdays: estado.showBirthdays,
    holidaysMx: estado.holidaysMx,
    holidaysUs: estado.holidaysUs,
    pinnedViews: estado.pinnedViews,
    visto: estado.visto,
    appearance: estado.appearance,
    colorblind: estado.colorblind,
    selfColor: estado.selfColor,
    accesos: estado.accesos,
    overlayRecientes: estado.overlayRecientes,
    libraryView: estado.libraryView,
    libraryOrder: estado.libraryOrder,
    librarySeriesView: estado.librarySeriesView,
    librarySpineHeights: estado.librarySpineHeights,
    readingModes: estado.readingModes,
    readerTheme: estado.readerTheme,
    readerText: estado.readerText,
    readerLight: estado.readerLight,
    pdfViews: estado.pdfViews,
    readingLanguages: estado.readingLanguages,
    readerPen: estado.readerPen,
    readerControlsPinned: estado.readerControlsPinned,
    recentColors: estado.recentColors,
    recentCanvasPieces: estado.recentCanvasPieces,
    boutiqueScheme: estado.boutiqueScheme,
  } satisfies Prefs);
}

/** Cuántos colores recientes se recuerdan (T342). */
export const MAX_COLORES_RECIENTES = 12;

/** Solo HEX, en mayúscula, sin repetir y hasta `MAX_COLORES_RECIENTES`. */
function coloresValidos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set<string>();
  for (const c of valor) if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) vistos.add(c.toUpperCase());
  return [...vistos].slice(0, MAX_COLORES_RECIENTES);
}

/** Solo español e inglés, sin repetir (T339). */
function idiomasValidos(valor: unknown): Language[] {
  if (!Array.isArray(valor)) return [];
  return (['es', 'en'] as const).filter((l) => valor.includes(l));
}
