import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BookOpen,
  BringToFront,
  Camera,
  ArrowDownUp,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  Copy,
  Frame,
  Group,
  Layers,
  LayoutTemplate,
  LibraryBig,
  ImagePlus,
  Lock,
  LockOpen,
  PaintBucket,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  SendToBack,
  Share,
  SquareDashedMousePointer,
  Star,
  Stamp,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type AssetElegible, AssetSheet } from '@/components/library/asset-sheet';
import { type Arrastre, CanvasAddPanel, CanvasAddRail, type FormaNueva, nombreDePieza } from '@/components/library/canvas-add-panel';
import { CanvasLayers } from '@/components/library/canvas-layers';
import { ToolButton } from '@/components/library/canvas-tool-button';
import { BookList } from '@/components/library/book-list';
import { type Cita, PolaroidSheet, QuoteSheet, RatingSheet } from '@/components/library/canvas-module-sheets';
import { CanvasStyleSheet } from '@/components/library/canvas-style-sheet';
import { ColorPickerSheet } from '@/components/library/color-picker-sheet';
import { DateSheet, ListSheet, MoodSheet, SongSheet } from '@/components/library/canvas-more-sheets';
import { PageColorRows, type RolDeColor } from '@/components/library/page-colors';
import { FragmentSheet } from '@/components/library/fragment-sheet';
import { ReaderEngine, type ReaderEngineHandle } from '@/components/library/reader-engine';
import { type StickerElegible, StickerSheet } from '@/components/library/sticker-sheet';
import { ActionRow, AppText, Button, ErrorState, IconButton, LoadingState, Segmented, Sheet, SheetDock, TextField } from '@/components/ui';
import { ASSETS_DE_LIENZO } from '@/constants/canvas-assets';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { useLibraryImageUrls, useUploadAnnotationImage } from '@/hooks/use-annotations';
import { useDatosDeBiblioteca } from '@/hooks/use-canvas-sources';
import { useSaveCanvasTemplate } from '@/hooks/use-canvas-templates';
import { useCanvas, useCanvasEditor, useLimpiarImagenesDeLienzo } from '@/hooks/use-canvases';
import { useLibraryItem, useLibraryItems } from '@/hooks/use-library';
import { useStickerPacks, useStickerSources } from '@/hooks/use-sticker-packs';
import { useTheme } from '@/hooks/use-theme';
import { useUserStickerImages, useUserStickers, useUserStickerSources } from '@/hooks/use-user-stickers';
import { useLanguage, useT } from '@/i18n';
import { uuidv4 } from '@/lib/gym/ids';
import {
  agregar,
  agrupar,
  aMotor,
  archivosDeImagenes,
  bloquear,
  CON_TRATAMIENTO,
  cambiar,
  capa,
  conEstilo,
  coloresDe,
  conColores,
  conFondo,
  conSentido,
  conSuGrupo,
  desagrupar,
  duplicar,
  type ElementoDeLienzo,
  FOTOS_DE_POLAROID,
  fotosDePolaroid,
  type LibroEnLienzo,
  TARJETA_DE_CITA,
  type AspectoDeCita,
  mover,
  MUESTRA_SIN_COLOR,
  PROPORCION_DE_DATO,
  PROPORCION_DE_MUESTRA,
  PROPORCION_NUEVA,
  PROPORCION_DE_POLAROID,
  PROPORCION_DE_RATING,
  proporcionDePagina,
  quitar,
  SENTIDOS,
  unaCapa,
  rutasDeImagenes,
  TRATAMIENTOS,
  type VarianteDePolaroid,
} from '@/lib/library/canvas';
import { archivoDeExportacion, nombreDeExportacion } from '@/lib/library/canvas-export';
import { type PiezaDeAgregar } from '@/lib/library/canvas-add';
import { comoPlantilla } from '@/lib/library/canvas-templates';
import { fondoDeCara, portadaValida, proporcionDeCara } from '@/lib/library/journal';
import { DATOS_DE_BIBLIOTECA, type DatoDeBiblioteca } from '@/lib/library/journal-stats';
import { FORMA_GRIS, PAPEL_DE_LIENZO, TINTA_DE_TEXTO } from '@/lib/library/canvas-shapes';
import { luminance } from '@/lib/color';
import { prepararImagenPegada } from '@/lib/library/cover/prepare';
import { desdeCamara, desdeGaleria, PUEDE_TOMAR_FOTO } from '@/lib/library/cover/sources';
import { type FormaDeLienzo, type Herramienta, type MensajeDelMotor } from '@/lib/library/reader-protocol';
import { colorDePortada, rutaDePortada } from '@/lib/library/shelf';
import { fuenteDeSticker } from '@/lib/library/sticker-packs';
import { shareImage } from '@/lib/share';
import { useAuth, useSnackbar } from '@/providers';
import { usePreferencesStore } from '@/store/preferences-store';
import type { LibraryClip, LibraryLocator } from '@/types/domain';

type PorPegar = {
  forma?: FormaDeLienzo;
  /** Cómo empieza la forma: su color y si va en contorno (T391). */
  formaNueva?: FormaNueva;
  imagen?: { jpeg: Uint8Array; ar: number; vistaPrevia: string };
  sticker?: StickerElegible;
  /** Módulos (T343) y assets (T343b). */
  asset?: AssetElegible;
  variante?: VarianteDePolaroid;
  cita?: Cita;
  /** El aspecto de la cita nueva (T393). */
  aspecto?: AspectoDeCita;
  libro?: string;
  /** Un dato de la biblioteca (T349). */
  dato?: { stat: DatoDeBiblioteca; year: number | null };
  /** Lo de un módulo de T349b (checklist, mood, canción, fecha, timeline), ya llenado en su hoja. */
  modulo?: ElementoDeLienzo['content'];
};
/** Los módulos de T349b: se llenan en su hoja antes de pegarlos y se editan con doble toque. */
type ModuloMas = 'checklist' | 'timeline' | 'mood' | 'song' | 'date';
const MODULOS_MAS: readonly string[] = ['checklist', 'timeline', 'mood', 'song', 'date'];
/** Una imagen elegida va a pegarse sola o a un hueco de una polaroid. */
type DestinoDeImagen = { polaroid: string; hueco: number } | null;

/**
 * El lienzo creativo (spec 13h; T351): un recorte de un libro. Es una página en blanco 1 : √2 que arma el motor del
 * lector (RF-CC4), así que se acerca, se desplaza y se ve igual que un PDF; sus elementos son lo pegado encima:
 * texto, imagen, forma y sticker (RF-CC14). Todo se mueve, se estira, se gira, cambia de capa, se bloquea, se
 * duplica, se agrupa y se quita (RF-CC8, RF-CC9), con deshacer y rehacer, y se guarda solo, también sin red
 * (RF-CC10). En C2 (T342): "+ Agregar" (RF-CC19), el color del fondo y de cada pieza con su opacidad, borde y
 * sombra (RF-CC12), cambiar el nombre y exportar la página como imagen (RF-CC25).
 *
 * También decora las tapas de un Journal (13i, RF-JC10; T346): la página tiene la forma de esa cara (el lomo es alto y
 * angosto) y su fondo es el material del Journal. Ahí no se cambia el fondo (es el material, que se elige en "Editar
 * Journal"), ni se guarda como plantilla o se exporta; su nombre es el de la cara.
 */
