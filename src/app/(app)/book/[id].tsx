import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { BookOpen, ChevronDown, ChevronLeft, ChevronUp, GalleryHorizontal, LayoutGrid, Maximize, Minimize, NotebookText, Pencil, Pin, Radio, Rows3, Search, Shrink, TableOfContents, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnnotationToolbar } from '@/components/library/annotation-toolbar';
import { AnnotationsSheet } from '@/components/library/annotations-sheet';
import { BookmarkRail } from '@/components/library/bookmark-rail';
import { BookmarkSheet, type CambioDeSeparador } from '@/components/library/bookmark-sheet';
import { DefineSheet } from '@/components/library/define-sheet';
import { HighlightSheet, type CambioDeSubrayado } from '@/components/library/highlight-sheet';
import { type CambioDeEstilo, PegadoStyleSheet } from '@/components/library/pegado-style-sheet';
import { JournalPagesGrid } from '@/components/library/journal-pages-grid';
import { ReaderEngine, type ReaderEngineHandle } from '@/components/library/reader-engine';
import { LADO_DEL_BOTON, ReaderFab } from '@/components/library/reader-fab';
import { ReaderProgress } from '@/components/library/reader-progress';
import { useDuracion } from '@/components/library/reading-summary';
import { ReaderLightPicker } from '@/components/library/reader-light-picker';
import { ReaderPdfViewPicker } from '@/components/library/reader-pdf-view-picker';
import { ReaderTextPicker } from '@/components/library/reader-text-picker';
import { entradaActual, ReaderTocSheet } from '@/components/library/reader-toc-sheet';
import { ReaderThemePicker } from '@/components/library/reader-theme-picker';
import { SelectionBar } from '@/components/library/selection-bar';
import { PenSheet } from '@/components/library/pen-sheet';
import { CardChooserSheet } from '@/components/library/card-chooser-sheet';
import { CardPeek } from '@/components/library/card-peek';
import { PenToolbar } from '@/components/library/pen-toolbar';
import { CreateStickerSheet, type StickerHecho } from '@/components/library/create-sticker-sheet';
import { type StickerElegible, StickerSheet } from '@/components/library/sticker-sheet';
import { AppText, Button, IconButton, Segmented, Sheet, Toggle } from '@/components/ui';
import { type NombreDeSticker } from '@/constants/stickers';
import { Fonts, IconSize, IconStroke, MinTouchTarget, Radius, Spacing, Typography } from '@/constants/theme';
import { useAnnotationEditor, useAnnotationImageUrls, useAnnotations, useClubAnnotationsLive, useUploadAnnotationImage } from '@/hooks/use-annotations';
import { useReadingSessions, useReadingTimer } from '@/hooks/use-reading-sessions';
import { useFuentesDeLienzos } from '@/hooks/use-canvas-sources';
import { useCanvases } from '@/hooks/use-canvases';
import { useStickerPacks, useStickerSources } from '@/hooks/use-sticker-packs';
import { idPropio, useCreateUserSticker, useRemoveUserSticker, useStickersDeOtros, useUserStickerImages, useUserStickers, useUserStickerSources } from '@/hooks/use-user-stickers';
import { usePantallaCompleta } from '@/hooks/use-full-screen';
import { useLecturaInmersiva } from '@/hooks/use-immersive-reading';
import { usePantallaCompletaDelNavegador } from '@/hooks/use-browser-fullscreen';
import { useLibrarySync } from '@/hooks/use-library-sync';
import { useAbrirCopiaLocal } from '@/hooks/use-local-book';
import { useCreateClip } from '@/hooks/use-clips';
import { useCards, useCardTemplates } from '@/hooks/use-cards';
import { useClubProgress, useClubs } from '@/hooks/use-clubs';
import { useClubLive } from '@/hooks/use-club-live';
import { ClubLiveBar } from '@/components/library/club-live-bar';
import { usePeopleColors } from '@/hooks/use-connections';
import { useLibraryFileUrl, useLibraryItem, useLibraryItems, useSaveReadingPosition, useSeries } from '@/hooks/use-library';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { uuidv4 } from '@/lib/gym/ids';
import { aMotor } from '@/lib/library/canvas';
import { paginasEnOrden, paraHojear, portadaValida, tapasDe } from '@/lib/library/journal';
import { colorDeParte } from '@/lib/library/cover/parts';
import { prepararImagenPegada } from '@/lib/library/cover/prepare';
import { desdeCamara, desdeGaleria, PUEDE_TOMAR_FOTO } from '@/lib/library/cover/sources';
import {
  ANCHO_DE_POSTIT,
  colorDe,
  coloresRapidos,
  COLOR_DE_POSTIT,
  destinoDe,
  escalaDe,
  esPegado,
  type EstiloDeSubrayado,
  estiloDe,
  giroDe,
  lugarEnElLibro,
  palabraParaDefinir,
  quitados,
  separadorDe,
  separadorNuevo,
  rutaDeImagen,
  SE_PINTAN,
  stickerDe,
  textoDe,
  zAlFondo,
  zAlFrente,
  zNueva,
} from '@/lib/library/annotations';
import {
  type AnotacionEnMotor,
  type EntradaDeIndice,
  type VistaEnMotor,
  type PresenciaEnMotor,
  cambioDePosicion,
  type CodigoDeError,
  type FondoDePagina,
  type Herramienta,
  type MensajeDelMotor,
  type Posicion as LugarDeApertura,
  posicionGuardada,
} from '@/lib/library/reader-protocol';
import { lugarDeImagen, lugarDeSeleccion, posicionDeRuta } from '@/lib/library/clips';
import { lapizParaMotor, trazosDe } from '@/lib/library/ink';
import { alFinal, alInicio, plantillasVigentes } from '@/lib/library/cards';
import { autoresDelClub, autoria, conCapaDelClub, esDeOtroEnElClub, esMia } from '@/lib/library/club-annotations';
import { posicionParaSeguir } from '@/lib/library/club-live';
import { nombreParaElMotor, seLeeConFoliate } from '@/lib/library/formats';
import { COLOR_DE_LUZ, luzCalidaActiva, veloDeBrillo } from '@/lib/library/reader-light';
import { VISTA_POR_OMISION, vistaParaElMotor } from '@/lib/library/pdf-view';
import { faltaDelCapitulo, faltaDelLibro } from '@/lib/library/reading-remaining';
import { exportarAnotaciones, type FormatoDeExportacion } from '@/lib/library/export-notes';
import { nombreDeExportacion } from '@/lib/library/canvas-export';
import { shareTextFile } from '@/lib/share';
import { avisoAlAlcanzar, presenciaEnPagina } from '@/lib/library/club-presence';
import { FORMA_POR_OMISION, type FormaDeLeer } from '@/lib/library/reading-mode';
import { coloresDe } from '@/lib/library/reader-theme';
import { fuenteDeSticker, partesDeSticker } from '@/lib/library/sticker-packs';
import { etiquetaDeSaga, siguienteDeSaga } from '@/lib/library/series';
import { useAuth, useConfirm, useSnackbar } from '@/providers';
import { usePreferencesStore } from '@/store/preferences-store';
import type { LibraryAnnotation, LibraryLocator, UserSticker } from '@/types/domain';

/** Cuánto se espera sin moverse antes de guardar la posición: así no se escribe en cada página. */
const GUARDAR_MS = 1200;
/** Lectura inmersiva (RF-BR7c): el panel suelto se cierra solo tras este tiempo sin tocarlo. */
export const CIERRE_SOLO_MS = 4500;

type Posicion = Extract<MensajeDelMotor, { type: 'position' }>;

/**
 * El lector de KAVI Library (spec 13b, T279): PDF y EPUB, con su avance guardado, la barra para saltar y
 * la búsqueda dentro del libro. El libro lo pinta el motor web (`public/reader/`), en un WebView en el
 * teléfono y en un iframe en la web.
 *
 * Sin conexión (T285, RF-BR3): en el teléfono el libro se baja una vez y luego se lee de su copia, con
 * o sin red; el avance leído sin red sube al volver.
 *
 * Formas de leer (T283, T284; RF-BR5 – RF-BR8): scroll, páginas de lado o libro real, recordada por libro
 * en el dispositivo. Cambiarla no mueve el lugar. Fuera del scroll, el toque en el centro muestra u oculta
 * los controles (RF-BR7b). El libro real va a pantalla completa y arranca sin controles: solo el libro.
 *
 * Anotaciones (spec 13c, T286): lo pegado se pinta en la capa del motor; aquí se guarda (primero en la
 * cola del dispositivo), se deshace y se rehace, y abajo están las herramientas: pegar un post-it y, con
 * algo elegido, escribir, traer al frente, mandar atrás, bloquear y quitar. Arriba, el panel de lo anotado.
 */
/** El nombre de un sticker pegado, para leerlo en voz alta en la página (la cara: igual en todos los packs). */
function nombreDeSticker(a: LibraryAnnotation, nombres: Record<NombreDeSticker, string>): string | undefined {
  const cara = partesDeSticker(stickerDe(a) ?? '')?.nombre;
  return cara ? (nombres as Record<string, string>)[cara] : undefined;
}

/** El color de un separador nuevo: rojo, como un listón (después, el último que se usó). */
const COLORES_RAPIDOS_SEPARADOR = '#E24947';

export default function ReaderScreen() {
  const { id, ir, vivo } = useLocalSearchParams<{ id: string; ir?: string; vivo?: string }>();
  // Una pieza nueva arranca de cero (motor, posición, aviso del siguiente): al pasar al siguiente de
  // la saga se reemplaza la ruta y Expo Router puede reutilizar el componente.
  // `ir`: abrir en un lugar y no donde se quedó (desde Mis fragmentos, RF-BH21).
  // `vivo`: se entró desde el aviso de una sesión en vivo del club (T309): unirse al abrir.
  return <Lector key={id} id={id} irA={posicionDeRuta(ir)} unirseEnVivo={vivo === '1'} />;
}

function Lector({ id, irA, unirseEnVivo = false }: { id: string; irA?: LugarDeApertura; unirseEnVivo?: boolean }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tx = useT();
  const l = tx.library;
  const r = l.reader;

  const item = useLibraryItem(id);
  // Un Journal (13i; T364) se lee como un libro: portada, sus páginas y contraportada, sin archivo.
  const esJournal = item.data?.kind === 'journal';
  const ruta = item.data && !esJournal ? (item.data.pdf_path ?? item.data.file_path) : null;
  // En el teléfono el libro sale de su copia local; la dirección firmada solo la usa la web.
  const nativo = Platform.OS !== 'web';
  const url = useLibraryFileUrl(nativo ? null : ruta);
  const abrirCopia = useAbrirCopiaLocal();
  useLibrarySync();
  const guardar = useSaveReadingPosition();
  const todas = useLibraryItems();
  const sagas = useSeries();
  // Al terminar un libro de una saga, una vez por apertura, se ofrece el siguiente (RF-BL26).
  const [ofrecerSiguiente, setOfrecerSiguiente] = useState<'pendiente' | 'visible' | 'cerrado'>('pendiente');
  // Al terminarlo, una vez por apertura, se ofrece llenar su ficha si aún no tiene (13d, RF-BF6; T294).
  const [ofrecerFicha, setOfrecerFicha] = useState<'pendiente' | 'visible' | 'cerrado'>('pendiente');
  const [eligiendoFicha, setEligiendoFicha] = useState(false);
  const plantillasDeFicha = useCardTemplates();
  const fichas = useCards();

  const motor = useRef<ReaderEngineHandle>(null);
  const [abierto, setAbierto] = useState(false);
  // Las hojas de un Journal (T364): lo que ya trae cada una va debajo de lo anotado. "Páginas" las ve en miniatura.
  const lienzos = useCanvases(esJournal ? id : '');
  const portadaJ = esJournal && item.data ? portadaValida(item.data.journal) : null;
  const paginasJ = paginasEnOrden(lienzos.data ?? []);
  const tapasJ = tapasDe(lienzos.data ?? []);
  const hojasJ = portadaJ ? paraHojear(paginasJ, { portada: portadaJ, front: tapasJ.front, back: tapasJ.back }) : null;
  const fuentesJ = useFuentesDeLienzos(hojasJ?.doc.elements ?? []);
  const [verPaginas, setVerPaginas] = useState(false);
  const [error, setError] = useState<CodigoDeError | 'offline' | null>(null);
  const [posicion, setPosicion] = useState<(Posicion & { chapter?: string; total?: number; chapterMinutes?: number; bookMinutes?: number }) | null>(null);
  const [buscando, setBuscando] = useState(false);
  // El índice del libro (T323): lo manda el motor al abrir.
  const [indice, setIndice] = useState<EntradaDeIndice[]>([]);
  const [viendoIndice, setViendoIndice] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [resultado, setResultado] = useState<{ count: number; index: number; searching: boolean } | null>(null);

  const formaElegida = usePreferencesStore((s) => s.readingModes[id] ?? FORMA_POR_OMISION);
  // La vista de un PDF (T326): su recorte y si se parten las dobles páginas. Partidas, no hay libro real.
  const vistaGuardada = usePreferencesStore((s) => s.pdfViews[id]);
  const vistaPdf = vistaGuardada ?? VISTA_POR_OMISION;
  const setPdfView = usePreferencesStore((s) => s.setPdfView);
  const forma = formaElegida === 'book' && vistaPdf.partir ? 'paged' : formaElegida;
  const setForma = usePreferencesStore((s) => s.setReadingMode);
  const [eligiendoForma, setEligiendoForma] = useState(false);
  // El libro real arranca solo con el libro; las otras, con los controles a la vista.
  // Reintentar en el teléfono vuelve a intentar bajar la copia (el efecto de abrir corre de nuevo).
  const [intento, setIntento] = useState(0);
  // Lectura inmersiva (RF-BR7c; T402): en el teléfono, la tableta y la web táctil, siempre arranca solo con el libro y
  // un botón; los controles van en un panel que se abre (`!ocultos`) o se fija (`fijos`, recordado en el aparato).
  const inmersiva = useLecturaInmersiva();
  const fijos = usePreferencesStore((s) => s.readerControlsPinned);
  const setFijos = usePreferencesStore((s) => s.setReaderControlsPinned);
  // En la web táctil, esconder la barra del navegador (RF-BR7d): donde el navegador lo deja.
  const navegador = usePantallaCompletaDelNavegador();
  const [ocultos, setOcultos] = useState(forma === 'book' || inmersiva);

  // Tiempo de lectura (RF-BR11): una sesión desde que abre el libro; el total suma las guardadas.
  const tiempo = useReadingTimer(id, abierto);
  const sesiones = useReadingSessions();
  const duracion = useDuracion();
  const segundosLeidos =
    (sesiones.data ?? []).filter((x) => x.item_id === id && x.id !== tiempo.sesionId).reduce((suma, x) => suma + x.seconds, 0) + tiempo.segundos;

  const { userId } = useAuth();
  // Club de lectura (13f, T307): en una copia de club se ve y se anota con los demás miembros.
  const clubId = item.data?.club_id ?? null;
  const [verClub, setVerClub] = useState(true);
  const [compartirNuevo, setCompartirNuevo] = useState(true);
  const anotaciones = useAnnotations(id, clubId);
  useClubAnnotationsLive(id, clubId);
  const editor = useAnnotationEditor(id, { clubId, compartir: compartirNuevo });
  const clubes = useClubs();
  const coloresDePersonas = usePeopleColors();
  // Sesión en vivo del club (RF-BC10 – RF-BC14; T309): quien sigue llega a donde va quien dirige.
  const vivo = useClubLive({
    clubId,
    yo: userId && clubId ? { id: userId, nombre: clubes.members.find((m) => m.club_id === clubId && m.person_id === userId)?.profile?.display_name ?? '' } : null,
    libro: item.data?.title ?? '',
    // Mi lugar en vivo para el "Aquí va" de los demás (RF-BC9b), solo si dejo ver por dónde voy.
    mostrarAvance: clubes.members.find((m) => m.club_id === clubId && m.person_id === userId)?.shows_progress === true,
    alMover: (pos) => motor.current?.send({ type: 'goTo', ...pos }),
    alSenalar: (locator) => motor.current?.send({ type: 'flash', locator }),
  });
  const unidoAlAbrir = useRef(false);
  const { hay: hayEnVivo, enSesion: estoyEnVivo, unirme: unirmeEnVivo } = vivo;
  useEffect(() => {
    if (!unirseEnVivo || unidoAlAbrir.current || !hayEnVivo || estoyEnVivo) return;
    unidoAlAbrir.current = true;
    unirmeEnVivo();
  }, [unirseEnVivo, hayEnVivo, estoyEnVivo, unirmeEnVivo]);
  // Por dónde van los demás (RF-BC9; T308): su inicial en la barra de avance.
  const avanceDelClub = useClubProgress(clubId);
  const sinNombre = tx.library.annotations.club.someone;
  const miembrosDelClub = clubes.members;
  const autores = useMemo(
    () => autoresDelClub(clubId ? miembrosDelClub.filter((m) => m.club_id === clubId) : [], coloresDePersonas, sinNombre),
    [clubId, miembrosDelClub, coloresDePersonas, sinNombre],
  );
  // "Aquí va Ana" en la página, como en Canva (RF-BC9b; T380): fuera de la sesión en vivo, la página donde va cada
  // quien lleva su marco y su etiqueta. Se manda al motor solo si cambió.
  const tp = tx.library.clubs.presence;
  const enPagina =
    clubId && !vivo.enSesion
      ? presenciaEnPagina({
          yo: userId,
          esEpub: seLeeConFoliate(item.data?.kind),
          presentes: vivo.presentes,
          avance: avanceDelClub.data ?? [],
          miembros: miembrosDelClub.filter((m) => m.club_id === clubId),
          autores,
          textos: tp,
        })
      : [];
  const clavePresencia = JSON.stringify(enPagina);
  useEffect(() => {
    if (abierto) motor.current?.send({ type: 'presence', items: JSON.parse(clavePresencia) as PresenciaEnMotor[] });
  }, [abierto, clavePresencia]);
  // A quién ya le dije "Alcanzaste a…" desde que abrí el libro.
  const saludados = useRef<Set<string>>(new Set());
  const presenciaActual = useRef(enPagina);
  useEffect(() => {
    presenciaActual.current = enPagina;
  });
  const [herramienta, setHerramienta] = useState<Herramienta>(null);
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  // De qué pegado se elige el color (T289); y la imagen lista para pegar, que espera el toque en la página.
  const [estiloDeId, setEstiloDeId] = useState<string | null>(null);
  const [imagenPorPegar, setImagenPorPegar] = useState<{ jpeg: Uint8Array; ar: number; vistaPrevia: string } | null>(null);
  const [eligiendoImagen, setEligiendoImagen] = useState(false);
  // El sticker que espera el toque en la página (T290): uno nuevo de la colección o uno que vuelve de la charola.
  const [eligiendoSticker, setEligiendoSticker] = useState(false);
  const [stickerPorPegar, setStickerPorPegar] = useState<{ sticker: StickerElegible; devolver?: LibraryAnnotation } | null>(null);
  // Mientras una imagen recién pegada sube, se ve con su copia local.
  const [vistasPrevias, setVistasPrevias] = useState<ReadonlyMap<string, string>>(new Map());
  const subirImagen = useUploadAnnotationImage();
  const avisarError = useSnackbar();
  const [verPanel, setVerPanel] = useState(false);
  // El color del último post-it guardado: el siguiente sale de ese color.
  const ultimoColor = useRef(COLOR_DE_POSTIT);
  const ultimoColorDeSeparador = useRef(COLORES_RAPIDOS_SEPARADOR);
  // Con la capa del club oculta (RF-BC7) solo queda lo mío.
  const todasLasAnotaciones = anotaciones.data;
  const lista = useMemo(() => (todasLasAnotaciones ? conCapaDelClub(todasLasAnotaciones, userId, verClub) : undefined), [todasLasAnotaciones, userId, verClub]);
  // La barra de lo elegido es para lo pegado; un subrayado tocado abre su hoja.
  const elegida = lista?.find((a) => a.id === seleccionId) ?? null;
  const seleccionada = elegida && esPegado(elegida) ? elegida : null;
  const subrayado = elegida?.kind === 'highlight' ? elegida : null;
  const separador = elegida?.kind === 'bookmark' ? elegida : null;
  const deEstilo = lista?.find((a) => a.id === estiloDeId) ?? null;
  const urlsDeImagenes = useAnnotationImageUrls(lista);
  const nombresDeStickers = tx.library.stickers.names;
  // Los stickers de la tienda pegados en este libro (T338): cómo los ve el lector (sin red, de su copia).
  const packsDeStickers = useStickerPacks();
  // Los stickers propios (T335): su imagen para la hoja y para el lector.
  const misStickers = useUserStickers();
  const imagenesPropias = useUserStickerImages(misStickers.data);
  const fuentesPropias = useUserStickerSources(
    (lista ?? []).filter((a) => a.kind === 'sticker' && !a.removed).map((a) => stickerDe(a) ?? ''),
    imagenesPropias,
  );
  // Y los propios que pegaron otros miembros del club (T307).
  const fuentesAjenas = useStickersDeOtros(lista, userId);
  const fuentesDeMios = useMemo(() => new Map([...fuentesAjenas, ...fuentesPropias]), [fuentesAjenas, fuentesPropias]);
  const crearSticker = useCreateUserSticker();
  const borrarSticker = useRemoveUserSticker();
  const confirmar = useConfirm();
  const [creandoSticker, setCreandoSticker] = useState(false);
  // Lo que se le pidió al motor para hacer un sticker: se cumple cuando contesta `outline`.
  const pedidosDeContorno = useRef(new Map<string, { resolver: (h: StickerHecho) => void; fallar: () => void }>());
  const fuentesDeStickers = useStickerSources(
    (lista ?? []).filter((a) => a.kind === 'sticker' && !a.removed && !stickerDe(a)?.startsWith('nobi-pink/')).map((a) => stickerDe(a) ?? ''),
    packsDeStickers.data?.packs,
  );

  // Texto seleccionado (RF-BH7 – RF-BH9): qué dice y dónde está, para subrayar, definir o copiar.
  const [seleccionTexto, setSeleccionTexto] = useState<{ text: string; locator: LibraryLocator } | null>(null);
  const [copiable, setCopiable] = useState(true);
  // Si el PDF trae texto (T327): sin texto (un escaneo) no se ofrece reacomodarlo.
  const [pdfConTexto, setPdfConTexto] = useState(false);
  const [idiomaLibro, setIdiomaLibro] = useState<string | null>(null);
  const [estiloSubrayado, setEstiloSubrayado] = useState<EstiloDeSubrayado>('highlight');
  const [ultimoSubrayado, setUltimoSubrayado] = useState<string | null>(null);
  const [definiendo, setDefiniendo] = useState<string | null>(null);
  const avisar = useSnackbar();
  // Fragmentos (RF-BH19 – RF-BH21; T317): con la herramienta de imagen puesta, la página espera el rectángulo.
  const [recortando, setRecortando] = useState(false);
  const crearFragmento = useCreateClip();
  // El lápiz (RF-BH11; T291): mientras se dibuja, su barra reemplaza a la de pegar. Lo elegido se recuerda.
  const [dibujando, setDibujando] = useState(false);
  const [ajustandoLapiz, setAjustandoLapiz] = useState(false);
  const lapiz = usePreferencesStore((s) => s.readerPen);
  const setLapiz = usePreferencesStore((s) => s.setReaderPen);

  // Abrir una sola vez por dirección firmada, en el lugar donde se quedó (RF-BL17).
  const abiertoCon = useRef<string | null>(null);
  useEffect(() => {
    const pieza = item.data;
    if (!pieza || !ruta) return;
    if (nativo) {
      // Una vez por libro (y otra si se reintenta): de la copia, o bajándola si aún no está.
      if (abiertoCon.current === ruta) return;
      abiertoCon.current = ruta;
      abrirCopia(pieza, ruta, forma, (m) => motor.current?.send(m), irA, seLeeConFoliate(pieza.kind) ? undefined : vistaParaElMotor(vistaPdf)).catch(() => setError('offline'));
      return;
    }
    if (!url.data || abiertoCon.current === url.data) return;
    abiertoCon.current = url.data;
    motor.current?.send({
      type: 'open',
      format: seLeeConFoliate(pieza.kind) ? 'epub' : 'pdf',
      url: url.data,
      name: nombreParaElMotor(pieza.file_path),
      position: irA ?? posicionGuardada(pieza),
      mode: forma,
      ...(seLeeConFoliate(pieza.kind) ? {} : { pdfView: vistaParaElMotor(vistaPdf) }),
    });
    // La forma con que se abre es la de ese momento; los cambios después van por `mode` (abajo).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.data, url.data, ruta, intento]);

  // Un Journal (T364): se abre con tantas hojas como tenga, donde se quedó, como un libro (no para componer).
  const hojasDelJournal = lienzos.data && portadaJ ? (hojasJ?.doc.pages ?? null) : null;
  const orientacionJ = portadaJ?.orientation;
  useEffect(() => {
    const pieza = item.data;
    if (!pieza || !hojasDelJournal || !orientacionJ) return;
    const clave = `journal:${hojasDelJournal}:${orientacionJ}`;
    if (abiertoCon.current === clave) return;
    abiertoCon.current = clave;
    motor.current?.send({ type: 'openCanvas', orientation: orientacionJ, pages: hojasDelJournal, mode: forma, canvas: false, position: irA ?? posicionGuardada(pieza) });
    // La forma con que se abre es la de ese momento; los cambios después van por `mode`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.data, hojasDelJournal, orientacionJ, intento]);
  // Y lo que trae cada hoja, con sus tapas y el color de cada página, cada vez que abre o cambia.
  const baseJ = hojasJ && portadaJ ? aMotor(hojasJ.doc, fuentesJ.motor, portadaJ.edges) : null;
  const claveBase = baseJ ? JSON.stringify(baseJ) : '';
  const claveFondos = hojasJ ? JSON.stringify(hojasJ.fondos) : '';
  // El espiral o el hilo en el borde del lomo de cada hoja (13i §8; T371); tapa dura y blanda no llevan nada.
  const encuadernacionJ = portadaJ && (portadaJ.binding === 'spiral' || portadaJ.binding === 'sewn') ? portadaJ.binding : null;
  const colorDeEncuadernacion = portadaJ?.accent;
  useEffect(() => {
    if (!abierto || !claveBase) return;
    motor.current?.send({ type: 'baseLayer', items: JSON.parse(claveBase) as AnotacionEnMotor[] });
    motor.current?.send({ type: 'canvasBackground', color: null, pages: JSON.parse(claveFondos) as Record<string, FondoDePagina> });
    motor.current?.send({ type: 'binding', kind: encuadernacionJ, color: colorDeEncuadernacion, orientation: orientacionJ });
  }, [abierto, claveBase, claveFondos, encuadernacionJ, colorDeEncuadernacion, orientacionJ]);

  // El tema del lector (RF-BH5): al abrir y cada vez que cambia. Si el motor aún no está listo, espera en
  // su cola.
  const temaLectura = usePreferencesStore((s) => s.readerTheme);
  const { pagina: colorPagina, letra: colorLetra } = coloresDe(temaLectura);
  useEffect(() => {
    motor.current?.send({ type: 'theme', page: colorPagina, text: colorLetra });
  }, [colorPagina, colorLetra]);

  // Lo pegado, cada vez que cambia (guardar, deshacer, lo que llegó del servidor). El motor pinta lo que ya
  // sabe pintar; lo demás llega con su tarea (T287 – T291).
  useEffect(() => {
    if (!lista) return;
    // Lo de otro miembro del club lleva su inicial y su color (13f, RF-BC6; T307).
    const autorEnMotor = (a: LibraryAnnotation) => {
      const x = esDeOtroEnElClub(a, userId) ? autores.get(a.owner_id) : undefined;
      return x ? { author: { initial: x.inicial, color: x.color, name: x.nombre } } : {};
    };
    const items: AnotacionEnMotor[] = lista
      .filter((a) => !a.removed && SE_PINTAN.includes(a.kind))
      .map((a) => ({
        id: a.id,
        kind: a.kind,
        locator: a.locator,
        z: a.z,
        locked: a.locked,
        content: {
          color: colorDe(a) ?? undefined,
          text: textoDe(a),
          ...(a.kind === 'highlight' ? { style: estiloDe(a) } : {}),
          ...(a.kind === 'textbox' || a.kind === 'postit' ? { size: escalaDe(a) } : {}),
          ...(a.kind === 'postit'
            ? { rot: giroDe(a), ...(a.content.folded === true ? { folded: true } : {}), ...(trazosDe(a).length ? { strokes: trazosDe(a) } : {}) }
            : {}),
          ...(a.kind === 'bookmark' ? { ...separadorDe(a) } : {}),
          ...(a.kind === 'ink' ? { strokes: trazosDe(a) } : {}),
          ...autorEnMotor(a),
          ...(a.kind === 'image' ? { src: vistasPrevias.get(a.id) ?? urlsDeImagenes.get(rutaDeImagen(a) ?? '') ?? undefined, rot: giroDe(a) } : {}),
          ...(a.kind === 'sticker'
            ? { sticker: stickerDe(a) ?? undefined, rot: giroDe(a), label: nombreDeSticker(a, nombresDeStickers), src: fuenteDeSticker(stickerDe(a), fuentesDeStickers, packsDeStickers.data?.packs, fuentesDeMios) }
            : {}),
        },
      }));
    motor.current?.send({ type: 'annotations', items });
  }, [lista, vistasPrevias, urlsDeImagenes, nombresDeStickers, fuentesDeStickers, fuentesDeMios, autores, userId]);

  useEffect(() => {
    const medida =
      herramienta === 'image' && imagenPorPegar
        ? { ar: imagenPorPegar.ar }
        : herramienta === 'sticker' && stickerPorPegar
          ? stickerPorPegar.devolver
            ? { ar: stickerPorPegar.devolver.locator.ar ?? stickerPorPegar.sticker.ar, w: stickerPorPegar.devolver.locator.w }
            : { ar: stickerPorPegar.sticker.ar }
          : {};
    motor.current?.send({ type: 'tool', tool: herramienta, ...medida });
  }, [herramienta, imagenPorPegar, stickerPorPegar]);

  useEffect(() => {
    motor.current?.send({ type: 'clipTool', on: recortando });
  }, [recortando]);

  // El lápiz en el motor: puesto con la herramienta, el color (la tinta del tema si no se eligió) y el grosor.
  const lapizPuesto = dibujando && forma !== 'book';
  const tinta = colorLetra.toUpperCase();
  const lapizEnMotor = useRef(false);
  useEffect(() => {
    if (lapizPuesto) motor.current?.send({ type: 'pen', on: true, ...lapizParaMotor(lapiz, tinta) });
    else if (lapizEnMotor.current) motor.current?.send({ type: 'pen', on: false });
    lapizEnMotor.current = lapizPuesto;
  }, [lapizPuesto, lapiz, tinta]);

  // Letra y tamaño de un EPUB (RF-BH2, RF-BH3): al abrir y cada vez que cambian.
  const textoLectura = usePreferencesStore((s) => s.readerText);
  const setTextoLectura = usePreferencesStore((s) => s.setReaderText);
  // La vista del PDF (T326): cada vez que cambia, el motor rehace las páginas en el mismo lugar.
  const claveVista = JSON.stringify(vistaParaElMotor(vistaPdf));
  const esPdfAbierto = abierto && item.data?.kind === 'pdf';
  useEffect(() => {
    if (esPdfAbierto) motor.current?.send({ type: 'pdfView', ...(JSON.parse(claveVista) as VistaEnMotor) });
  }, [esPdfAbierto, claveVista]);
  // Brillo y luz cálida (T322): la luz cálida programada se revisa cada minuto mientras se lee.
  const luzLectura = usePreferencesStore((s) => s.readerLight);
  const [minuto, setMinuto] = useState(() => Date.now());
  useEffect(() => {
    if (luzLectura.horario !== 'sunset' && luzLectura.horario !== 'custom') return;
    const reloj = setInterval(() => setMinuto(Date.now()), 60_000);
    return () => clearInterval(reloj);
  }, [luzLectura.horario]);
  const luzCalida = luzCalidaActiva(luzLectura, new Date(minuto));
  // Y en un libro que se reacomoda, interlineado, márgenes y alineación (T321).
  const { tamano: tamanoLectura, letra: letraLectura, interlineado, margenes, alineacion } = textoLectura;
  useEffect(() => {
    motor.current?.send({ type: 'text', size: tamanoLectura, font: letraLectura, lineHeight: interlineado, margins: margenes, align: alineacion });
  }, [tamanoLectura, letraLectura, interlineado, margenes, alineacion]);
  // Cuánto está acercado el PDF o el libro real (RF-BH1): con más de 100 %, la pastilla para ajustar.
  const [zoom, setZoom] = useState(1);

  // Lo que miden las barras que van encima del libro. Hasta medirlas, lo que suelen medir: así el libro
  // real (que arranca sin controles) ya deja su lugar.
  const [barras, setBarras] = useState({ arriba: 52, abajo: 116 });
  const medirBarra = (lado: 'arriba' | 'abajo', alto: number) =>
    setBarras((b) => (Math.abs(b[lado] - alto) < 6 ? b : { ...b, [lado]: Math.round(alto) }));
  // La página se acomoda entre las barras (con o sin ellas a la vista), así nunca quedan encima del texto.
  // Antes que la forma: así el motor acomoda una sola vez, ya con el lugar de las barras.
  // En lectura inmersiva la página usa todo el alto; solo con el panel fijo se acomoda arriba de él (RF-BR7c).
  const reservaArriba = inmersiva ? 0 : forma !== 'scroll' ? barras.arriba : 0;
  const reservaAbajo = inmersiva ? (fijos ? barras.abajo : 0) : forma !== 'scroll' ? barras.abajo : 0;
  useEffect(() => {
    motor.current?.send({ type: 'insets', top: reservaArriba, bottom: reservaAbajo });
  }, [reservaArriba, reservaAbajo]);

  // Cambiar de forma con el libro abierto: el motor se queda en el mismo lugar (RF-BR8).
  const formaEnMotor = useRef(forma);
  useEffect(() => {
    if (!abierto || formaEnMotor.current === forma) return;
    formaEnMotor.current = forma;
    motor.current?.send({ type: 'mode', mode: forma });
  }, [abierto, forma]);

  // En la web, las flechas también pasan de página cuando el foco está fuera del libro (RF-BR7b); con el
  // foco dentro, las atiende el motor.
  useEffect(() => {
    if (Platform.OS !== 'web' || forma === 'scroll') return;
    const alTeclear = (e: KeyboardEvent) => {
      const destino = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || destino?.closest?.('input, textarea, [contenteditable="true"]')) return;
      const adelante = e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
      const atras = e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
      if (!adelante && !atras) return;
      e.preventDefault();
      motor.current?.send({ type: 'turn', step: adelante ? 1 : -1 });
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [forma]);

  const elegirForma = (nueva: FormaDeLeer) => {
    setForma(id, nueva);
    setOcultos(nueva === 'book');
    // En el libro real lo pegado solo se ve.
    if (nueva === 'book') {
      setHerramienta(null);
      setSeleccionId(null);
    }
    if (nueva === 'book') setEligiendoForma(false);
  };

  // Guardar la posición cuando la lectura se detiene, y al salir lo que haya quedado pendiente.
  const pendiente = useRef<{ timer: ReturnType<typeof setTimeout>; guardar: () => void } | null>(null);
  useEffect(
    () => () => {
      if (!pendiente.current) return;
      clearTimeout(pendiente.current.timer);
      pendiente.current.guardar();
    },
    [],
  );

  const alMensaje = (m: MensajeDelMotor) => {
    // Todo lo que llega del motor mientras se lee es señal de que se está leyendo (RF-BR11).
    if (m.type !== 'ready' && m.type !== 'error') tiempo.actividad();
    switch (m.type) {
      case 'toc':
        setIndice(m.items);
        return;
      case 'pdfText':
        setPdfConTexto(m.hasText);
        return;
      case 'cropAuto':
        // El recorte automático que calculó el motor (T326): impares y pares por separado.
        setPdfView(id, { ...vistaPdf, modo: 'auto', impar: m.odd, par: m.even, separado: true });
        return;
      case 'opened':
        setAbierto(true);
        setError(null);
        setCopiable(m.copiable !== false);
        setIdiomaLibro(m.lang ?? null);
        return;
      case 'presenceSeen': {
        const r = avisoAlAlcanzar(m.ids, saludados.current, presenciaActual.current, autores, tp);
        saludados.current = r.saludados;
        if (r.mensaje) avisar({ message: r.mensaje });
        return;
      }
      case 'position': {
        setPosicion(m);
        // Si dirijo la sesión en vivo, los demás vienen conmigo (T309).
        vivo.moverme(posicionParaSeguir(m, seLeeConFoliate(item.data?.kind)));
        const lugar = cambioDePosicion(m);
        tiempo.alMoverse({ locator: lugar.last_position, progress: lugar.progress });
        if (pendiente.current) clearTimeout(pendiente.current.timer);
        const hacer = () => {
          pendiente.current = null;
          guardar.mutate({ id, patch: cambioDePosicion(m) });
        };
        pendiente.current = { timer: setTimeout(hacer, GUARDAR_MS), guardar: hacer };
        if (cambioDePosicion(m).progress >= 1 && ofrecerSiguiente === 'pendiente') setOfrecerSiguiente('visible');
        // Un Journal no lleva ficha (T364).
        if (cambioDePosicion(m).progress >= 1 && ofrecerFicha === 'pendiente' && !esJournal) setOfrecerFicha('visible');
        return;
      }
      case 'search':
        setResultado({ count: m.count, index: m.index, searching: !!m.searching });
        return;
      case 'tap':
        setOcultos((o) => !o);
        return;
      case 'place':
        pegar(m.locator);
        return;
      case 'text': {
        // Lo escrito ahí mismo (T289): un cuadro de texto que se queda vacío se quita.
        const a = lista?.find((x) => x.id === m.id);
        if (!a) return;
        if (a.kind === 'textbox' && !m.text.trim()) editor.borrar(a);
        else if (m.text !== textoDe(a)) cambiar(a, { content: { ...a.content, text: m.text } });
        return;
      }
      case 'rotate': {
        const a = lista?.find((x) => x.id === m.id);
        if (a && !a.locked) cambiar(a, { content: { ...a.content, rot: m.rot } });
        return;
      }
      case 'select':
        setSeleccionId(m.id);
        return;
      case 'selection':
        setSeleccionTexto(m.text && m.locator ? { text: m.text, locator: m.locator } : null);
        return;
      case 'zoom':
        setZoom(m.level);
        return;
      case 'textSize':
        setTextoLectura({ ...textoLectura, tamano: m.size });
        return;
      case 'move': {
        const a = lista?.find((x) => x.id === m.id);
        if (a && !a.locked) cambiar(a, { locator: m.locator, ...(m.rot !== undefined ? { content: { ...a.content, rot: m.rot } } : {}) });
        return;
      }
      case 'fold': {
        const a = lista?.find((x) => x.id === m.id);
        if (a && a.kind === 'postit') cambiar(a, { content: { ...a.content, folded: m.folded } });
        return;
      }
      case 'outline': {
        const pedido = pedidosDeContorno.current.get(m.id);
        pedidosDeContorno.current.delete(m.id);
        if (!pedido) return;
        if (m.dataUrl && m.width && m.height) pedido.resolver({ dataUrl: m.dataUrl, ancho: m.width, alto: m.height });
        else pedido.fallar();
        return;
      }
      case 'edit':
        setSeleccionId(m.id);
        motor.current?.send({ type: 'write', id: m.id });
        return;
      case 'clip':
        if ('error' in m) avisar({ message: m.error === 'empty' ? tx.library.clips.emptyImage : tx.library.clips.failed });
        else guardarFragmentoDeImagen(m);
        return;
      case 'remove': {
        const a = lista?.find((x) => x.id === m.id);
        if (a?.kind === 'ink') editor.borrar(a);
        else if (a && esPegado(a)) quitar(a);
        return;
      }
      case 'ink': {
        // Un dibujo nuevo del lápiz (T291), hasta arriba de la capa.
        const t = ahora();
        editor.crear({ id: uuidv4(), item_id: id, owner_id: '', kind: 'ink', locator: m.locator, content: { strokes: m.strokes }, z: zNueva(lista ?? []), removed: false, locked: false, created_at: t, updated_at: t });
        return;
      }
      case 'inkChange': {
        // Un dibujo con menos trazos (sin ninguno, se quita) o lo dibujado dentro de un post-it (T291b).
        const a = lista?.find((x) => x.id === m.id);
        if (a?.kind === 'ink' && !m.strokes.length) editor.borrar(a);
        else if (a?.kind === 'ink' || (a?.kind === 'postit' && !a.locked)) cambiar(a, { content: { ...a.content, strokes: m.strokes } });
        return;
      }
      case 'undo':
        editor.deshacer();
        return;
      case 'error':
        setError(m.code);
        return;
    }
  };

  const marcasDelClub = (avanceDelClub.data ?? []).flatMap((x) => {
    const autor = x.person_id !== userId ? autores.get(x.person_id) : undefined;
    return autor ? [{ id: x.person_id, fraction: x.progress, color: autor.color, inicial: autor.inicial, nombre: autor.nombre }] : [];
  });

  /** Lo del club de lo elegido (RF-BC6 – RF-BC7): quién lo hizo y lo cambió, y si es mío, "Solo para mí". */
  const tc = tx.library.annotations.club;
  const deClub = (a: LibraryAnnotation | null) =>
    clubId && a
      ? {
          texto: autoria(a, userId, autores, tc),
          compartida: !!a.club_id,
          puedeCambiar: esMia(a, userId),
          onCambiar: () => cambiar(a, { club_id: a.club_id ? null : clubId }),
        }
      : undefined;
  const autoriaEnPanel = (a: LibraryAnnotation) => (clubId ? autoria(a, userId, autores, tc) : null);

  const ahora = () => new Date().toISOString();
  const cambiar = (a: LibraryAnnotation, cambio: Partial<LibraryAnnotation>) => editor.cambiar(a, { ...a, ...cambio, updated_at: ahora() });
  const elegir = (idElegido: string | null) => {
    setSeleccionId(idElegido);
    motor.current?.send({ type: 'select', id: idElegido });
  };

  /**
   * Pegar donde se tocó, según la herramienta (T286, T289): un post-it o un cuadro de texto quedan elegidos y
   * listos para escribir ahí mismo; una imagen se ve al instante con su copia local mientras sube. La
   * herramienta se apaga.
   */
  const pegar = (locator: LibraryAnnotation['locator']) => {
    const t = ahora();
    const nuevoId = uuidv4();
    const tipo = herramienta ?? 'postit';
    const base = { id: nuevoId, item_id: id, owner_id: '', z: zNueva(lista ?? []), removed: false, locked: false, created_at: t, updated_at: t };
    setHerramienta(null);
    if (tipo === 'sticker') {
      const elegido = stickerPorPegar;
      setStickerPorPegar(null);
      if (!elegido) return;
      // De la charola vuelve el mismo, con su tamaño y su giro, donde se tocó y hasta arriba.
      if (elegido.devolver) cambiar(elegido.devolver, { removed: false, locator, z: base.z });
      else editor.crear({ ...base, kind: 'sticker', locator, content: { sticker: elegido.sticker.id, rot: 0 } });
      elegir(elegido.devolver?.id ?? nuevoId);
      return;
    }
    if (tipo === 'image') {
      const imagen = imagenPorPegar;
      setImagenPorPegar(null);
      if (!imagen || !userId) return;
      const nueva: LibraryAnnotation = { ...base, kind: 'image', locator, content: { path: `${userId}/${id}/anotaciones/${nuevoId}.jpg`, rot: 0 } };
      setVistasPrevias((v) => new Map(v).set(nuevoId, imagen.vistaPrevia));
      editor.crear(nueva);
      elegir(nuevoId);
      subirImagen(id, nuevoId, imagen.jpeg).catch(() => {
        // Sin subir no hay imagen: se quita (sin paso de deshacer) y se dice por qué.
        editor.descartar(nueva);
        avisarError({ message: tx.library.annotations.imageFailed });
      });
      return;
    }
    const nuevo: LibraryAnnotation =
      tipo === 'textbox'
        ? { ...base, kind: 'textbox', locator, content: { text: '', color: colorLetra.toUpperCase(), size: 1 } }
        : { ...base, kind: 'postit', locator: { ...locator, w: locator.w ?? ANCHO_DE_POSTIT }, content: { color: ultimoColor.current, text: '' } };
    editor.crear(nuevo);
    elegir(nuevoId);
    motor.current?.send({ type: 'write', id: nuevoId });
  };

  /** Elegir la imagen para pegar (RF-BH12): en el teléfono, de la galería o la cámara; en la web, un archivo. */
  const elegirImagen = async (origen: 'galeria' | 'camara') => {
    setEligiendoImagen(false);
    try {
      const uri = origen === 'camara' ? await desdeCamara() : await desdeGaleria();
      if (!uri) return;
      const lista_ = await prepararImagenPegada(uri);
      setImagenPorPegar({ jpeg: lista_.jpeg, ar: lista_.alto / lista_.ancho, vistaPrevia: lista_.vistaPrevia });
      if (seleccionada) elegir(null);
      setHerramienta('image');
    } catch (e) {
      avisarError({ message: e instanceof Error ? e.message : tx.library.annotations.imageFailed });
    }
  };

  /** Color (y tamaño de letra en un cuadro de texto) de lo elegido. El color de un post-it se recuerda. */
  const guardarEstilo = ({ color, size }: CambioDeEstilo) => {
    const a = deEstilo;
    setEstiloDeId(null);
    if (!a) return;
    if (a.kind === 'postit') ultimoColor.current = color;
    if (color !== colorDe(a) || (size !== undefined && size !== escalaDe(a))) cambiar(a, { content: { ...a.content, color, ...(size !== undefined ? { size } : {}) } });
  };

  const alFrente = () => {
    const z = seleccionada && zAlFrente(lista ?? [], seleccionada.id);
    if (seleccionada && z != null) cambiar(seleccionada, { z });
  };
  const alFondo = () => {
    const z = seleccionada && zAlFondo(lista ?? [], seleccionada.id);
    if (seleccionada && z != null) cambiar(seleccionada, { z });
  };
  /**
   * Quitar lo elegido (el botón, o Supr y Retroceso). Un sticker no se tira: se va a la charola "Quitados"
   * (RF-BH13).
   */
  const quitar = (a: LibraryAnnotation | null = seleccionada) => {
    if (!a) return;
    if (a.kind === 'sticker') {
      cambiar(a, { removed: true });
      avisar({ message: tx.library.stickers.savedToRemoved });
    } else editor.borrar(a);
    elegir(null);
  };

  /** Que el motor haga el sticker (T335): recorta y pone el margen; contesta con `outline`. */
  const procesarSticker = (src: string, margen: number) =>
    new Promise<StickerHecho>((resolver, fallar) => {
      const pedido = uuidv4();
      pedidosDeContorno.current.set(pedido, { resolver, fallar: () => fallar(new Error('outline')) });
      motor.current?.send({ type: 'outline', id: pedido, src, margin: margen });
    });

  /** Guardar el sticker hecho en "Mis stickers" y dejarlo listo para pegar. */
  const guardarStickerPropio = (hecho: StickerHecho, margen: number) => {
    const nuevo = uuidv4();
    const ar = Math.min(4, Math.max(0.25, Math.round((hecho.alto / hecho.ancho) * 1000) / 1000));
    crearSticker.mutate(
      { id: nuevo, dataUrl: hecho.dataUrl, ar, margin: margen },
      {
        onSuccess: () => {
          setCreandoSticker(false);
          pegarSticker({ id: idPropio(nuevo), nombre: 'mine', ar, imagen: { uri: hecho.dataUrl } });
        },
        onError: () => avisar({ message: tx.library.stickers.createSaveFailed }),
      },
    );
  };

  const borrarStickerPropio = async (s: UserSticker) => {
    const ok = await confirmar({ title: tx.library.stickers.removeMine, message: tx.library.stickers.removeMineMessage, confirmLabel: tx.library.stickers.removeMineConfirm, destructive: true });
    if (ok) borrarSticker.mutate(s.id);
  };

  /** Elegir un sticker para pegar (T290): nuevo o de vuelta de la charola; luego se toca dónde va. */
  const pegarSticker = (sticker: StickerElegible, devolver?: LibraryAnnotation) => {
    setEligiendoSticker(false);
    setStickerPorPegar({ sticker, devolver });
    if (seleccionada) elegir(null);
    setHerramienta('sticker');
  };


  // Supr o Retroceso quitan lo pegado elegido (pedido de Areli, 14 oct). Con el foco en el libro lo atiende el
  // motor (`remove`); aquí, con el foco en la página de la app (después de tocar la barra) y sin hojas abiertas.
  const quitarConTecla = useRef<() => void>(() => undefined);
  useEffect(() => {
    quitarConTecla.current = () => {
      if (seleccionada && forma !== 'book') quitar(seleccionada);
    };
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Backspace' && e.key !== 'Delete') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Solo con el foco en ningún lado en particular: dentro de una hoja o un campo, la tecla es de ellos.
      const destino = e.target as HTMLElement | null;
      if (destino && destino !== document.body && destino.tagName !== 'IFRAME' && !destino.closest?.('[role="toolbar"]')) return;
      e.preventDefault();
      quitarConTecla.current();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []);

  /** Subrayar lo seleccionado con un color, en el estilo elegido (RF-BH7). */
  const subrayar = (color: string) => {
    if (!seleccionTexto) return;
    const t = ahora();
    editor.crear({
      id: uuidv4(),
      item_id: id,
      owner_id: '',
      kind: 'highlight',
      locator: seleccionTexto.locator,
      content: { color, style: estiloSubrayado, text: seleccionTexto.text },
      z: zNueva(lista ?? []),
      removed: false,
      locked: false,
      created_at: t,
      updated_at: t,
    });
    setUltimoSubrayado(color);
    soltarSeleccion();
  };

  const soltarSeleccion = () => {
    setSeleccionTexto(null);
    motor.current?.send({ type: 'clearSelection' });
  };

  const copiar = async () => {
    if (!seleccionTexto || !copiable) return;
    await Clipboard.setStringAsync(seleccionTexto.text);
    avisar({ message: tx.library.annotations.copied });
    soltarSeleccion();
  };

  /** Al terminar de guardar un fragmento: avisa, con un atajo a Mis fragmentos. */
  const fragmentoGuardado = {
    onSuccess: () =>
      avisar({ message: tx.library.clips.saved, actionLabel: tx.library.clips.see, onAction: () => router.push('/(app)/fragments') }),
    onError: (e: Error) => avisar({ message: e.message || tx.library.clips.failed }),
  };

  /** Guardar lo seleccionado como fragmento (RF-BH19). Si el libro no deja copiar, solo su lugar. */
  const guardarFragmentoDeTexto = () => {
    if (!seleccionTexto || !item.data) return;
    crearFragmento.mutate(
      {
        clip: {
          id: uuidv4(),
          item_id: id,
          book_title: item.data.title,
          kind: 'text',
          text: copiable ? seleccionTexto.text.slice(0, 5000) : null,
          locator: lugarDeSeleccion(seleccionTexto.locator, posicion?.fraction),
          ar: null,
        },
      },
      fragmentoGuardado,
    );
    soltarSeleccion();
  };

  /** El rectángulo que llegó del motor (RF-BH20): se guarda y la herramienta se quita. */
  const guardarFragmentoDeImagen = (m: Extract<MensajeDelMotor, { type: 'clip'; dataUrl: string }>) => {
    setRecortando(false);
    if (!item.data) return;
    crearFragmento.mutate(
      {
        clip: {
          id: uuidv4(),
          item_id: id,
          book_title: item.data.title,
          kind: 'image',
          text: null,
          locator: lugarDeImagen(m, posicion),
          ar: Math.round((m.height / m.width) * 10000) / 10000,
        },
        dataUrl: m.dataUrl,
      },
      fragmentoGuardado,
    );
  };

  const guardarSubrayado = (cambio: CambioDeSubrayado) => {
    const a = subrayado;
    elegir(null);
    if (!a) return;
    if (cambio.color !== colorDe(a) || cambio.style !== estiloDe(a) || cambio.note !== (typeof a.content.note === 'string' ? a.content.note : '')) {
      cambiar(a, { content: { ...a.content, color: cambio.color, style: cambio.style, note: cambio.note } });
      setUltimoSubrayado(cambio.color);
    }
  };

  /**
   * Poner un separador en la página que se lee (RF-BH15, T290): en el borde derecho, sin encimarse con otros de
   * esa página; queda elegido y abre su hoja para escoger borde, altura, color y palabra.
   */
  const ponerSeparador = () => {
    const pagina = posicion?.page;
    const locator: LibraryLocator | null = esEpub
      ? posicion?.cfi
        ? { cfi: posicion.cfi, x: 0, w: 0, fraction: posicion.fraction ?? 0 }
        : null
      : pagina
        ? { page: pagina, x: 0, y: 0, w: 0 }
        : null;
    if (!locator) return;
    const t = ahora();
    const id_ = uuidv4();
    const { edge, pos } = separadorNuevo(lista ?? [], (a) => (esEpub ? a.locator.cfi === locator.cfi : a.locator.page === locator.page));
    editor.crear({
      id: id_,
      item_id: id,
      owner_id: '',
      kind: 'bookmark',
      locator,
      content: { edge, pos, color: ultimoColorDeSeparador.current, label: '' },
      z: zNueva(lista ?? []),
      removed: false,
      locked: false,
      created_at: t,
      updated_at: t,
    });
    elegir(id_);
  };

  const guardarSeparador = (cambio: CambioDeSeparador) => {
    const a = separador;
    elegir(null);
    if (!a) return;
    ultimoColorDeSeparador.current = cambio.color;
    const antes = separadorDe(a);
    if (cambio.edge !== antes.edge || cambio.pos !== antes.pos || cambio.label !== antes.label || cambio.color !== colorDe(a)) {
      cambiar(a, { content: { ...a.content, ...cambio } });
    }
  };

  const quitarSeparador = () => {
    if (!separador) return;
    editor.borrar(separador);
    elegir(null);
  };

  const irASeparador = (idSeparador: string) => {
    const a = lista?.find((x) => x.id === idSeparador);
    const destino = a && destinoDe(a.locator);
    if (destino) motor.current?.send({ type: 'goTo', ...destino });
  };

  const quitarSubrayado = () => {
    if (!subrayado) return;
    editor.borrar(subrayado);
    elegir(null);
  };

  /** Desde el panel: ir a donde está y dejarlo elegido. */
  const irAAnotacion = (a: LibraryAnnotation) => {
    const destino = destinoDe(a.locator);
    setVerPanel(false);
    // La página de una anotación es la del archivo (T326): el motor sabe cuál se ve si las dobles están partidas.
    if (destino) motor.current?.send({ type: 'goTo', ...destino, ...('page' in destino ? { physical: true, x: a.locator.x } : {}) });
    if (forma !== 'book' && SE_PINTAN.includes(a.kind) && esPegado(a)) elegir(a.id);
  };

  const reintentar = () => {
    setError(null);
    setAbierto(false);
    abiertoCon.current = null;
    if (nativo) setIntento((n) => n + 1);
    else void url.refetch();
  };

  const esEpub = seLeeConFoliate(item.data?.kind);
  const total = posicion?.total ?? 0;
  const porPagina = !esEpub && total > 1;
  // Las pestañas del canto: todos los separadores, a la altura de su lugar en el libro.
  const pestanasDelCanto = (lista ?? [])
    .filter((a) => a.kind === 'bookmark' && !a.removed)
    .flatMap((a) => {
      const lugar = lugarEnElLibro(a, porPagina ? total : null);
      if (lugar === null) return [];
      const donde = typeof a.locator.page === 'number' ? l.progressPage(a.locator.page, total) : l.progressPercent(Math.round(lugar * 100));
      return [{ id: a.id, lugar, color: colorDe(a) ?? COLOR_DE_POSTIT, palabra: separadorDe(a).label, donde }];
    });

  // En PDF la barra va de la primera a la última página: su punto y su etiqueta salen de la misma
  // cuenta, para que "p. 4" en el texto sea la página 4 de verdad. En EPUB, la fracción del motor.
  const paginaEn = (f: number) => Math.min(total, Math.max(1, Math.round(f * (total - 1)) + 1));
  const fraccion = porPagina ? ((posicion?.page ?? 1) - 1) / (total - 1) : (posicion?.fraction ?? item.data?.progress ?? 0);
  // Con dos páginas a la vista (libro real), "pp. 2–3 de 340" mientras no se arrastre la barra.
  const etiqueta = (f: number) =>
    porPagina && forma === 'book' && f === fraccion && posicion?.pageEnd
      ? l.progressPages(posicion.page ?? 1, posicion.pageEnd, total)
      : porPagina
        ? l.progressPage(paginaEn(f), total) + (f === fraccion && posicion?.screens ? ` · ${l.progressScreen(posicion.screen ?? 1, posicion.screens)}` : '')
        : l.progressPercent(Math.round(f * 100));
  const saltar = (f: number) => motor.current?.send(porPagina ? { type: 'goTo', page: paginaEn(f) } : { type: 'goTo', fraction: f });
  /** Exportar subrayados y notas (13g, RF-BX9; T325): con su capítulo y página, a la hoja de compartir. */
  const exportarLoAnotado = async (formato: FormatoDeExportacion) => {
    const titulo = item.data?.title ?? '';
    const contenido = exportarAnotaciones({ titulo, autores: item.data?.authors ?? [], anotaciones: lista ?? [], indice, formato, textos: tx.library.annotations.exportFile });
    const nombre = nombreDeExportacion(titulo, 'kavi').replace(/\.png$/, formato === 'md' ? '.md' : '.txt');
    try {
      const r = await shareTextFile(contenido, nombre, formato === 'md' ? 'text/markdown' : 'text/plain');
      if (r === 'downloaded') avisar({ message: tx.library.annotations.exportDone });
    } catch (e) {
      avisar({ message: e instanceof Error ? e.message : tx.errors.cantShareFiles });
    }
  };
  // Cuánto falta del capítulo y del libro (13g, RF-BX8; T324), en un segundo renglón bajo la barra.
  const delCapitulo = faltaDelCapitulo({ pagina: porPagina ? posicion?.page : undefined, total: porPagina ? total : undefined, indice, minutosDelCapitulo: esEpub ? posicion?.chapterMinutes : undefined });
  const delLibro = faltaDelLibro({ fraccion, segundosLeidos, minutosDelLibro: esEpub ? posicion?.bookMinutes : undefined });
  const textoDeFalta =
    [
      delCapitulo ? ('paginas' in delCapitulo ? r.chapterPagesLeft(delCapitulo.paginas) : r.chapterMinutesLeft(delCapitulo.minutos)) : null,
      delLibro !== null ? r.bookLeft(duracion(delLibro)) : null,
    ]
      .filter(Boolean)
      .join(' · ') || undefined;

  const cerrarBusqueda = () => {
    setBuscando(false);
    setConsulta('');
    setResultado(null);
    motor.current?.send({ type: 'searchClear' });
  };

  const siguiente = item.data && ofrecerSiguiente === 'visible' ? siguienteDeSaga(item.data, todas.data ?? []) : null;

  // Las fichas del libro (RF-BF4): las de la portada y la primera página asoman al empezar; las de la última
  // página y la contraportada, al terminar. Sin ninguna, al terminar se ofrece llenarla (RF-BF6).
  const fichasDelLibro = (fichas.data ?? []).filter((f) => f.item_id === id);
  const vigentesDeFicha = plantillasVigentes(plantillasDeFicha.data ?? []);
  const alEmpezar = !!posicion && (posicion.page ? posicion.page <= 1 : posicion.fraction <= 0.01);
  const alTerminarlo = !!posicion && cambioDePosicion(posicion).progress >= 1;
  const asoman = abierto
    ? fichasDelLibro.flatMap((f) => {
        const p = plantillasDeFicha.data?.find((x) => x.id === f.template_id);
        return p && ((alEmpezar && alInicio(f.placement)) || (alTerminarlo && alFinal(f.placement))) ? [{ f, p }] : [];
      })
    : [];
  const ofrecerLlenar = abierto && !esJournal && ofrecerFicha === 'visible' && !fichasDelLibro.length && vigentesDeFicha.length > 0 && fichas.isSuccess;
  const abrirFicha = (plantilla: string) => router.push({ pathname: '/(app)/card/[itemId]', params: { itemId: id, plantilla } });
  const llenarFicha = () => {
    setOfrecerFicha('cerrado');
    if (vigentesDeFicha.length === 1) abrirFicha(vigentesDeFicha[0].id);
    else setEligiendoFicha(true);
  };
  const nombreSaga = siguiente?.series_id ? (sagas.data ?? []).find((x) => x.id === siguiente.series_id)?.name : undefined;

  const sinArchivo = item.isSuccess && !ruta && !esJournal;
  const mensajeError = sinArchivo
    ? r.noFile
    : error === 'offline'
      ? r.errorOffline
      : error === 'password'
        ? r.errorPassword
        : error === 'damaged'
          ? r.errorDamaged
          : error === 'network' || url.isError
            ? r.errorNetwork
            : error
              ? r.errorUnknown
              : null;

  // En scroll los controles siempre se ven: no hay centro que tocar para traerlos. Mientras abre o si
  // falla, tampoco se esconden: tiene que quedar cómo salir.
  // Con algo elegido o pegando, también: las herramientas tienen que estar a la mano.
  // En lectura inmersiva (RF-BR7c) también en scroll se ocultan, y fijos no se ocultan nunca.
  const controlesForzados = buscando || !abierto || !!mensajeError || !!seleccionada || !!herramienta || !!seleccionTexto;
  const controles = (inmersiva ? fijos : forma === 'scroll') || !ocultos || controlesForzados;
  // Lo que no deja que el panel se cierre solo: se está usando algo de él o hay una hoja abierta.
  const ocupado =
    controlesForzados ||
    !!seleccionId ||
    dibujando ||
    recortando ||
    viendoIndice ||
    verPanel ||
    eligiendoForma ||
    eligiendoSticker ||
    eligiendoImagen ||
    eligiendoFicha ||
    creandoSticker ||
    ajustandoLapiz ||
    !!estiloDeId ||
    !!definiendo;
  const [tocandoPanel, setTocandoPanel] = useState(false);
  const [toquesEnPanel, setToquesEnPanel] = useState(0);
  useEffect(() => {
    if (!inmersiva || fijos || ocultos || ocupado || tocandoPanel) return;
    const t = setTimeout(() => setOcultos(true), CIERRE_SOLO_MS);
    return () => clearTimeout(t);
  }, [inmersiva, fijos, ocultos, ocupado, tocandoPanel, toquesEnPanel]);
  const pantallaCompleta = forma === 'book' && abierto && !mensajeError;
  usePantallaCompleta(pantallaCompleta);
  // Fuera del scroll, los controles van encima del libro y no lo empujan: mostrarlos u ocultarlos (o que
  // aparezca un aviso de las herramientas) no cambia el tamaño de la página, así el EPUB no se vuelve a
  // acomodar ni el PDF se vuelve a pintar (T286).
  const superpuestos = forma !== 'scroll' || inmersiva;
  const [altoAbajo, setAltoAbajo] = useState(0);
  const [altoPanel, setAltoPanel] = useState(0);
  // En una pantalla baja y ancha (el teléfono acostado), el panel va en dos filas y no en tres: barra y herramientas
  // juntas, y la de avance abajo; así deja ver la página.
  const ventana = useWindowDimensions();
  const panelCompacto = ventana.height < 520 && ventana.width >= 640;
  // Lo que ocupan abajo el panel o el botón del lector (RF-BR7c): lo demás que flota (avisos, zoom, canto) va arriba.
  const ocupaAbajo = inmersiva ? (controles ? altoPanel + Spacing.sm : LADO_DEL_BOTON + 2 * Spacing.md) : superpuestos && controles && abierto ? altoAbajo : 0;

  const barraArriba = !controles ? null : buscando ? (
        <View style={styles.barra}>
          <View style={[styles.campo, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Search size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
            <TextInput
              autoFocus
              value={consulta}
              onChangeText={setConsulta}
              onSubmitEditing={() => motor.current?.send({ type: 'search', query: consulta })}
              placeholder={r.searchPlaceholder}
              placeholderTextColor={theme.textTertiary}
              returnKeyType="search"
              accessibilityLabel={r.search}
              style={[styles.entrada, { color: theme.text }]}
            />
            {resultado ? (
              <AppText variant="caption" color="textSecondary" tabular numberOfLines={1} style={styles.contador}>
                {resultado.searching ? r.searching : resultado.count === 0 ? r.searchNone : r.searchCount(resultado.index + 1, resultado.count)}
              </AppText>
            ) : null}
          </View>
          <IconButton label={r.previous} onPress={() => motor.current?.send({ type: 'searchStep', step: -1 })} disabled={!resultado?.count}>
            <ChevronUp size={IconSize.action} strokeWidth={IconStroke} color={resultado?.count ? theme.text : theme.textTertiary} />
          </IconButton>
          <IconButton label={r.next} onPress={() => motor.current?.send({ type: 'searchStep', step: 1 })} disabled={!resultado?.count}>
            <ChevronDown size={IconSize.action} strokeWidth={IconStroke} color={resultado?.count ? theme.text : theme.textTertiary} />
          </IconButton>
          <IconButton label={r.closeSearch} onPress={cerrarBusqueda}>
            <X size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
          </IconButton>
        </View>
      ) : (
        <View style={styles.barra}>
          <IconButton label={tx.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/library'))}>
            <ChevronLeft size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
          </IconButton>
          {inmersiva ? (
            // En el panel de la lectura inmersiva el título va en su propia línea: aquí no cabe junto a los botones.
            <View style={styles.titulo} />
          ) : (
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.titulo}>
              {item.data?.title ?? ''}
            </AppText>
          )}
          {esJournal ? (
            // Editar el Journal (T364): sus tapas, su material y sus páginas, aparte de leerlo.
            <IconButton label={tx.library.journal.edit} onPress={() => router.push({ pathname: '/(app)/journal/[id]', params: { id } })}>
              <Pencil size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
            </IconButton>
          ) : null}
          {!esJournal ? (
            <IconButton label={r.toc} onPress={() => setViendoIndice(true)} disabled={!abierto}>
              <TableOfContents size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            </IconButton>
          ) : null}
          <IconButton label={tx.library.annotations.panelA11y} onPress={() => setVerPanel(true)} disabled={!abierto}>
            <NotebookText size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
          </IconButton>
          <IconButton label={r.mode} onPress={() => setEligiendoForma(true)} disabled={!abierto}>
            {verPaginas ? (
              <LayoutGrid size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            ) : forma === 'book' ? (
              <BookOpen size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            ) : forma === 'paged' ? (
              <GalleryHorizontal size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            ) : (
              <Rows3 size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            )}
          </IconButton>
          {clubId && !vivo.hay ? (
            <IconButton label={tx.library.clubs.live.start} onPress={vivo.empezar} disabled={!abierto}>
              <Radio size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
            </IconButton>
          ) : null}
          <IconButton label={r.search} onPress={() => setBuscando(true)} disabled={!abierto}>
            <Search size={IconSize.action} strokeWidth={IconStroke} color={abierto ? theme.text : theme.textTertiary} />
          </IconButton>
          {/* En la web de escritorio, también aquí (RF-BR7d); en la inmersiva va en el panel, junto a Fijar. */}
          {!inmersiva && navegador.disponible ? (
            <IconButton label={navegador.activa ? r.fullscreenOff : r.fullscreenOn} selected={navegador.activa} onPress={navegador.alternar}>
              {navegador.activa ? (
                <Minimize size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
              ) : (
                <Maximize size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
              )}
            </IconButton>
          ) : null}
        </View>
      );

  const pastillaZoom =
    zoom > 1.001 && !(item.data?.kind === 'pdf' && vistaPdf.reacomodar) ? (
      <View style={[styles.zoomCaja, { bottom: ocupaAbajo + Spacing.sm }]} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${r.zoomLevel(Math.round(zoom * 100))}. ${r.zoomFit}`}
          onPress={() => motor.current?.send({ type: 'zoom', level: 1 })}
          style={({ pressed }) => [styles.zoom, { backgroundColor: theme.surface, borderColor: theme.border }, pressed ? styles.presionado : null]}>
          <AppText variant="label" tabular>
            {r.zoomLevel(Math.round(zoom * 100))}
          </AppText>
          <Shrink size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />
          <AppText variant="label">{r.zoomFit}</AppText>
        </Pressable>
      </View>
    ) : null;

  // En "Páginas" (Journal, T364) no se anota: no hay barra de abajo.
  const herramientasAbajo =
    !mensajeError && seleccionTexto ? (
            <SelectionBar
              colores={coloresRapidos(ultimoSubrayado)}
              estilo={estiloSubrayado}
              onEstilo={setEstiloSubrayado}
              onColor={subrayar}
              puedeDefinir={!!palabraParaDefinir(seleccionTexto.text)}
              onDefinir={() => {
                setDefiniendo(palabraParaDefinir(seleccionTexto.text));
                soltarSeleccion();
              }}
              copiable={copiable}
              onCopiar={() => void copiar()}
              onFragmento={guardarFragmentoDeTexto}
              onSenalar={
                vivo.yoDirijo
                  ? () => {
                      vivo.senalar(seleccionTexto.locator);
                      motor.current?.send({ type: 'flash', locator: seleccionTexto.locator });
                      soltarSeleccion();
                    }
                  : undefined
              }
              onCerrar={soltarSeleccion}
            />
          ) : !mensajeError && lapizPuesto ? (
            <PenToolbar
              lapiz={lapiz}
              tinta={tinta}
              onHerramienta={(tool) => setLapiz({ ...lapiz, tool })}
              onAjustes={() => setAjustandoLapiz(true)}
              // Siempre se puede: el motor quita primero el trazo que aún no se guarda.
              puedeDeshacer
              puedeRehacer={editor.puedeRehacer}
              onDeshacer={() => motor.current?.send({ type: 'penUndo' })}
              onRehacer={editor.rehacer}
              onListo={() => setDibujando(false)}
            />
          ) : !mensajeError && !(item.data?.kind === 'pdf' && vistaPdf.reacomodar) ? (
            // Reacomodado (T327) no se anota: no hay página donde poner las cosas.
            <AnnotationToolbar
              seleccionada={seleccionada}
              herramienta={herramienta}
              enLibro={forma === 'book'}
              puedeDeshacer={editor.puedeDeshacer}
              puedeRehacer={editor.puedeRehacer}
              onHerramienta={(h) => {
                if (h && seleccionada) elegir(null);
                if (h) setRecortando(false);
                setHerramienta(h);
              }}
              onLapiz={() => {
                if (seleccionada) elegir(null);
                setHerramienta(null);
                setRecortando(false);
                setDibujando(true);
              }}
              recortando={recortando}
              onRecortar={() => {
                if (seleccionada) elegir(null);
                setHerramienta(null);
                setRecortando((r) => !r);
              }}
              onDeshacer={editor.deshacer}
              onRehacer={editor.rehacer}
              onEscribir={() => seleccionada && motor.current?.send({ type: 'write', id: seleccionada.id })}
              onEstilo={() => setEstiloDeId(seleccionada?.id ?? null)}
              onGirar={() => seleccionada && cambiar(seleccionada, { content: { ...seleccionada.content, rot: (giroDe(seleccionada) + 90) % 360 } })}
              onDoblar={() => seleccionada && cambiar(seleccionada, { content: { ...seleccionada.content, folded: seleccionada.content.folded !== true } })}
              onImagen={() => (PUEDE_TOMAR_FOTO ? setEligiendoImagen(true) : void elegirImagen('galeria'))}
              onSticker={() => setEligiendoSticker(true)}
              onSeparador={ponerSeparador}
              onFrente={alFrente}
              onAtras={alFondo}
              onBloquear={() => seleccionada && cambiar(seleccionada, { locked: !seleccionada.locked })}
              onQuitar={() => quitar()}
              onListo={() => elegir(null)}
              club={deClub(seleccionada)}
            />
          ) : null;
  const avanceAbajo = (
          <ReaderProgress
            fraction={fraccion}
            etiqueta={etiqueta}
            onJump={saltar}
            a11yLabel={r.progressA11y(
              porPagina && posicion?.screens ? `${l.progressPage(paginaEn(fraccion), total)}, ${l.progressScreenA11y(posicion.screen ?? 1, posicion.screens)}` : etiqueta(fraccion),
            )}
            paso={porPagina ? 1 / (total - 1) : 0.02}
            nota={segundosLeidos >= 60 ? l.time.read(duracion(segundosLeidos)) : undefined}
            falta={textoDeFalta}
            marcas={marcasDelClub}
          />
  );
  const barraAbajo = abierto && controles && !verPaginas ? (
        <View style={[styles.abajo, superpuestos ? { backgroundColor: theme.background } : null, { paddingBottom: (superpuestos ? 0 : insets.bottom) + Spacing.xs }]}>
          {herramientasAbajo}
          {avanceAbajo}
        </View>
      ) : null;

  return (
    <View style={[styles.pantalla, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <StatusBar hidden={pantallaCompleta} />
      <ReaderTocSheet
        visible={viendoIndice}
        items={indice}
        actual={entradaActual(indice, posicion?.chapter, posicion?.page)}
        onClose={() => setViendoIndice(false)}
        onIr={(x) => {
          setViendoIndice(false);
          motor.current?.send(x.href ? { type: 'goTo', href: x.href } : { type: 'goTo', page: x.page });
        }}
      />
      {superpuestos ? null : barraArriba}
      <View style={styles.libro}>
        {!sinArchivo ? <ReaderEngine ref={motor} onMessage={alMensaje} /> : null}
        {/* Brillo y luz cálida (spec 13g, RF-BX5 – RF-BX6; T322): encima de la página, sin quitarle los toques. */}
        {luzCalida ? <View testID="luz-calida" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: COLOR_DE_LUZ[luzLectura.intensidad], mixBlendMode: 'multiply' }]} /> : null}
        {luzLectura.brillo < 100 ? <View testID="velo-de-brillo" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.velo, { opacity: veloDeBrillo(luzLectura.brillo) }]} /> : null}
        {verPaginas && portadaJ ? (
          <View style={[styles.capa, styles.paginas, { paddingTop: superpuestos ? barras.arriba : 0 }]}>
            <JournalPagesGrid
              portada={portadaJ}
              paginas={paginasJ}
              tapas={tapasJ}
              fuentes={fuentesJ.miniatura}
              primeraPagina={hojasJ?.primeraPagina ?? 1}
              total={hojasJ?.doc.pages ?? 1}
              onIr={(page) => {
                setVerPaginas(false);
                motor.current?.send({ type: 'goTo', page });
              }}
            />
          </View>
        ) : null}
        {!abierto && !mensajeError ? (
          <View style={[styles.capa, { backgroundColor: theme.background }]}>
            <ActivityIndicator color={theme.textSecondary} />
            <AppText variant="label" color="textSecondary">
              {r.opening}
            </AppText>
          </View>
        ) : null}
        {mensajeError ? (
          <View style={[styles.capa, { backgroundColor: theme.background }]} accessibilityRole="alert">
            <AppText variant="body" style={styles.centrado}>
              {mensajeError}
            </AppText>
            {!sinArchivo && error !== 'password' && error !== 'damaged' ? <Button title={r.retry} variant="secondary" onPress={reintentar} /> : null}
          </View>
        ) : null}
        {asoman.length || ofrecerLlenar || (siguiente && nombreSaga) ? (
          <View style={[styles.pila, { bottom: (inmersiva ? ocupaAbajo : superpuestos && barraAbajo ? altoAbajo : 0) + Spacing.sm }]} pointerEvents="box-none">
            {asoman.length ? (
              <View style={styles.asoman} pointerEvents="box-none">
                {asoman.map(({ f, p }) => (
                  <CardPeek key={f.id} ficha={f} plantilla={p} onPress={() => abrirFicha(p.id)} />
                ))}
              </View>
            ) : null}
            {ofrecerLlenar ? (
              <View style={[styles.siguiente, { backgroundColor: theme.surface, borderColor: theme.border }]} accessibilityRole="alert">
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {l.cards.offer.title(item.data?.title ?? '')}
                </AppText>
                <AppText variant="body" color="textSecondary">
                  {l.cards.offer.body}
                </AppText>
                <View style={styles.siguienteBotones}>
                  <Button title={l.cards.offer.later} variant="ghost" onPress={() => setOfrecerFicha('cerrado')} />
                  <Button title={l.cards.offer.fill} onPress={llenarFicha} />
                </View>
              </View>
            ) : null}
            {siguiente && nombreSaga ? (
              <View style={[styles.siguiente, { backgroundColor: theme.surface, borderColor: theme.border }]} accessibilityRole="alert">
                <AppText variant="bodyStrong">{l.series.nextTitle}</AppText>
                <AppText variant="body" color="textSecondary" numberOfLines={2}>
                  {l.series.nextBody(etiquetaDeSaga(nombreSaga, siguiente.series_index), siguiente.title)}
                </AppText>
                <View style={styles.siguienteBotones}>
                  <Button title={l.series.nextLater} variant="ghost" onPress={() => setOfrecerSiguiente('cerrado')} />
                  <Button title={l.series.nextOpen} onPress={() => router.replace({ pathname: '/(app)/book/[id]', params: { id: siguiente.id } })} />
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
        {pastillaZoom}
        {clubId && abierto && !mensajeError && vivo.hay ? (
          <View style={[styles.vivoArriba, { top: (superpuestos && barraArriba && !inmersiva ? barras.arriba : 0) + Spacing.sm }]} pointerEvents="box-none">
            <ClubLiveBar vivo={vivo} autores={autores} yo={userId} />
          </View>
        ) : null}
        {abierto && !mensajeError ? (
          <BookmarkRail pestanas={pestanasDelCanto} arriba={reservaArriba} abajo={inmersiva ? ocupaAbajo : reservaAbajo} onIr={irASeparador} />
        ) : null}
        {inmersiva && controles ? (
          // El panel del lector (RF-BR7c): la barra de arriba con Fijar, la página y la barra de avance, y las herramientas.
          <View style={[styles.panelCaja, { left: insets.left + Spacing.sm, right: insets.right + Spacing.sm }]} pointerEvents="box-none">
            <Animated.View
              entering={SlideInDown.duration(220)}
              exiting={SlideOutDown.duration(180)}
              accessibilityLabel={r.controlsPanel}
              onLayout={(e) => {
                const alto = e.nativeEvent.layout.height;
                setAltoPanel(alto);
                if (alto > 0) medirBarra('abajo', alto + Spacing.sm);
              }}
              // Tocar el panel lo mantiene abierto: el cierre solo cuenta desde que se suelta.
              onTouchStart={() => setTocandoPanel(true)}
              onTouchEnd={() => {
                setTocandoPanel(false);
                setToquesEnPanel((n) => n + 1);
              }}
              onTouchCancel={() => {
                setTocandoPanel(false);
                setToquesEnPanel((n) => n + 1);
              }}
              style={[styles.panel, panelCompacto ? styles.panelAncho : null, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              {panelCompacto ? null : <View style={[styles.asa, { backgroundColor: theme.border }]} />}
              {panelCompacto || buscando ? null : (
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.panelTitulo}>
                  {item.data?.title ?? ''}
                </AppText>
              )}
              <View style={styles.panelArriba}>
                <View style={styles.panelBarra}>{barraArriba}</View>
                {panelCompacto && abierto && !verPaginas && !buscando ? herramientasAbajo : null}
                {!buscando && navegador.disponible ? (
                  <IconButton label={navegador.activa ? r.fullscreenOff : r.fullscreenOn} selected={navegador.activa} onPress={navegador.alternar}>
                    {navegador.activa ? (
                      <Minimize size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
                    ) : (
                      <Maximize size={IconSize.action} strokeWidth={IconStroke} color={theme.textSecondary} />
                    )}
                  </IconButton>
                ) : null}
                {!buscando ? (
                  <IconButton label={fijos ? r.controlsUnpin : r.controlsPin} selected={fijos} onPress={() => setFijos(!fijos)}>
                    <Pin size={IconSize.action} strokeWidth={IconStroke} color={fijos ? theme.text : theme.textSecondary} fill={fijos ? theme.text : 'none'} />
                  </IconButton>
                ) : null}
              </View>
              {abierto && !verPaginas ? (
                <>
                  {avanceAbajo}
                  {panelCompacto && !buscando ? null : herramientasAbajo}
                </>
              ) : null}
            </Animated.View>
          </View>
        ) : null}
        {inmersiva && controles && navegador.activa ? (
          // Salir de la pantalla completa sin deslizar (RF-BR7d): con el panel abierto, arriba y con su nombre.
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)} style={[styles.salirCaja, { top: Spacing.md }]} pointerEvents="box-none">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={r.fullscreenOff}
              onPress={navegador.alternar}
              style={({ pressed }) => [styles.salir, { backgroundColor: theme.surface, borderColor: theme.border }, pressed ? styles.presionado : null]}>
              <Minimize size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />
              <AppText variant="label">{r.fullscreenOff}</AppText>
            </Pressable>
          </Animated.View>
        ) : null}
        {inmersiva && !fijos && !controlesForzados ? (
          <ReaderFab
            abierto={controles}
            label={controles ? r.controlsHide : r.controlsShow}
            onPress={() => setOcultos((o) => !o)}
            bottom={controles ? altoPanel + 2 * Spacing.sm : Spacing.md}
            right={insets.right + Spacing.md}
          />
        ) : null}
        {superpuestos && barraArriba && !inmersiva ? (
          <View style={[styles.arriba, { backgroundColor: theme.background }]} onLayout={(e) => medirBarra('arriba', e.nativeEvent.layout.height)}>
            {barraArriba}
          </View>
        ) : null}
        {superpuestos && !inmersiva ? (
          <View
            style={styles.abajoEncima}
            onLayout={(e) => {
              setAltoAbajo(e.nativeEvent.layout.height);
              if (e.nativeEvent.layout.height > 0) medirBarra('abajo', e.nativeEvent.layout.height);
            }}>
            {barraAbajo}
          </View>
        ) : null}
      </View>
      {superpuestos ? <View style={{ height: abierto ? insets.bottom : 0 }} /> : barraAbajo}



      <Sheet visible={eligiendoForma} onClose={() => setEligiendoForma(false)} title={r.readingSettings}>
        <View style={styles.formas}>
          <AppText variant="label">{r.mode}</AppText>
          <Segmented<FormaDeLeer | 'pages'>
            fullWidth
            label={r.mode}
            options={[
              { value: 'scroll', label: r.modeScroll },
              { value: 'paged', label: r.modePaged },
              // Con las dobles páginas partidas (T326) no hay libro real.
              ...(vistaPdf.partir ? [] : [{ value: 'book' as const, label: r.modeBook }]),
              // Un Journal también se ve en miniaturas (T364).
              ...(esJournal ? [{ value: 'pages' as const, label: r.modePages }] : []),
            ]}
            value={verPaginas ? 'pages' : forma}
            onChange={(v) => {
              if (v === 'pages') {
                setVerPaginas(true);
                setEligiendoForma(false);
                return;
              }
              setVerPaginas(false);
              elegirForma(v);
            }}
          />
          <AppText variant="caption" color="textSecondary">
            {verPaginas ? r.modePagesHint : forma === 'scroll' ? r.modeScrollHint : forma === 'book' ? r.modeBookHint : Platform.OS === 'web' ? r.modePagedHintWeb : r.modePagedHint}
          </AppText>
          {/* Un PDF reacomodado (T327) se lee como texto: letra, interlineado, márgenes y alineación también. */}
          <ReaderTextPicker esPdf={!esEpub && !(item.data?.kind === 'pdf' && vistaPdf.reacomodar)} />
          {item.data?.kind === 'pdf' ? (
            <ReaderPdfViewPicker vista={vistaPdf} conTexto={pdfConTexto} onCambiar={(v) => setPdfView(id, v)} onAutomatico={() => motor.current?.send({ type: 'cropAuto' })} />
          ) : null}
          <ReaderThemePicker />
          <ReaderLightPicker />
          {clubId ? (
            <>
              <AppText variant="label">{tc.layer}</AppText>
              <View style={styles.filaClub}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{tc.showClub}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {tc.showClubHint}
                  </AppText>
                </View>
                <Toggle label={tc.showClub} value={verClub} onValueChange={setVerClub} />
              </View>
              <AppText variant="caption" color="textSecondary">
                {tc.newFor}
              </AppText>
              <Segmented<'club' | 'yo'>
                fullWidth
                label={tc.newFor}
                options={[
                  { value: 'club', label: tc.forClub },
                  { value: 'yo', label: tc.forMe },
                ]}
                value={compartirNuevo ? 'club' : 'yo'}
                onChange={(v) => setCompartirNuevo(v === 'club')}
              />
            </>
          ) : null}
        </View>
      </Sheet>

      <AnnotationsSheet
        visible={verPanel}
        onClose={() => setVerPanel(false)}
        anotaciones={lista}
        cargando={anotaciones.isLoading}
        error={anotaciones.isError}
        onReintentar={() => void anotaciones.refetch()}
        onIr={irAAnotacion}
        autoria={clubId ? autoriaEnPanel : undefined}
        onExportar={(formato) => void exportarLoAnotado(formato)}
      />
      <StickerSheet
        visible={eligiendoSticker}
        quitados={quitados((lista ?? []).filter((a) => esMia(a, userId)))}
        propios={{ stickers: misStickers.data ?? [], imagenes: imagenesPropias }}
        onCrear={() => {
          setEligiendoSticker(false);
          setCreandoSticker(true);
        }}
        onBorrarPropio={(s) => void borrarStickerPropio(s)}
        onClose={() => setEligiendoSticker(false)}
        onElegir={(s) => pegarSticker(s)}
        onDevolver={(a, s) => pegarSticker(s, a)}
        onTirar={(a) => editor.borrar(a)}
      />
      <CreateStickerSheet
        visible={creandoSticker}
        onClose={() => setCreandoSticker(false)}
        procesar={procesarSticker}
        onGuardar={guardarStickerPropio}
        guardando={crearSticker.isPending}
      />
      <PegadoStyleSheet anotacion={deEstilo} colorPortada={item.data ? colorDeParte(item.data, 'front') : null} onClose={() => setEstiloDeId(null)} onGuardar={guardarEstilo} />
      <Sheet visible={eligiendoImagen} onClose={() => setEligiendoImagen(false)} title={tx.library.annotations.imageFrom}>
        <View style={styles.formas}>
          <Button title={tx.library.annotations.imageGallery} variant="secondary" onPress={() => void elegirImagen('galeria')} />
          <Button title={tx.library.annotations.imageCamera} variant="secondary" onPress={() => void elegirImagen('camara')} />
        </View>
      </Sheet>
      <BookmarkSheet anotacion={separador} onClose={() => elegir(null)} onGuardar={guardarSeparador} onQuitar={quitarSeparador} />
      <HighlightSheet anotacion={subrayado} onClose={() => elegir(null)} onGuardar={guardarSubrayado} onQuitar={quitarSubrayado} club={deClub(subrayado)} />
      <DefineSheet palabra={definiendo} idioma={idiomaLibro} onClose={() => setDefiniendo(null)} />
      <CardChooserSheet
        visible={eligiendoFicha}
        plantillas={vigentesDeFicha}
        onClose={() => setEligiendoFicha(false)}
        onElegir={(p) => {
          setEligiendoFicha(false);
          abrirFicha(p.id);
        }}
      />
      <PenSheet visible={ajustandoLapiz && lapizPuesto} lapiz={lapiz} tinta={tinta} onClose={() => setAjustandoLapiz(false)} onCambiar={setLapiz} />
    </View>
  );
}

const styles = StyleSheet.create({
  filaClub: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1, gap: 2 },
  pantalla: { flex: 1 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.xs },
  titulo: { flex: 1, textAlign: 'center' },
  campo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  entrada: { flex: 1, minWidth: 0, ...Typography.body, fontFamily: Fonts?.sans, paddingVertical: Spacing.sm },
  contador: { flexShrink: 0 },
  libro: { flex: 1 },
  // El panel de la lectura inmersiva (RF-BR7c): flota abajo, con esquinas redondas; en tableta no se estira.
  panelCaja: { position: 'absolute', bottom: Spacing.sm, alignItems: 'center' },
  panel: {
    width: '100%',
    maxWidth: 640,
    borderWidth: 1,
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
  },
  panelAncho: { maxWidth: '100%' },
  asa: { alignSelf: 'center', width: 36, height: 4, borderRadius: Radius.full },
  panelArriba: { flexDirection: 'row', alignItems: 'center', paddingRight: Spacing.sm },
  panelBarra: { flex: 1, minWidth: 0 },
  panelTitulo: { textAlign: 'center', paddingHorizontal: Spacing.lg },
  salirCaja: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  salir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
  },
  // El velo del brillo (T322): negro, más o menos opaco.
  velo: { backgroundColor: '#000000' },
  capa: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  paginas: { alignItems: 'stretch', justifyContent: 'flex-start', padding: 0, zIndex: 1 },
  centrado: { textAlign: 'center' },
  arriba: { position: 'absolute', top: 0, left: 0, right: 0 },
  abajoEncima: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  // Lo que aparece abajo del libro: las fichas que asoman, la invitación a llenar una y el siguiente de la saga.
  pila: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, gap: Spacing.sm },
  // Arriba a la derecha y chica, para no tapar la página; deja libre el canto de los separadores.
  vivoArriba: { position: 'absolute', left: Spacing.lg, right: Spacing['2xl'], alignItems: 'flex-end' },
  asoman: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm, paddingRight: Spacing.lg },
  siguiente: {
    padding: Spacing.lg,
    gap: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
  },
  formas: { gap: Spacing.md },
  abajo: { gap: Spacing.xs },
  zoomCaja: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  zoom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
  },
  presionado: { opacity: 0.85 },
  siguienteBotones: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm, marginTop: Spacing.sm },
});