export default function CanvasScreen() {
  const { id, item } = useLocalSearchParams<{ id: string; item: string }>();
  const theme = useTheme();
  const tx = useT();
  const c = tx.library.canvas;
  const a = tx.library.annotations;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId } = useAuth();
  const avisar = useSnackbar();
  const lienzo = useCanvas(id, item);
  const editor = useCanvasEditor(lienzo.data);
  const { doc, aplicar } = editor;
  const motor = useRef<ReaderEngineHandle>(null);
  // Cuántas veces abrió el motor la página: cada vez que la abre empieza vacía y hay que mandarle lo pegado otra vez
  // (si se abre de nuevo, p. ej. cuando llega el Journal de una tapa, lo de antes ya no está).
  const [aperturas, setAperturas] = useState(0);
  const abierto = aperturas > 0;

  const [herramienta, setHerramienta] = useState<Herramienta>(null);
  const porPegar = useRef<PorPegar>({});
  /** Si lo que está por pegarse va al centro (T391) o donde se suelte un arrastre (T394). */
  const alCentro = useRef(true);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [varios, setVarios] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [eligiendoImagen, setEligiendoImagen] = useState(false);
  const [eligiendoSticker, setEligiendoSticker] = useState(false);
  const [vistasPrevias, setVistasPrevias] = useState<ReadonlyMap<string, string>>(new Map());
  const subirImagen = useUploadAnnotationImage();
  const limpiarImagenes = useLimpiarImagenesDeLienzo();
  const [agregando, setAgregando] = useState(false);
  // El panel "Agregar" (T391): cómo empieza una forma nueva y la pieza recién puesta al centro (para su aviso).
  const [formaNueva, setFormaNueva] = useState<FormaNueva>({ color: null, contorno: false });
  const [recienPuesta, setRecienPuesta] = useState<string | null>(null);
  const agregarReciente = usePreferencesStore((s) => s.addRecentCanvasPiece);
  // En la web ancha, el panel "Agregar" va fijo a la izquierda (RF-CC26, RF-CC32).
  const { width: anchoDeVentana } = useWindowDimensions();
  const ancho = Platform.OS === 'web' && anchoDeVentana >= 1024;
  const [panelExpandido, setPanelExpandido] = useState(false);
  // Capas (T392): en la web ancha, en el panel derecho; en el teléfono, en una hoja.
  const [verCapas, setVerCapas] = useState(false);
  // Dónde se ve lo elegido (T395), para su barra flotante en la web ancha, y el ancho del lienzo para que no se salga.
  const [cajaElegida, setCajaElegida] = useState<{ id: string; x: number; y: number; w: number; h: number } | null>(null);
  const [anchoDeLienzo, setAnchoDeLienzo] = useState(0);
  const [conEstiloAbierto, setConEstiloAbierto] = useState(false);
  /** De qué se está eligiendo el color: el fondo, lo elegido o su borde. */
  const [colorDe, setColorDe] = useState<'fondo' | 'elemento' | 'borde' | 'forma' | 'tarjeta' | null>(null);
  const [exportando, setExportando] = useState(false);
  const [renombrando, setRenombrando] = useState<string | null>(null);
  // Módulos (T343): qué hoja está abierta y para qué.
  const [polaroidPara, setPolaroidPara] = useState<'nueva' | 'cambiar' | null>(null);
  const [citaPara, setCitaPara] = useState<'nueva' | 'editar' | null>(null);
  const [calificando, setCalificando] = useState(false);
  const [libroPara, setLibroPara] = useState<'nuevo' | 'cambiar' | null>(null);
  const [huecoPara, setHuecoPara] = useState<string | null>(null);
  const [pieDe, setPieDe] = useState<{ id: string; texto: string } | null>(null);
  const [eligiendoAsset, setEligiendoAsset] = useState(false);
  // Guardar como plantilla (T344): el nombre que se está escribiendo, o `null` con la hoja cerrada.
  const [nombrePlantilla, setNombrePlantilla] = useState<string | null>(null);
  // El acabado de lo elegido en una tapa (T348).
  const [eligiendoAcabado, setEligiendoAcabado] = useState(false);
  // Un dato de la biblioteca, nuevo o para cambiar el elegido; el nombre de una muestra; pegar un fragmento (T349).
  const [datoPara, setDatoPara] = useState<'nuevo' | 'cambiar' | null>(null);
  const [anioDelDato, setAnioDelDato] = useState<'year' | 'all'>('year');
  const [nombreDeMuestra, setNombreDeMuestra] = useState<{ id: string; texto: string } | null>(null);
  const [eligiendoFragmento, setEligiendoFragmento] = useState(false);
  // El sentido del texto elegido en una tapa (T363).
  const [eligiendoSentido, setEligiendoSentido] = useState(false);
  // La hoja de un módulo de T349b: para uno nuevo o para editar el elegido.
  const [masPara, setMasPara] = useState<{ tipo: ModuloMas; modo: 'nuevo' | 'editar' } | null>(null);
  // Colores de la página (T368): recolorear todo por su papel, su tinta y su acento.
  const [verColoresDePagina, setVerColoresDePagina] = useState(false);
  const [rolDePagina, setRolDePagina] = useState<RolDeColor | null>(null);
  const guardarPlantilla = useSaveCanvasTemplate();
  const destinoDeImagen = useRef<DestinoDeImagen>(null);
  const piezas = useLibraryItems();
  // Una tapa del Journal (T346): su cara y el Journal, que da su forma y su material.
  const cara = lienzo.data?.context === 'cover' ? (lienzo.data.face ?? null) : null;
  const journal = useLibraryItem(cara ? item : '');
  const portada = cara && journal.data ? portadaValida(journal.data.journal) : null;
  const tj = tx.library.journal;

  // Las direcciones de lo que se ve: imágenes subidas (o su vista previa mientras suben) y stickers.
  // Los libros que hay en el recorte (RF-CC22): su título, color y portada.
  const claveIdsDeLibros = [...new Set(doc.elements.flatMap((e) => (e.type === 'book' && e.content.itemId ? [e.content.itemId] : [])))].sort().join('|');
  const librosDelRecorte = useMemo(() => {
    const ids = new Set(claveIdsDeLibros ? claveIdsDeLibros.split('|') : []);
    return (piezas.data ?? []).filter((p) => ids.has(p.id));
  }, [piezas.data, claveIdsDeLibros]);
  // Para "De" en la cita (T393): los libros de la página y, en un recorte, el suyo.
  const librosParaCita = useMemo(() => {
    const ids = new Set([...librosDelRecorte.map((p) => p.id), ...(lienzo.data?.context === 'book' && item ? [item] : [])]);
    return (piezas.data ?? []).filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, title: p.title, authors: p.authors ?? [] }));
  }, [librosDelRecorte, piezas.data, lienzo.data?.context, item]);
  const rutas = [...rutasDeImagenes(doc.elements), ...librosDelRecorte.flatMap((p) => (rutaDePortada(p) ? [rutaDePortada(p) as string] : []))];
  const urls = useLibraryImageUrls(rutas);
  const stickers = doc.elements.flatMap((e) => (e.type === 'sticker' && e.content.sticker ? [e.content.sticker] : []));
  const claveStickers = stickers.join('|');
  const packs = useStickerPacks();
  const losPacks = packs.data?.packs;
  const misStickers = useUserStickers();
  const imagenesPropias = useUserStickerImages(misStickers.data);
  const fuentesPropias = useUserStickerSources(stickers, imagenesPropias);
  const fuentesTienda = useStickerSources(
    stickers.filter((s) => !s.startsWith('nobi-pink/')),
    packs.data?.packs,
  );
  // Los datos de la biblioteca puestos, contados en vivo (RF-CC22; T349).
  const datos = useDatosDeBiblioteca(doc.elements);
  // El idioma de la app, para escribir las fechas (T349b).
  const idioma = useLanguage();
  // Las piezas de los packs de papeles de la tienda (T343c), como los stickers.
  const assetsDeTienda = useStickerSources(
    doc.elements.flatMap((e) => (e.type === 'asset' && e.content.asset && !e.content.asset.startsWith('basicos/') ? [e.content.asset] : [])),
    packs.data?.packs,
  );
  const fuentes = useMemo(() => {
    // Lo recién puesto se ve con su vista previa, como en el lector: la dirección de R2 se pide en cuanto la foto
    // entra al documento, y con una red lenta llegaba antes que la subida; la foto no cargaba y la polaroid se
    // quedaba en gris.
    const imagenes = new Map(vistasPrevias);
    for (const [ruta, url] of urls) if (!imagenes.has(ruta)) imagenes.set(ruta, url);
    const deStickers = new Map<string, string>();
    for (const s of new Set(claveStickers ? claveStickers.split('|') : [])) {
      const src = fuenteDeSticker(s, fuentesTienda, losPacks, fuentesPropias);
      if (src) deStickers.set(s, src);
    }
    const libros = new Map<string, LibroEnLienzo>();
    for (const p of librosDelRecorte) {
      const ruta = rutaDePortada(p);
      libros.set(p.id, { title: p.title, color: colorDePortada(p), ...(ruta && urls.get(ruta) ? { src: urls.get(ruta) } : {}) });
    }
    return { imagenes, stickers: deStickers, libros, datos, idioma, assets: assetsDeTienda };
  }, [urls, vistasPrevias, claveStickers, librosDelRecorte, fuentesTienda, fuentesPropias, losPacks, datos, idioma, assetsDeTienda]);

  // Abrir la página en blanco con su forma (RF-CC4), una vez por lienzo. El lomo de un Journal, con la suya (T346).
  // Una tapa sigue la forma del Journal aunque se haya cambiado después de decorarla.
  const orientacion = cara ? portada?.orientation : lienzo.data?.orientation;
  const paginas = lienzo.data?.doc.pages ?? 1;
  const esperaJournal = !!cara && !portada;
  const aspecto = cara === 'spine' && portada && journal.data ? proporcionDeCara(portada.orientation, 'spine', journal.data.page_count) : null;
  useEffect(() => {
    if (!orientacion || esperaJournal) return;
    // La página entera a la vista, para componer (RF-CC4): como "páginas de lado" del lector.
    motor.current?.send({ type: 'openCanvas', orientation: orientacion, pages: paginas, mode: 'paged', ...(aspecto ? { aspect: aspecto } : {}) });
    // Solo al llegar el lienzo: agregar páginas es de una fase posterior.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, orientacion, esperaJournal, aspecto]);

  // Lo que se pinta encima: cada vez que cambia el documento o llega una dirección.
  // En una tapa, lo recortado deja ver las hojas del Journal, de su color (T348).
  const papel = cara && journal.data ? portadaValida(journal.data.journal).edges : undefined;
  const enMotor = useMemo(() => aMotor(doc, fuentes, papel), [doc, fuentes, papel]);
  useEffect(() => {
    if (aperturas) motor.current?.send({ type: 'annotations', items: enMotor });
  }, [aperturas, enMotor]);

  // El color de la página (RF-CC12); en una tapa, el material del Journal con su color (T346).
  const fondo = doc.background ?? null;
  const material = cara && portada ? fondoDeCara(portada, cara) : null;
  const colorDeMaterial = material?.color;
  const nombreDeMaterial = material?.material;
  useEffect(() => {
    if (!aperturas) return;
    motor.current?.send({ type: 'canvasBackground', color: colorDeMaterial && nombreDeMaterial ? { color: colorDeMaterial, material: nombreDeMaterial } : fondo });
  }, [aperturas, fondo, colorDeMaterial, nombreDeMaterial]);

  /** Quitar del documento y dejar que el archivo de sus imágenes se borre en una hora, si no se deshace (T342). */
  const quitarElementos = (ids: string[]) => {
    const fuera = conSuGrupo(doc, ids);
    aplicar((d) => quitar(d, fuera));
    limpiarImagenes(item, id, archivosDeImagenes(doc.elements.filter((e) => fuera.includes(e.id))));
  };

  const elegido = doc.elements.find((e) => e.id === seleccion) ?? null;
  const juntos = elegido ? conSuGrupo(doc, [elegido.id, ...(varios ? elegidos : [])]) : [];
  const enGrupo = !!elegido?.group;

  const elegir = (id: string | null, tambien: string[] = []) => {
    setSeleccion(id);
    setElegidos(id ? tambien : []);
    motor.current?.send({ type: 'select', id, also: tambien });
  };
  const soltar = () => {
    setVarios(false);
    setRecienPuesta(null);
    elegir(null);
  };

  /**
   * Lo que se va a pegar. Por omisión se pone al centro de la página a la vista (RF-CC28; T391): el motor responde con
   * `place` como si se hubiera tocado ahí. Al arrastrar desde el panel (T394), donde se suelte.
   */
  const ponerHerramienta = (h: Herramienta, ar?: number, centro = true) => {
    setHerramienta(h);
    if (h) soltar();
    alCentro.current = centro;
    motor.current?.send({ type: 'tool', tool: h, ...(ar ? { ar } : {}) });
    if (h && centro) motor.current?.send({ type: 'placeAt' });
  };

  /**
   * Una pieza del panel "Agregar" (RF-CC26 – RF-CC28): las que se ponen sin pedir nada van directo; las demás abren su
   * hoja y se ponen al terminar. `alCentro` en falso deja la herramienta lista para soltarla donde se arrastre.
   */
  const prepararPieza = (p: PiezaDeAgregar, alCentro = true) => {
    setAgregando(false);
    if (p.startsWith('polaroid:')) {
      const v = p.slice('polaroid:'.length) as VarianteDePolaroid;
      porPegar.current = { variante: v };
      ponerHerramienta('polaroid', PROPORCION_DE_POLAROID[v], alCentro);
      return;
    }
    if (p.startsWith('shape:')) {
      const f = p.slice('shape:'.length) as FormaDeLienzo;
      porPegar.current = { forma: f, formaNueva };
      ponerHerramienta('shape', f === 'rect' ? 0.7 : 1, alCentro);
      return;
    }
    if (p.startsWith('asset:')) {
      const a = ASSETS_DE_LIENZO.find((x) => x.id === p.slice('asset:'.length));
      if (!a) return;
      porPegar.current = { asset: { id: a.id, ar: a.ar, modo: a.modo, label: nombreDePieza(p, c) } };
      ponerHerramienta('asset', a.ar, alCentro);
      return;
    }
    switch (p) {
      case 'text':
        return ponerHerramienta('textbox', undefined, alCentro);
      case 'rating':
        return ponerHerramienta('rating', PROPORCION_DE_RATING.stars, alCentro);
      case 'swatch':
        return ponerHerramienta('swatch', PROPORCION_DE_MUESTRA, alCentro);
      case 'image':
        return buscarImagen(null);
      case 'sticker':
        return setEligiendoSticker(true);
      case 'assets':
        return setEligiendoAsset(true);
      case 'quote':
        return setCitaPara('nueva');
      case 'book':
        return setLibroPara('nuevo');
      case 'fragment':
        return setEligiendoFragmento(true);
      case 'stat':
        setAnioDelDato('year');
        return setDatoPara('nuevo');
      case 'checklist':
      case 'mood':
      case 'song':
      case 'date':
      case 'timeline':
        return setMasPara({ tipo: p, modo: 'nuevo' });
      default:
        return;
    }
  };
  const elegirPieza = (p: PiezaDeAgregar) => {
    agregarReciente(p);
    prepararPieza(p);
  };

  /**
   * Arrastrar una pieza del panel a la página (RF-CC29; T394, web ancha): mientras, el motor muestra su silueta con sus
   * guías; al soltarla sobre la página se pega ahí; fuera de ella, o con Esc, no pasa nada.
   */
  const lienzoRef = useRef<View>(null);
  const [arrastrando, setArrastrando] = useState<{ pieza: PiezaDeAgregar; x: number; y: number; dentro: boolean } | null>(null);
  const alArrastrar = (p: PiezaDeAgregar, a: Arrastre) => {
    if (a.tipo === 'cancelar') {
      motor.current?.send({ type: 'dragOver' });
      ponerHerramienta(null);
      setArrastrando(null);
      return;
    }
    if (a.tipo === 'inicio') prepararPieza(p, false);
    const caja = (lienzoRef.current as unknown as HTMLElement | null)?.getBoundingClientRect?.();
    const dentro = !!caja && a.x >= caja.left && a.x <= caja.right && a.y >= caja.top && a.y <= caja.bottom;
    const punto = caja && dentro ? { x: a.x - caja.left, y: a.y - caja.top } : {};
    if (a.tipo === 'soltar') {
      setArrastrando(null);
      if (dentro) {
        agregarReciente(p);
        motor.current?.send({ type: 'placeAt', ...punto });
      } else {
        motor.current?.send({ type: 'dragOver' });
        ponerHerramienta(null);
      }
      return;
    }
    motor.current?.send({ type: 'dragOver', ...punto });
    setArrastrando({ pieza: p, x: a.x, y: a.y, dentro });
  };

  /** Pegar donde se tocó lo que la herramienta trae, hasta arriba (RF-CC14). */
  const pegar = (locator: LibraryLocator) => {
    const tipo = herramienta;
    const pendiente = porPegar.current;
    const fueAlCentro = alCentro.current;
    porPegar.current = {};
    ponerHerramienta(null);
    if (!tipo) return;
    const nuevoId = uuidv4();
    // Puesta al centro (no arrastrada): su aviso dice que se puede mover (RF-CC28).
    setRecienPuesta(fueAlCentro ? nuevoId : null);
    const base: Omit<ElementoDeLienzo, 'z' | 'type'> = {
      id: nuevoId,
      page: locator.page ?? 1,
      x: locator.x ?? 0.1,
      y: locator.y ?? 0.1,
      w: locator.w ?? 0.3,
      ar: locator.ar ?? 1,
      rot: 0,
      locked: false,
      group: null,
      style: {},
      content: {},
    };
    if (tipo === 'textbox') {
      // En una tapa (T346), claro u oscuro según el material para que se lea, y un poco más grande.
      const tinta = colorDeMaterial && luminance(colorDeMaterial) < 0.3 ? PAPEL_DE_LIENZO : TINTA_DE_TEXTO;
      // En el lomo (T363), como en los libros en español: vertical de abajo arriba, a lo ancho del lomo y de buen largo.
      const enLomo = cara === 'spine' && aspecto ? { x: 0.1, w: 0.8, ar: (0.6 * aspecto) / 0.8, y: Math.min(0.38, Math.max(0.02, base.y - 0.3)) } : null;
      aplicar((d) =>
        agregar(d, {
          ...base,
          ...enLomo,
          type: 'textbox',
          style: { color: tinta, ...(cara ? { size: 1.6 } : {}), ...(enLomo ? { direction: 'up' as const } : {}) },
          content: { text: '' },
        }),
      );
      elegir(nuevoId);
      motor.current?.send({ type: 'write', id: nuevoId });
      return;
    }
    if (tipo === 'shape') {
      const f = pendiente.formaNueva;
      aplicar((d) => agregar(d, { ...base, type: 'shape', style: { ...(f?.color ? { color: f.color } : {}), ...(f?.contorno ? { outline: true as const } : {}) }, content: { shape: pendiente.forma ?? 'rect' } }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'sticker' && pendiente.sticker) {
      const s = pendiente.sticker;
      const nombres = tx.library.stickers.names as Record<string, string>;
      aplicar((d) => agregar(d, { ...base, type: 'sticker', content: { sticker: s.id, label: nombres[s.nombre] ?? s.nombre } }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'asset' && pendiente.asset) {
      const asset = pendiente.asset;
      aplicar((d) => agregar(d, { ...base, type: 'asset', ar: asset.ar, content: { asset: asset.id, label: asset.label, mode: asset.modo } }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'polaroid') {
      const variant = pendiente.variante ?? 'classic';
      aplicar((d) => agregar(d, { ...base, type: 'polaroid', ar: PROPORCION_DE_POLAROID[variant], content: { variant, paths: [], text: '' } }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'quote' && pendiente.cita) {
      const cita = pendiente.cita;
      const look = pendiente.aspecto && pendiente.aspecto !== 'plain' ? pendiente.aspecto : undefined;
      aplicar((d) => agregar(d, { ...base, type: 'quote', w: Math.max(base.w, 0.5), ar: look === 'polaroid' ? 0.85 : 0.6, style: look ? { look } : {}, content: cita }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'rating') {
      aplicar((d) => agregar(d, { ...base, type: 'rating', w: Math.max(base.w, 0.4), ar: PROPORCION_DE_RATING.stars, content: { scale: 'stars', value: 0 } }));
      elegir(nuevoId);
      setCalificando(true);
      return;
    }
    if (tipo === 'stat' && pendiente.dato) {
      const dato = pendiente.dato;
      aplicar((d) => agregar(d, { ...base, type: 'stat', w: Math.max(base.w, 0.32), ar: PROPORCION_DE_DATO, content: dato }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'swatch') {
      // Una muestra nace en un neutro y pide su color de una vez.
      aplicar((d) => agregar(d, { ...base, type: 'swatch', ar: PROPORCION_DE_MUESTRA, style: { color: MUESTRA_SIN_COLOR }, content: { text: '' } }));
      elegir(nuevoId);
      setColorDe('elemento');
      return;
    }
    if ((tipo === 'checklist' || tipo === 'timeline' || tipo === 'mood' || tipo === 'song' || tipo === 'date') && pendiente.modulo) {
      const contenido = pendiente.modulo;
      // Cada uno nace de un tamaño que se lee: la fecha a lo ancho, la carita más chica.
      const w = tipo === 'date' ? 0.42 : tipo === 'mood' ? 0.2 : Math.max(base.w, 0.32);
      aplicar((d) => agregar(d, { ...base, type: tipo, w, ar: PROPORCION_NUEVA[tipo], content: contenido }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'book' && pendiente.libro) {
      const libro = pendiente.libro;
      aplicar((d) => agregar(d, { ...base, type: 'book', ar: 1.5, content: { itemId: libro } }));
      elegir(nuevoId);
      return;
    }
    if (tipo === 'image' && pendiente.imagen && userId) {
      const imagen = pendiente.imagen;
      // En la carpeta del libro, como las imágenes pegadas al leer (T289).
      const ruta = `${userId}/${item}/anotaciones/${nuevoId}.jpg`;
      setVistasPrevias((v) => new Map(v).set(ruta, imagen.vistaPrevia));
      aplicar((d) => agregar(d, { ...base, type: 'image', content: { path: ruta } }));
      elegir(nuevoId);
      subirImagen(item, nuevoId, imagen.jpeg).catch(() => {
        aplicar((d) => quitar(d, [nuevoId]));
        avisar({ message: a.imageFailed });
      });
    }
  };

  const alMensaje = (m: MensajeDelMotor) => {
    switch (m.type) {
      case 'opened':
        setAperturas((n) => n + 1);
        return;
      case 'place':
        pegar(m.locator);
        return;
      case 'move':
        aplicar((d) => mover(d, m.id, m.locator, m.rot));
        setRecienPuesta(null);
        return;
      case 'moves':
        aplicar((d) => m.items.reduce((acc, x) => mover(acc, x.id, x.locator), d));
        return;
      case 'rotate':
        aplicar((d) => cambiar(d, m.id, { rot: m.rot }));
        return;
      case 'text': {
        // Un texto que se queda vacío se quita, como en el libro (T289).
        const e = doc.elements.find((x) => x.id === m.id);
        if (!e) return;
        if (!m.text.trim()) aplicar((d) => quitar(d, [m.id]));
        else if (m.text !== e.content.text) aplicar((d) => cambiar(d, m.id, { content: { text: m.text } }));
        return;
      }
      case 'select':
        if (varios && seleccion && m.id && m.id !== seleccion) {
          const otros = elegidos.includes(m.id) ? elegidos.filter((x) => x !== m.id) : [...elegidos, m.id];
          elegir(seleccion, otros);
        } else {
          setSeleccion(m.id);
          setElegidos([]);
          if (!m.id) setVarios(false);
        }
        return;
      case 'edit': {
        // Doble toque: un texto se escribe ahí mismo; un módulo abre su hoja (T343).
        const e = doc.elements.find((x) => x.id === m.id);
        elegir(m.id);
        if (e?.type === 'polaroid') pedirFoto(e);
        else if (e?.type === 'quote') setCitaPara('editar');
        else if (e?.type === 'rating') setCalificando(true);
        else if (e?.type === 'book') setLibroPara('cambiar');
        else if (e?.type === 'stat') setDatoPara('cambiar');
        else if (e && MODULOS_MAS.includes(e.type)) setMasPara({ tipo: e.type as ModuloMas, modo: 'editar' });
        else if (e?.type === 'swatch') setNombreDeMuestra({ id: e.id, texto: e.content.text ?? '' });
        else motor.current?.send({ type: 'write', id: m.id });
        return;
      }
      case 'remove':
        quitarElementos([m.id]);
        soltar();
        return;
      case 'exported':
        void compartir(m);
        return;
      case 'bounds':
        setCajaElegida(m.id ? { id: m.id, ...m.rect } : null);
        return;
      default:
        return;
    }
  };

  /** Lo llenado en la hoja de un módulo de T349b: cambia el elegido o espera el toque en la página para pegarse. */
  const guardarMas = (contenido: ElementoDeLienzo['content']) => {
    const para = masPara;
    setMasPara(null);
    if (!para) return;
    if (para.modo === 'editar' && elegido) {
      aplicar((d) => cambiar(d, elegido.id, { content: contenido }));
      return;
    }
    porPegar.current = { modulo: contenido };
    ponerHerramienta(para.tipo, PROPORCION_NUEVA[para.tipo]);
  };

  /**
   * Pegar un fragmento (RF-CC24; T349): uno de texto, como cita con su página (y su libro, si es de otro); uno de
   * imagen, como imagen. La imagen se copia al recorte: si después se borra el fragmento, el recorte no la pierde.
   */
  const pegarFragmento = async (f: LibraryClip, url: string | null) => {
    setEligiendoFragmento(false);
    if (f.kind === 'text') {
      const deOtro = lienzo.data?.context !== 'book' || f.item_id !== item;
      porPegar.current = {
        cita: { text: f.text ?? '', who: deOtro ? f.book_title : '', chapter: '', ...(f.locator.page ? { page: String(f.locator.page) } : {}), note: f.note ?? '' },
      };
      ponerHerramienta('quote', 0.6);
      return;
    }
    if (!url) return;
    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      const jpeg = new Uint8Array(await respuesta.arrayBuffer());
      porPegar.current = { imagen: { jpeg, ar: f.ar ?? 1, vistaPrevia: url } };
      ponerHerramienta('image', f.ar ?? 1);
    } catch {
      avisar({ message: c.fragmentFailed });
    }
  };

  const elegirImagen = async (origen: 'galeria' | 'camara') => {
    setEligiendoImagen(false);
    try {
      const uri = origen === 'camara' ? await desdeCamara() : await desdeGaleria();
      if (!uri) return;
      const lista = await prepararImagenPegada(uri);
      const destino = destinoDeImagen.current;
      destinoDeImagen.current = null;
      if (destino) {
        ponerFoto(destino.polaroid, destino.hueco, lista);
        return;
      }
      porPegar.current = { imagen: { jpeg: lista.jpeg, ar: lista.alto / lista.ancho, vistaPrevia: lista.vistaPrevia } };
      ponerHerramienta('image', lista.alto / lista.ancho);
    } catch (e) {
      avisar({ message: e instanceof Error ? e.message : a.imageFailed });
    }
  };

  /** Elegir de dónde sale una imagen: en la web, un archivo; en el teléfono, galería o cámara. */
  const buscarImagen = (destino: DestinoDeImagen) => {
    destinoDeImagen.current = destino;
    if (Platform.OS === 'web') void elegirImagen('galeria');
    else setEligiendoImagen(true);
  };

  /** Una polaroid de una foto la recibe directo; de varias, primero se elige el hueco. */
  const pedirFoto = (e: ElementoDeLienzo) => {
    if (fotosDePolaroid(e.content.variant, e.ar) > 1) setHuecoPara(e.id);
    else buscarImagen({ polaroid: e.id, hueco: 0 });
  };

  /** La foto de un hueco de una polaroid (T343): se sube como las imágenes y la de antes se deja para borrarse. */
  const ponerFoto = (elId: string, hueco: number, imagen: { jpeg: Uint8Array; vistaPrevia: string }) => {
    const e = doc.elements.find((x) => x.id === elId);
    if (!e || !userId) return;
    const fotoId = uuidv4();
    const ruta = `${userId}/${item}/anotaciones/${fotoId}.jpg`;
    const antes = e.content.paths ?? [];
    // En la tira de película se conservan las fotos de los cuadros que ahora no caben (T383).
    const paths = Array.from({ length: Math.max(fotosDePolaroid(e.content.variant, e.ar), antes.length) }, (_, i) => (i === hueco ? ruta : (antes[i] ?? '')));
    setVistasPrevias((v) => new Map(v).set(ruta, imagen.vistaPrevia));
    aplicar((d) => cambiar(d, elId, { content: { paths } }));
    if (antes[hueco]) limpiarImagenes(item, id, archivosDeImagenes([{ ...e, content: { ...e.content, paths: [antes[hueco]] } }]));
    subirImagen(item, fotoId, imagen.jpeg).catch(() => {
      aplicar((d) => cambiar(d, elId, { content: { paths: paths.map((r) => (r === ruta ? '' : r)) } }));
      avisar({ message: a.imageFailed });
    });
  };

  const cambiarPolaroid = (variant: VarianteDePolaroid) => {
    setPolaroidPara(null);
    if (!elegido || elegido.type !== 'polaroid') return;
    // A la tira de película le caben todas (hasta 12): no sobra ninguna.
    const sobran = variant === 'film' ? [] : (elegido.content.paths ?? []).slice(FOTOS_DE_POLAROID[variant]).filter(Boolean);
    aplicar((d) => cambiar(d, elegido.id, { ar: PROPORCION_DE_POLAROID[variant], content: { variant } }));
    limpiarImagenes(item, id, archivosDeImagenes([{ ...elegido, content: { ...elegido.content, paths: sobran } }]));
  };

  // ─── Lo que se le hace a lo elegido (RF-CC9): a todo lo que va junto ──────────
  const acciones = {
    alFrente: () => aplicar((d) => capa(d, juntos, 'front')),
    atras: () => aplicar((d) => capa(d, juntos, 'back')),
    bloquear: () => aplicar((d) => bloquear(d, juntos, !elegido?.locked)),
    duplicar: () => {
      let nuevos: string[] = [];
      aplicar((d) => {
        const r = duplicar(d, juntos, uuidv4);
        nuevos = r.ids;
        return r.doc;
      });
      setVarios(false);
      if (nuevos[0]) elegir(nuevos[0]);
    },
    agrupar: () => {
      aplicar((d) => agrupar(d, juntos, uuidv4()));
      setVarios(false);
      if (elegido) elegir(elegido.id);
    },
    desagrupar: () => {
      aplicar((d) => desagrupar(d, juntos));
      if (elegido) elegir(elegido.id);
    },
    quitar: () => {
      quitarElementos(juntos);
      soltar();
    },
  };

  /** La imagen del recorte (RF-CC25): el motor la dibuja y aquí se comparte (o se descarga en la web). */
  const exportar = () => {
    soltar();
    setExportando(true);
    motor.current?.send({ type: 'export', width: 1600 });
  };
  const compartir = async (m: Extract<MensajeDelMotor, { type: 'exported' }>) => {
    setExportando(false);
    if ('error' in m) {
      avisar({ message: c.exportFailed });
      return;
    }
    try {
      const nombre = nombreDeExportacion(editor.titulo, c.title);
      const r = await shareImage(archivoDeExportacion(m.dataUrl, nombre), nombre);
      if (r === 'downloaded') avisar({ message: c.exported });
    } catch {
      avisar({ message: c.exportFailed });
    }
  };

  const elegirColor = (hex: string | null) => {
    const de = colorDe;
    setColorDe(null);
    if (de === 'fondo') aplicar((d) => conFondo(d, hex));
    else if (de === 'elemento') aplicar((d) => conEstilo(d, juntos, { color: hex ?? undefined }));
    else if (de === 'forma') setFormaNueva((f) => ({ ...f, color: hex }));
    else if (de === 'tarjeta') aplicar((d) => conEstilo(d, juntos, { fill: hex ?? undefined }));
    else if (de === 'borde') aplicar((d) => conEstilo(d, juntos, { border: hex ? { width: elegido?.style.border?.width ?? 0.004, color: hex } : undefined }));
  };
  // El fondo sin color es el papel blanco: el selector empieza ahí.
  const colorActual = colorDe === 'fondo' ? (fondo ?? PAPEL_DE_LIENZO) : colorDe === 'elemento' ? (elegido?.style.color ?? null) : colorDe === 'borde' ? (elegido?.style.border?.color ?? null) : colorDe === 'forma' ? (formaNueva.color ?? FORMA_GRIS) : colorDe === 'tarjeta' ? (elegido?.style.fill ?? TARJETA_DE_CITA) : null;

  const icono = (Icono: typeof Type, color: string = theme.text) => <Icono size={IconSize.action} strokeWidth={IconStroke} color={color} />;
  const sh = c.short;
  const volver = () => {
    editor.guardarYa();
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/library');
  };

  if (lienzo.isError && !lienzo.data) {
    return (
      <View style={[styles.pantalla, { backgroundColor: theme.background, paddingTop: insets.top }]}>
        <View style={styles.barra}>
          <IconButton label={tx.common.back} onPress={volver}>
            {icono(ChevronLeft)}
          </IconButton>
        </View>
        <ErrorState message={c.notFound} onRetry={() => void lienzo.refetch()} />
      </View>
    );
  }

  // A qué hueco va la foto: los de la polaroid elegida (en la tira de película, los cuadros que caben; T383).
  const polaroidDelHueco = doc.elements.find((e) => e.id === huecoPara);
  const fotosDeHueco = polaroidDelHueco ? fotosDePolaroid(polaroidDelHueco.content.variant, polaroidDelHueco.ar) : 0;
  const tituloVisible = cara ? `${tj.faces[cara]} · ${journal.data?.title ?? ''}` : editor.titulo || c.untitled;
  const aviso = exportando ? c.exporting : arrastrando ? c.addPanel.dropHere : herramienta === 'textbox' ? a.textboxOn : herramienta === 'image' ? a.imageOn : herramienta === 'sticker' ? a.stickerOn : herramienta === 'shape' ? c.shapeOn : herramienta ? c.placeOn : null;

  // Qué hoja está abierta (T392): en la web ancha, las de agregar van en el panel izquierdo y las de editar en el
  // derecho, sin tapar la página (RF-CC32); en el teléfono siguen siendo hojas.
  const paraAgregar =
    eligiendoSticker ||
    eligiendoAsset ||
    eligiendoFragmento ||
    libroPara === 'nuevo' ||
    datoPara === 'nuevo' ||
    citaPara === 'nueva' ||
    masPara?.modo === 'nuevo' ||
    colorDe === 'forma' ||
    polaroidPara === 'nueva';
  const hayHoja =
    paraAgregar ||
    conEstiloAbierto ||
    colorDe !== null ||
    citaPara !== null ||
    (calificando && elegido?.type === 'rating') ||
    libroPara !== null ||
    datoPara !== null ||
    huecoPara !== null ||
    pieDe !== null ||
    polaroidPara !== null ||
    masPara !== null ||
    nombreDeMuestra !== null ||
    renombrando !== null ||
    verColoresDePagina ||
    eligiendoSentido ||
    eligiendoAcabado ||
    nombrePlantilla !== null ||
    eligiendoImagen;
  const derecha = ancho && ((hayHoja && !paraAgregar) || !!elegido || verCapas);
  // Si no caben los dos paneles, el de agregar se encoge a una columna de iconos.
  const encoger = derecha && !paraAgregar && anchoDeVentana < 1400 && !panelExpandido;
  // La acción propia de lo elegido, la primera de su barra flotante (T395).
  const principal: { label: string; caption: string; Icono: typeof Type } | null = !elegido
    ? null
    : elegido.type === 'polaroid'
      ? { label: c.photo, caption: sh.photo, Icono: Camera }
      : elegido.type === 'textbox'
        ? { label: a.write, caption: sh.write, Icono: Pencil }
        : elegido.type === 'quote'
          ? { label: c.quoteEdit, caption: sh.edit, Icono: Pencil }
          : elegido.type === 'rating'
            ? { label: c.ratingEdit, caption: sh.rating, Icono: Star }
            : elegido.type === 'book' && elegido.content.itemId
              ? { label: c.openBook, caption: sh.open, Icono: BookOpen }
              : MODULOS_MAS.includes(elegido.type)
                ? { label: c.more.edit, caption: sh.edit, Icono: Pencil }
                : elegido.type === 'stat'
                  ? { label: c.stats.change, caption: sh.change, Icono: ChartNoAxesColumn }
                  : elegido.type === 'swatch'
                    ? { label: c.swatchRename, caption: sh.name, Icono: Type }
                    : { label: c.style.open, caption: sh.style, Icono: Palette };
  const hacerPrincipal = () => {
    const e = elegido;
    if (!e) return;
    if (e.type === 'polaroid') pedirFoto(e);
    else if (e.type === 'textbox') motor.current?.send({ type: 'write', id: e.id });
    else if (e.type === 'quote') setCitaPara('editar');
    else if (e.type === 'rating') setCalificando(true);
    else if (e.type === 'book' && e.content.itemId) router.push({ pathname: '/(app)/book/[id]', params: { id: e.content.itemId } });
    else if (MODULOS_MAS.includes(e.type)) setMasPara({ tipo: e.type as ModuloMas, modo: 'editar' });
    else if (e.type === 'stat') setDatoPara('cambiar');
    else if (e.type === 'swatch') setNombreDeMuestra({ id: e.id, texto: e.content.text ?? '' });
    else setConEstiloAbierto(true);
  };
  const capas = (
    <CanvasLayers
      elementos={doc.elements}
      elegido={seleccion}
      tituloDeLibro={(libro) => piezas.data?.find((p) => p.id === libro)?.title}
      onElegir={(x) => {
        setVarios(false);
        elegir(x);
      }}
      onMover={(x, hacia) => aplicar((d) => unaCapa(d, [x], hacia))}
    />
  );
  const hojas = (
    <>
        <ListSheet
          visible={masPara?.tipo === 'checklist' || masPara?.tipo === 'timeline'}
          conCasillas={masPara?.tipo === 'checklist'}
          valor={masPara?.modo === 'editar' && elegido ? { text: elegido.content.text ?? '', items: elegido.content.items ?? [] } : null}
          onClose={() => setMasPara(null)}
          onGuardar={(l) => guardarMas(masPara?.tipo === 'checklist' ? { text: l.text, items: l.items } : { items: l.items })}
        />
        <MoodSheet
          visible={masPara?.tipo === 'mood'}
          valor={masPara?.modo === 'editar' && elegido?.type === 'mood' ? { mood: elegido.content.mood ?? 'happy', text: elegido.content.text ?? '' } : null}
          onClose={() => setMasPara(null)}
          onGuardar={(m) => guardarMas(m)}
        />
        <SongSheet
          visible={masPara?.tipo === 'song'}
          valor={masPara?.modo === 'editar' && elegido?.type === 'song' ? { text: elegido.content.text ?? '', who: elegido.content.who ?? '' } : null}
          onClose={() => setMasPara(null)}
          onGuardar={(x) => guardarMas(x)}
        />
        <DateSheet
          visible={masPara?.tipo === 'date'}
          valor={masPara?.modo === 'editar' && elegido?.type === 'date' ? { date: elegido.content.date ?? '', place: elegido.content.place ?? '' } : null}
          onClose={() => setMasPara(null)}
          onGuardar={(x) => guardarMas(x)}
        />
        <Sheet visible={datoPara !== null} onClose={() => setDatoPara(null)} title={c.stats.title}>
          <View style={styles.renombrar}>
            <AppText variant="body" color="textSecondary">
              {c.stats.hint}
            </AppText>
            <Segmented
              options={[
                { value: 'year', label: c.stats.thisYear(new Date().getFullYear()) },
                { value: 'all', label: c.stats.always },
              ]}
              value={datoPara === 'cambiar' && elegido?.type === 'stat' ? (elegido.content.year === null || elegido.content.year === undefined ? 'all' : 'year') : anioDelDato}
              onChange={(v) => {
                setAnioDelDato(v);
                if (datoPara === 'cambiar' && elegido?.type === 'stat') {
                  const year = v === 'all' ? null : (elegido.content.year ?? new Date().getFullYear());
                  aplicar((d) => cambiar(d, elegido.id, { content: { year } }));
                }
              }}
              fullWidth
            />
            <View>
              {DATOS_DE_BIBLIOTECA.map((dato) => (
                <ActionRow
                  key={dato}
                  icon={icono(ChartNoAxesColumn)}
                  label={c.stats.names[dato]}
                  onPress={() => {
                    const para = datoPara;
                    setDatoPara(null);
                    if (para === 'cambiar' && elegido?.type === 'stat') {
                      aplicar((d) => cambiar(d, elegido.id, { content: { stat: dato } }));
                      return;
                    }
                    // "Este año" queda fijo: el Journal de 2026 sigue contando 2026 en 2027.
                    porPegar.current = { dato: { stat: dato, year: anioDelDato === 'all' ? null : new Date().getFullYear() } };
                    ponerHerramienta('stat', PROPORCION_DE_DATO);
                  }}
                />
              ))}
            </View>
          </View>
        </Sheet>
        <Sheet visible={nombreDeMuestra !== null} onClose={() => setNombreDeMuestra(null)} title={c.swatchRename}>
          <View style={styles.renombrar}>
            <TextField
              label={c.swatchName}
              value={nombreDeMuestra?.texto ?? ''}
              onChangeText={(texto) => setNombreDeMuestra((m) => (m ? { ...m, texto } : m))}
              placeholder={c.swatchNamePlaceholder}
              maxLength={40}
              autoFocus
              returnKeyType="done"
            />
            <Button
              title={c.save}
              onPress={() => {
                const m = nombreDeMuestra;
                setNombreDeMuestra(null);
                if (m) aplicar((d) => cambiar(d, m.id, { content: { text: m.texto.trim() } }));
              }}
            />
          </View>
        </Sheet>
        <FragmentSheet
          visible={eligiendoFragmento}
          itemId={lienzo.data?.context === 'book' ? item : null}
          onClose={() => setEligiendoFragmento(false)}
          onElegir={(f, url) => void pegarFragmento(f, url)}
        />
        <CanvasStyleSheet
          elemento={conEstiloAbierto && colorDe === null ? elegido : null}
          onClose={() => setConEstiloAbierto(false)}
          onCambiar={(estilo) => aplicar((d) => conEstilo(d, juntos, estilo))}
          onColor={() => setColorDe('elemento')}
          onColorDeBorde={() => setColorDe('borde')}
          onColorDeTarjeta={() => setColorDe('tarjeta')}
        />
        <ColorPickerSheet
          visible={colorDe !== null}
          titulo={colorDe === 'fondo' ? c.backgroundTitle : colorDe === 'borde' ? c.style.borderColor : colorDe === 'forma' ? c.addPanel.fill : colorDe === 'tarjeta' ? c.cardColor : c.style.color}
          valor={colorActual}
          ninguno={
            colorDe === 'fondo'
              ? c.paper
              : colorDe === 'borde'
                ? c.style.borderNone
                : // Hundido o en relieve (T366): sin color toma el tono del material.
                  colorDe === 'elemento' && (elegido?.style.treatment === 'debossed' || elegido?.style.treatment === 'embossed')
                  ? c.finish.original
                  : undefined
          }
          onClose={() => setColorDe(null)}
          onElegir={elegirColor}
        />
        <Sheet visible={renombrando !== null} onClose={() => setRenombrando(null)} title={c.rename}>
          <View style={styles.renombrar}>
            <TextField label={c.renameLabel} value={renombrando ?? ''} onChangeText={setRenombrando} placeholder={c.renamePlaceholder} maxLength={120} autoFocus returnKeyType="done" />
            <Button
              title={c.save}
              onPress={() => {
                editor.renombrar(renombrando ?? '');
                setRenombrando(null);
              }}
            />
          </View>
        </Sheet>
        <Sheet visible={verColoresDePagina && rolDePagina === null} onClose={() => setVerColoresDePagina(false)} title={c.pageColors.title}>
          <View style={styles.renombrar}>
            {/* En una tapa el papel es el material del Journal: solo tinta y acento. */}
            <PageColorRows valores={coloresDe(doc)} sinPapel={!!cara} onElegir={setRolDePagina} />
          </View>
        </Sheet>
        <ColorPickerSheet
          visible={rolDePagina !== null}
          titulo={rolDePagina === 'papel' ? c.pageColors.paper : rolDePagina === 'tinta' ? c.pageColors.ink : c.pageColors.accent}
          valor={rolDePagina ? coloresDe(doc)[rolDePagina] : null}
          ninguno={rolDePagina === 'papel' ? c.paper : undefined}
          onClose={() => setRolDePagina(null)}
          onElegir={(hex) => {
            const rol = rolDePagina;
            setRolDePagina(null);
            if (!rol) return;
            if (rol === 'papel') aplicar((d) => conColores(d, { papel: hex }));
            else if (hex) aplicar((d) => conColores(d, { [rol]: hex }));
          }}
        />
        <Sheet visible={eligiendoSentido} onClose={() => setEligiendoSentido(false)} title={c.direction.title}>
          {SENTIDOS.map((sentido) => {
            const actual = (elegido?.style.direction ?? 'horizontal') === sentido;
            return (
              <ActionRow
                key={sentido}
                icon={icono(actual ? Check : ArrowDownUp, actual ? theme.text : theme.textTertiary)}
                label={actual ? `${c.direction[sentido]} · ${c.direction.current}` : c.direction[sentido]}
                onPress={() => {
                  setEligiendoSentido(false);
                  if (!elegido) return;
                  const alto = aspecto ?? proporcionDePagina(orientacion ?? 'portrait');
                  aplicar((d) => conSentido(d, elegido.id, sentido, alto));
                }}
              />
            );
          })}
        </Sheet>
        <Sheet visible={eligiendoAcabado} onClose={() => setEligiendoAcabado(false)} title={c.finish.title}>
          <AppText variant="body" color="textSecondary" style={styles.pista}>
            {c.finish.hint}
          </AppText>
          {TRATAMIENTOS.map((t) => {
            const actual = (elegido?.style.treatment ?? 'printed') === t;
            return (
              <ActionRow
                key={t}
                icon={icono(actual ? Check : Stamp, actual ? theme.text : theme.textTertiary)}
                label={actual ? `${c.finish[t]} · ${c.finish.current}` : c.finish[t]}
                onPress={() => {
                  setEligiendoAcabado(false);
                  // El color elegido se queda (T366): hundido y relieve lo toman; "Original" en Color vuelve al material.
                  aplicar((d) => conEstilo(d, juntos, { treatment: t === 'printed' ? undefined : t }));
                }}
              />
            );
          })}
        </Sheet>
        <Sheet visible={eligiendoImagen} onClose={() => setEligiendoImagen(false)} title={c.image}>
          <ActionRow icon={icono(ImagePlus)} label={a.imageGallery} onPress={() => void elegirImagen('galeria')} />
          {PUEDE_TOMAR_FOTO ? <ActionRow icon={icono(ImagePlus)} label={a.imageCamera} onPress={() => void elegirImagen('camara')} /> : null}
        </Sheet>
        <Sheet visible={nombrePlantilla !== null} onClose={() => setNombrePlantilla(null)} title={c.templates.save}>
          <View style={styles.renombrar}>
            <TextField
              label={c.templates.nameLabel}
              value={nombrePlantilla ?? ''}
              onChangeText={setNombrePlantilla}
              placeholder={c.templates.namePlaceholder}
              maxLength={80}
              autoFocus
              returnKeyType="done"
            />
            <Button
              title={c.save}
              disabled={!nombrePlantilla?.trim() || guardarPlantilla.isPending}
              onPress={() => {
                const nombre = (nombrePlantilla ?? '').trim();
                if (!nombre || !lienzo.data) return;
                // Sin fotos ni imágenes propias; el libro del recorte queda como "este libro" (RF-CC20).
                guardarPlantilla.mutate(
                  { name: nombre, orientation: lienzo.data.orientation, doc: comoPlantilla(doc, item) },
                  {
                    onSuccess: () => {
                      setNombrePlantilla(null);
                      avisar({ message: c.templates.saved });
                    },
                    onError: (e) => avisar({ message: e.message }),
                  },
                );
              }}
            />
          </View>
        </Sheet>
        <AssetSheet
          visible={eligiendoAsset}
          onClose={() => setEligiendoAsset(false)}
          onElegir={(asset) => {
            setEligiendoAsset(false);
            porPegar.current = { asset };
            ponerHerramienta('asset', asset.ar);
          }}
        />
        <PolaroidSheet
          visible={polaroidPara !== null}
          valor={polaroidPara === 'cambiar' && elegido?.type === 'polaroid' ? elegido.content.variant : undefined}
          onClose={() => setPolaroidPara(null)}
          onElegir={(v) => {
            if (polaroidPara === 'cambiar') {
              cambiarPolaroid(v);
              return;
            }
            setPolaroidPara(null);
            porPegar.current = { variante: v };
            ponerHerramienta('polaroid', PROPORCION_DE_POLAROID[v]);
          }}
        />
        <QuoteSheet
          visible={citaPara !== null}
          valor={
            citaPara === 'editar' && elegido?.type === 'quote'
              ? { text: elegido.content.text ?? '', who: elegido.content.who ?? '', chapter: elegido.content.chapter ?? '', page: elegido.content.page ?? '', note: elegido.content.note ?? '' }
              : null
          }
          aspecto={citaPara === 'editar' && elegido?.type === 'quote' ? (elegido.style.look ?? 'plain') : 'plain'}
          libros={librosParaCita}
          onClose={() => setCitaPara(null)}
          onGuardar={(cita, aspecto) => {
            const para = citaPara;
            setCitaPara(null);
            if (para === 'editar' && elegido?.type === 'quote') {
              const look = aspecto === 'plain' ? undefined : aspecto;
              // Al pasar a polaroid crece hacia abajo para el marco; al volver, regresa (T393).
              const antes = elegido.style.look === 'polaroid';
              const ar = look === 'polaroid' && !antes ? { ar: elegido.ar + 0.25 } : look !== 'polaroid' && antes ? { ar: Math.max(0.3, elegido.ar - 0.25) } : {};
              aplicar((d) => cambiar(d, elegido.id, { ...ar, style: { look }, content: { ...cita, page: cita.page ?? '' } }));
              return;
            }
            porPegar.current = { cita, aspecto };
            ponerHerramienta('quote', 0.6);
          }}
        />
        <RatingSheet
          visible={calificando && elegido?.type === 'rating'}
          valor={elegido?.type === 'rating' ? { scale: elegido.content.scale ?? 'stars', value: elegido.content.value ?? 0 } : null}
          onClose={() => setCalificando(false)}
          onCambiar={(v) => {
            if (elegido?.type !== 'rating') return;
            const ar = v.scale !== elegido.content.scale ? { ar: PROPORCION_DE_RATING[v.scale] } : {};
            aplicar((d) => cambiar(d, elegido.id, { ...ar, content: v }));
          }}
        />
        <Sheet visible={libroPara !== null} onClose={() => setLibroPara(null)} title={c.bookTitle} scrollable={false} maxHeightRatio={0.8}>
          <BookList
            piezas={piezas.data}
            cargando={piezas.isPending}
            error={piezas.isError}
            onReintentar={() => void piezas.refetch()}
            valor={libroPara === 'cambiar' && elegido?.type === 'book' ? (elegido.content.itemId ?? null) : null}
            onElegir={(libro) => {
              const para = libroPara;
              setLibroPara(null);
              if (!libro) return;
              if (para === 'cambiar' && elegido?.type === 'book') {
                aplicar((d) => cambiar(d, elegido.id, { content: { itemId: libro } }));
                return;
              }
              porPegar.current = { libro };
              ponerHerramienta('book', 1.5);
            }}
          />
        </Sheet>
        <Sheet visible={huecoPara !== null} onClose={() => setHuecoPara(null)} title={c.photoTitle}>
          {Array.from({ length: fotosDeHueco }, (_, i) => (
            <ActionRow
              key={i}
              icon={icono(Camera)}
              label={c.photoN(i + 1)}
              onPress={() => {
                const para = huecoPara;
                setHuecoPara(null);
                if (para) buscarImagen({ polaroid: para, hueco: i });
              }}
            />
          ))}
        </Sheet>
        <Sheet visible={pieDe !== null} onClose={() => setPieDe(null)} title={c.captionAction}>
          <View style={styles.renombrar}>
            <TextField
              label={c.captionLabel}
              value={pieDe?.texto ?? ''}
              onChangeText={(texto) => setPieDe((p) => (p ? { ...p, texto } : p))}
              placeholder={c.captionPlaceholder}
              maxLength={80}
              autoFocus
              returnKeyType="done"
            />
            <Button
              title={c.save}
              onPress={() => {
                const p = pieDe;
                setPieDe(null);
                if (p) aplicar((d) => cambiar(d, p.id, { content: { text: p.texto.trim() } }));
              }}
            />
          </View>
        </Sheet>
        <StickerSheet
          visible={eligiendoSticker}
          propios={{ stickers: misStickers.data ?? [], imagenes: imagenesPropias }}
          onClose={() => setEligiendoSticker(false)}
          onElegir={(s) => {
            setEligiendoSticker(false);
            porPegar.current = { sticker: s };
            ponerHerramienta('sticker', s.ar);
          }}
        />
    </>
  );

  return (
    <View style={[styles.pantalla, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <View style={[styles.barra, { borderBottomColor: theme.border }]}>
        <IconButton label={tx.common.back} onPress={volver}>
          {icono(ChevronLeft)}
        </IconButton>
        {cara ? (
          <View style={styles.titulo}>
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.centro} accessibilityRole="header">
              {tituloVisible}
            </AppText>
          </View>
        ) : (
          <Pressable
            style={styles.titulo}
            onPress={() => setRenombrando(editor.titulo)}
            accessibilityRole="button"
            accessibilityLabel={`${tituloVisible}. ${c.rename}`}>
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.centro} accessibilityRole="header">
              {tituloVisible}
            </AppText>
          </Pressable>
        )}
        <IconButton label={a.undo} onPress={editor.deshacer} disabled={!editor.puedeDeshacer}>
          {icono(Undo2, editor.puedeDeshacer ? theme.text : theme.textTertiary)}
        </IconButton>
        <IconButton label={a.redo} onPress={editor.rehacer} disabled={!editor.puedeRehacer}>
          {icono(Redo2, editor.puedeRehacer ? theme.text : theme.textTertiary)}
        </IconButton>
      </View>

      <View style={[styles.cuerpo, ancho ? styles.cuerpoAncho : null]}>
        {ancho && encoger ? (
          <View style={[styles.riel, { borderRightColor: theme.border, backgroundColor: theme.surface }]}>
            <CanvasAddRail onElegir={elegirPieza} onExpandir={() => setPanelExpandido(true)} />
          </View>
        ) : ancho ? (
          // El panel "Agregar" fijo a la izquierda en la web ancha (RF-CC26); lo que se elige ahí se abre en su lugar.
          <View style={[styles.panelIzquierdo, { borderRightColor: theme.border, backgroundColor: theme.surface }]}>
            {paraAgregar ? (
              <SheetDock>{hojas}</SheetDock>
            ) : (
              <ScrollView contentContainerStyle={styles.panelRelleno} keyboardShouldPersistTaps="handled">
                <CanvasAddPanel
                  modo="panel"
                  onElegir={elegirPieza}
                  formaNueva={formaNueva}
                  onFormaNueva={setFormaNueva}
                  onMasColores={() => setColorDe('forma')}
                  onArrastre={alArrastrar}
                />
              </ScrollView>
            )}
          </View>
        ) : null}
        <View style={styles.flex}>
          <View ref={lienzoRef} style={styles.lienzo} onLayout={(e) => setAnchoDeLienzo(e.nativeEvent.layout.width)}>
            <ReaderEngine ref={motor} onMessage={alMensaje} />
            {ancho && elegido && cajaElegida?.id === elegido.id && !varios && !elegido.locked && !aviso ? (
              // Lo más usado junto a lo elegido (RF-CC31; T395): arriba de la pieza o, si no cabe, abajo.
              <View
                style={[
                  styles.flotante,
                  {
                    // Encima del asa de girar (que sale arriba de la pieza) para no taparla.
                    top: cajaElegida.y > 104 ? cajaElegida.y - 100 : cajaElegida.y + cajaElegida.h + 16,
                    left: Math.min(Math.max(cajaElegida.x + cajaElegida.w / 2, 170), Math.max(170, anchoDeLienzo - 170)),
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
                accessibilityLabel={c.floatingBar}>
                {principal ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={principal.label}
                    onPress={hacerPrincipal}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.flotantePrincipal, pressed || hovered ? { backgroundColor: theme.surfaceAlt } : null]}>
                    {icono(principal.Icono)}
                    <AppText variant="label">{principal.caption}</AppText>
                  </Pressable>
                ) : null}
                <IconButton label={c.duplicate} onPress={acciones.duplicar}>
                  {icono(Copy)}
                </IconButton>
                <IconButton label={a.toFront} onPress={acciones.alFrente}>
                  {icono(BringToFront)}
                </IconButton>
                <IconButton label={a.toBack} onPress={acciones.atras}>
                  {icono(SendToBack)}
                </IconButton>
                <View style={[styles.separadorFlotante, { backgroundColor: theme.border }]} />
                <IconButton label={a.remove} onPress={acciones.quitar}>
                  {icono(Trash2, theme.danger)}
                </IconButton>
              </View>
            ) : null}
            {!abierto ? (
              <View style={[styles.cubre, { backgroundColor: theme.background }]}>
                <LoadingState label={c.loading} />
              </View>
            ) : null}
          </View>

          <View style={[styles.abajo, { borderTopColor: theme.border, backgroundColor: theme.surface, paddingBottom: insets.bottom + Spacing.sm }]}>
            {aviso ? (
              <View style={styles.aviso}>
                <AppText variant="label" color="textSecondary" style={styles.flex}>
                  {aviso}
                </AppText>
                <IconButton label={a.cancelTool} onPress={() => ponerHerramienta(null)}>
                  {icono(X)}
                </IconButton>
              </View>
            ) : elegido ? (
              <>
                <AppText variant="caption" color="textSecondary" style={styles.estado}>
                  {varios
                    ? `${c.chosen(juntos.length)} · ${c.selectManyOn}`
                    : enGrupo
                      ? c.grouped
                      : elegido.locked
                        ? a.lockedHint
                        : elegido.id === recienPuesta
                          ? c.addPanel.placed
                          : ' '}
                </AppText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
                  {!varios && !elegido.locked && elegido.type === 'polaroid' ? (
                    <>
                      <BotonDeBarra label={c.photo} caption={sh.photo} icono={Camera} onPress={() => pedirFoto(elegido)} />
                      <BotonDeBarra label={c.captionAction} caption={sh.caption} icono={Type} onPress={() => setPieDe({ id: elegido.id, texto: elegido.content.text ?? '' })} />
                      <BotonDeBarra label={c.changePolaroid} caption={sh.change} icono={Frame} onPress={() => setPolaroidPara('cambiar')} />
                    </>
                  ) : null}
                  {!varios && !elegido.locked && elegido.type === 'quote' ? <BotonDeBarra label={c.quoteEdit} caption={sh.edit} icono={Pencil} onPress={() => setCitaPara('editar')} /> : null}
                  {!varios && !elegido.locked && elegido.type === 'rating' ? <BotonDeBarra label={c.ratingEdit} caption={sh.rating} icono={Star} onPress={() => setCalificando(true)} /> : null}
                  {!varios && elegido.type === 'book' && elegido.content.itemId ? (
                    <>
                      <BotonDeBarra label={c.openBook} caption={sh.open} icono={BookOpen} onPress={() => router.push({ pathname: '/(app)/book/[id]', params: { id: elegido.content.itemId as string } })} />
                      {!elegido.locked ? <BotonDeBarra label={c.changeBook} caption={sh.change} icono={LibraryBig} onPress={() => setLibroPara('cambiar')} /> : null}
                    </>
                  ) : null}
                  {!varios && !elegido.locked && MODULOS_MAS.includes(elegido.type) ? <BotonDeBarra label={c.more.edit} caption={sh.edit} icono={Pencil} onPress={() => setMasPara({ tipo: elegido.type as ModuloMas, modo: 'editar' })} /> : null}
                  {!varios && !elegido.locked && elegido.type === 'stat' ? <BotonDeBarra label={c.stats.change} caption={sh.change} icono={ChartNoAxesColumn} onPress={() => setDatoPara('cambiar')} /> : null}
                  {!varios && !elegido.locked && elegido.type === 'swatch' ? <BotonDeBarra label={c.swatchRename} caption={sh.name} icono={Type} onPress={() => setNombreDeMuestra({ id: elegido.id, texto: elegido.content.text ?? '' })} /> : null}
                  {elegido.type === 'textbox' && !varios && !elegido.locked ? (
                    <>
                      <BotonDeBarra label={a.write} caption={sh.write} icono={Pencil} onPress={() => motor.current?.send({ type: 'write', id: elegido.id })} />
                      <BotonDeBarra label={c.rotate90} caption={sh.rotate} icono={RotateCw} onPress={() => aplicar((d) => cambiar(d, elegido.id, { rot: (elegido.rot + 90) % 360 }))} />
                      {cara ? <BotonDeBarra label={c.direction.title} caption={sh.direction} icono={ArrowDownUp} onPress={() => setEligiendoSentido(true)} /> : null}
                    </>
                  ) : null}
                  {cara && !elegido.locked && juntos.every((x) => CON_TRATAMIENTO.includes(doc.elements.find((e) => e.id === x)?.type ?? 'image'))
                    ? <BotonDeBarra label={c.finish.title} caption={sh.finish} icono={Stamp} onPress={() => setEligiendoAcabado(true)} />
                    : null}
                  <BotonDeBarra label={c.style.open} caption={sh.style} icono={Palette} onPress={() => setConEstiloAbierto(true)} />
                  <BotonDeBarra label={a.toFront} caption={sh.front} icono={BringToFront} onPress={acciones.alFrente} />
                  <BotonDeBarra label={a.toBack} caption={sh.back} icono={SendToBack} onPress={acciones.atras} />
                  <BotonDeBarra label={elegido.locked ? a.unlock : a.lock} caption={elegido.locked ? sh.unlock : sh.lock} icono={elegido.locked ? LockOpen : Lock} onPress={acciones.bloquear} />
                  <BotonDeBarra label={c.duplicate} caption={sh.duplicate} icono={Copy} onPress={acciones.duplicar} />
                  {ancho ? null : <BotonDeBarra label={c.layers.title} caption={sh.layers} icono={Layers} onPress={() => setVerCapas(true)} />}
                  <BotonDeBarra label={c.selectMany} caption={sh.selectMany} icono={SquareDashedMousePointer} onPress={() => setVarios((v) => !v)} selected={varios} />
                  {juntos.length > 1 && !enGrupo ? <BotonDeBarra label={c.group} caption={sh.group} icono={Group} onPress={acciones.agrupar} /> : null}
                  {enGrupo ? <BotonDeBarra label={c.ungroup} caption={sh.ungroup} icono={Ungroup} onPress={acciones.desagrupar} /> : null}
                  <BotonDeBarra label={a.remove} caption={sh.remove} icono={Trash2} onPress={acciones.quitar} danger={true} />
                  <Button title={a.done} variant="secondary" onPress={soltar} />
                </ScrollView>
              </>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila} accessibilityLabel={c.tools}>
                {ancho ? null : <Button title={c.add} icon={icono(Plus, theme.onInk)} onPress={() => setAgregando(true)} />}
                <BotonDeBarra label={c.layers.title} caption={sh.layers} icono={Layers} onPress={() => setVerCapas((v) => !v)} selected={ancho && verCapas} disabled={!doc.elements.length} />
                {cara ? null : (
                  <>
                    <BotonDeBarra label={c.background} caption={sh.background} icono={PaintBucket} onPress={() => setColorDe('fondo')} />
                    <BotonDeBarra label={c.pageColors.title} caption={sh.colors} icono={Palette} onPress={() => setVerColoresDePagina(true)} disabled={!doc.elements.length} />
                    <BotonDeBarra label={c.templates.save} caption={sh.template} icono={LayoutTemplate} onPress={() => setNombrePlantilla(editor.titulo)} disabled={!doc.elements.length} />
                    <BotonDeBarra label={c.export} caption={sh.export} icono={Share} onPress={exportar} disabled={exportando || !abierto} />
                  </>
                )}
              </ScrollView>
            )}
          </View>
        </View>
        {derecha ? (
          // Editar a la derecha (RF-CC32): la hoja abierta o, si no hay, Capas (RF-CC33).
          <View style={[styles.panelDerecho, { borderLeftColor: theme.border, backgroundColor: theme.surface }]}>
            {hayHoja && !paraAgregar ? (
              <SheetDock>{hojas}</SheetDock>
            ) : (
              <ScrollView contentContainerStyle={styles.panelRelleno}>
                <View style={styles.encabezadoDePanel}>
                  <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
                    {c.layers.title}
                  </AppText>
                  {verCapas && !elegido ? (
                    <IconButton label={tx.common.close} onPress={() => setVerCapas(false)}>
                      {icono(X, theme.textSecondary)}
                    </IconButton>
                  ) : null}
                </View>
                {capas}
              </ScrollView>
            )}
          </View>
        ) : null}
      </View>

      {arrastrando && !arrastrando.dentro ? (
        // Lo que se arrastra, junto al puntero, mientras no está sobre la página (ahí el motor dibuja su silueta).
        <View pointerEvents="none" style={[styles.arrastre, { left: arrastrando.x + 12, top: arrastrando.y + 12, backgroundColor: theme.ink }]}>
          <AppText variant="label" style={{ color: theme.onInk }}>
            {nombreDePieza(arrastrando.pieza, c)}
          </AppText>
        </View>
      ) : null}
      <Sheet visible={agregando && !ancho} onClose={() => setAgregando(false)} title={c.addTitle}>
        <CanvasAddPanel modo="hoja" onElegir={elegirPieza} formaNueva={formaNueva} onFormaNueva={setFormaNueva} onMasColores={() => setColorDe('forma')} />
      </Sheet>
      {ancho ? null : hojas}
      <Sheet visible={verCapas && !ancho} onClose={() => setVerCapas(false)} title={c.layers.title}>
        {capas}
      </Sheet>
    </View>
  );
}

/** Un botón de la barra con su nombre debajo (RF-CC31; T391). */
function BotonDeBarra({
  label,
  caption,
  icono: Icono,
  onPress,
  selected,
  danger,
  disabled,
}: {
  label: string;
  caption: string;
  icono: typeof Type;
  onPress: () => void;
  selected?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <ToolButton
      label={label}
      caption={caption}
      icon={<Icono size={IconSize.action} strokeWidth={IconStroke} color={danger ? theme.danger : disabled ? theme.textTertiary : theme.text} />}
      onPress={onPress}
      selected={selected}
      danger={danger}
      disabled={disabled}
    />
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth },
  titulo: { flex: 1, minHeight: 44, justifyContent: 'center' },
  centro: { textAlign: 'center' },
  renombrar: { gap: Spacing.lg, paddingBottom: Spacing.md },
  pista: { paddingBottom: Spacing.sm },
  cuerpo: { flex: 1 },
  cuerpoAncho: { flexDirection: 'row' },
  panelIzquierdo: { width: 316, borderRightWidth: StyleSheet.hairlineWidth },
  panelRelleno: { padding: Spacing.lg, gap: Spacing.md },
  panelDerecho: { width: 340, borderLeftWidth: StyleSheet.hairlineWidth },
  riel: { width: 64, borderRightWidth: StyleSheet.hairlineWidth },
  flotante: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: Spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    borderCurve: 'continuous',
    boxShadow: '0 4px 16px rgba(22,23,26,0.18)',
    transform: [{ translateX: '-50%' }],
  },
  flotantePrincipal: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: 44, paddingHorizontal: Spacing.md, borderRadius: 999, borderCurve: 'continuous' },
  separadorFlotante: { width: StyleSheet.hairlineWidth, height: 24, marginHorizontal: Spacing.xs },
  arrastre: { position: 'absolute', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: 999, borderCurve: 'continuous', boxShadow: '0 4px 16px rgba(22,23,26,0.18)' },
  encabezadoDePanel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  lienzo: { flex: 1 },
  cubre: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center' },
  abajo: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.xs, paddingHorizontal: Spacing.sm },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingLeft: Spacing.sm },
  estado: { paddingHorizontal: Spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, minHeight: 56, flexGrow: 1 },
  flex: { flex: 1 },
});
