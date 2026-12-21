/**
 * Motor de lectura de KAVI Library (spec 13b §4, T279).
 *
 * Una sola página para las tres plataformas (spec 13 §5): la web la abre en un iframe del mismo
 * origen y el teléfono en un WebView. La app y el motor solo se hablan por mensajes JSON; los tipos
 * viven del lado de la app en `src/lib/library/reader-protocol.ts`.
 *
 * App → motor: `open`, `openBegin` / `openChunk` / `openEnd`, `openCanvas` (lienzo creativo, T351), `goTo`, `mode`, `turn`, `theme`, `search`,
 * `searchStep`, `searchClear`, `cover`, y de la capa de anotaciones (T286) `annotations`, `tool`, `select`,
 * `clearSelection`; de la letra y el zoom (T288) `text` y `zoom`; el fragmento de imagen (T317) `clipTool`; el
 * lápiz (T291) `pen`; señalar en una sesión en vivo del club (T309) `flash`; dónde va cada miembro del club
 * (T380) `presence`.
 * Motor → app: `ready`, `opened`, `position`, `search`, `tap`, `cover`, `error`; `place`, `select`,
 * `move`, `edit`, `selection` (ver `annotations.js`); `zoom` y `textSize` (T288); `activity` (T318); `clip`
 * (ver `clip.js`, T317); `ink` e `inkChange` (ver `ink.js`, T291); `presenceSeen` (ver `presence.js`, T380).
 *
 * Zoom y letra (13c, RF-BH1 – RF-BH3; T288): en PDF se acerca con pellizco o Ctrl/⌘ y la rueda (la página se
 * vuelve a pintar a ese tamaño, nítida); doble toque o "Ajustar" vuelve a la página entera. En EPUB el
 * pellizco cambia el tamaño de letra, que es lo que cuenta en un libro que se reacomoda. En el libro real se
 * acerca la hoja y se mueve arrastrando; mientras está acercada no se pasa de hoja.
 *
 * PDF con pdf.js (página fija, con capa de texto para buscar); EPUB con foliate-js (texto que se
 * reacomoda, posición por CFI). En la web el archivo se descarga directo de R2 con la dirección firmada que
 * manda la app; en el teléfono (T285, sin conexión) la app lo guarda en el dispositivo y lo manda en
 * pedazos (`openBegin`, `openChunk`, `openEnd`).
 *
 * Tres formas de leer (13b, RF-BR5 – RF-BR8; T283, T284): **scroll** (una página debajo de otra),
 * **páginas de lado** (una a la vez, que se desliza) y **libro real** (la hoja se dobla; ver `book.js`).
 * En las dos últimas se pasa de página sin botones (RF-BR7b): toque o clic en el 20 % de cada borde,
 * deslizar el dedo, el trackpad hacia los lados, las flechas, Re Pág / Av Pág y la barra espaciadora. El
 * centro avisa `tap` para que la app muestre u oculte sus controles.
 */
import { crearCapa } from './annotations.js';
import { pdfEnBlanco } from './blank.js';
import { exportarPagina } from './export.js';
import { crearRecortador } from './clip.js';
import { crearLapiz } from './ink.js';
import { crearPresencia } from './presence.js';
import { crearReflujo, tieneTexto } from './reflow.js';
import { buscarEnPedazos } from './text-search.js';
import { ALINEACION, alineacionValida, caraDeLetra, estilosDeTexto, familiaDe, INTERLINEADO, interlineadoValido, letraValida, MARGEN, margenValido, tamanoValido } from './text.js';
import { cargarLetrasDeLienzo } from './canvas-fonts.js';
import { escucharPellizco, escucharRuedaConCtrl, pellizcando } from './zoom.js';

// Las librerías van junto al motor. Empaquetado en la app (T285), la página no tiene dirección propia: los
// archivos de apoyo de pdf.js (mapas de caracteres, fuentes) se piden a la web, si hay red.
const VENDOR = new URL('./vendor/', globalThis.KAVI_BASE ?? import.meta.url).href;
// Las letras de los textos del lienzo (T375), declaradas desde el principio para que no parpadeen al abrir.
void cargarLetrasDeLienzo(VENDOR);

// ─── Mensajes ────────────────────────────────────────────────────────────────

/** Al moverse en el libro, lo que el lápiz tenía pendiente se guarda donde se dibujó (T291). */
let alMoverseElLibro = () => {};
/** Y la página donde va cada miembro del club se vuelve a marcar (T380). */
let marcarPresencia = () => {};

function enviar(mensaje) {
  if (mensaje.type === 'position') {
    alMoverseElLibro();
    marcarPresencia();
  }
  // Al acercar, lo elegido del lienzo se ve en otro lugar: su barra flotante lo sigue (T395).
  if (mensaje.type === 'zoom') anotaciones?.avisarCaja();
  const texto = JSON.stringify(mensaje);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(texto);
  else if (window.parent !== window) window.parent.postMessage({ kaviReader: texto }, location.origin);
}

function recibir(evento) {
  // En web solo se acepta a la app del mismo origen; en el WebView los mensajes llegan sin origen.
  if (!window.ReactNativeWebView && evento.origin !== location.origin) return;
  const crudo = typeof evento.data === 'string' ? evento.data : evento.data?.kaviApp;
  if (typeof crudo !== 'string') return;
  let mensaje;
  try {
    mensaje = JSON.parse(crudo);
  } catch {
    return;
  }
  atender(mensaje).catch((e) => enviar({ type: 'error', code: codigoDe(e), message: String(e?.message ?? e) }));
}

window.addEventListener('message', recibir);
// Android entrega los mensajes del WebView en `document`.
document.addEventListener('message', recibir);

/** El libro que llega en pedazos desde la app (T285): se arma aquí y se abre al llegar el último. */
let llegando = null;

/** "Hola" en base64 → sus bytes. */
function bytesDe(base64) {
  const texto = atob(base64);
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
  return bytes;
}

async function abrir(m, fuente) {
  cerrar();
  forma = formaDe(m.mode);
  // La vista del PDF (T326) llega con el libro, así se arma de una vez con su recorte y sus dobles partidas.
  if (m.format === 'pdf' && m.pdfView) cambiarVistaPdf(m.pdfView);
  if (m.format === 'pdf' && forma === 'book' && vistaPdf.split) forma = 'paged';
  if (m.format === 'pdf') await abrirPdf(fuente, m.position);
  else if (m.format === 'epub') await abrirEpub(fuente, m.position, m.name);
  else throw Object.assign(new Error('formato'), { name: 'FormatoDesconocido' });
}

async function atender(m) {
  switch (m.type) {
    case 'open':
      anotaciones.lienzo(false);
      return abrir(m, { url: m.url });
    case 'openBegin':
      anotaciones.lienzo(false);
      llegando = { m, datos: new Uint8Array(Math.max(0, m.size | 0)), lleno: 0 };
      return;
    case 'openChunk': {
      if (!llegando) return;
      const pedazo = bytesDe(m.data ?? '');
      if (llegando.lleno + pedazo.length > llegando.datos.length) throw Object.assign(new Error('tamaño'), { name: 'FormatoDesconocido' });
      llegando.datos.set(pedazo, llegando.lleno);
      llegando.lleno += pedazo.length;
      return;
    }
    case 'openEnd': {
      const listo = llegando;
      llegando = null;
      if (!listo || listo.lleno !== listo.datos.length) throw Object.assign(new Error('incompleto'), { name: 'FormatoDesconocido' });
      return abrir(listo.m, { datos: listo.datos });
    }
    case 'openCanvas':
      // El lienzo creativo (13h, RF-CC4; T351): páginas en blanco 1 : √2 que se abren como un PDF.
      // Al leer un Journal (T364) no es para componer: se abre donde se quedó y lo pegado es lo anotado al leer.
      anotaciones.lienzo(m.canvas !== false);
      return abrir({ format: 'pdf', mode: m.mode, position: m.position ?? { page: 1 } }, { datos: pdfEnBlanco(m.orientation, m.pages, m.aspect ?? null) });
    case 'baseLayer':
      return anotaciones.base(m.items);
    case 'binding':
      return anotaciones.encuadernacion(m);
    case 'canvasBackground':
      return anotaciones.fondo(m.color, m.pages);
    case 'export':
      return exportar(m);
    case 'goTo':
      return irA(m);
    case 'mode':
      return cambiarForma(formaDe(m.mode));
    case 'theme':
      return cambiarTema(m.page, m.text);
    case 'turn':
      return pasar(m.step === -1 ? -1 : 1);
    case 'search':
      return buscar(m.query ?? '');
    case 'searchStep':
      return pasoDeBusqueda(m.step === -1 ? -1 : 1);
    case 'searchClear':
      return limpiarBusqueda();
    case 'cover':
      return portada(m.url, m.width ?? 600);
    case 'outline':
      return contorno(m.id, m.src, m.margin);
    case 'annotations':
      return anotaciones.actualizar(m.items);
    case 'tool':
      return anotaciones.herramienta(m.tool, m.ar, m.w);
    case 'placeAt':
      return anotaciones.pegarEn(m.x, m.y);
    case 'dragOver':
      return anotaciones.arrastrarEn(m.x, m.y);
    case 'clipTool':
      return recortador.activar(m.on === true);
    case 'pen':
      return lapiz.poner(m);
    case 'penUndo':
      return lapiz.deshacer();
    case 'flash':
      return anotaciones.destello(m.locator);
    case 'presence':
      return presencia.poner(m.items);
    case 'write':
      return anotaciones.escribir(m.id);
    case 'select':
      return anotaciones.elegir(m.id, m.also);
    case 'clearSelection':
      return anotaciones.soltarSeleccion();
    case 'text':
      return cambiarTexto(m.size, m.font, m);
    case 'zoom':
      return fijarZoom(typeof m.level === 'number' ? m.level : 1);
    case 'pdfView':
      return cambiarVistaPdf(m);
    case 'cropAuto':
      return recorteAutomatico();
    case 'insets':
      return cambiarReserva(m.top, m.bottom);
  }
}

/** Errores del motor en códigos que la app traduce (spec 12). */
function codigoDe(e) {
  const nombre = e?.name ?? '';
  if (nombre === 'PasswordException') return 'password';
  if (nombre === 'InvalidPDFException' || nombre === 'FormatoDesconocido') return 'damaged';
  if (nombre === 'ResponseException' || nombre === 'MissingPDFException' || nombre === 'TypeError') return 'network';
  if (/zip|epub|xml/i.test(String(e?.message ?? ''))) return 'damaged';
  return 'unknown';
}

// ─── Estado ──────────────────────────────────────────────────────────────────

let pdf = null; // { doc, raiz, pista, paginas: HTMLElement[], observador, renderizadas: Map, total, pagina }
let forma = 'scroll'; // 'scroll' | 'paged' | 'book'
let libro = null; // el libro real abierto (book.js): { pasar, irA | irACfi, cerrar, … }
let libroRaiz = null;

const formaDe = (valor) => (valor === 'paged' || valor === 'book' ? valor : 'scroll');
/** Páginas de lado y libro real se pasan igual: sin scroll, con bordes, teclado y trackpad. */
const porPaginas = () => forma !== 'scroll';
let epub = null; // { view, raiz, ultimo, fraccion }
let busqueda = { consulta: '', resultados: [], actual: -1 };

/** Lo pegado encima de las páginas (13c, T286). */
const anotaciones = crearCapa(
  {
    forma: () => forma,
    pdf: () => pdf,
    epub: () => epub,
    libro: () => libro,
    paginaBlanca: () => tema.pagina.toUpperCase() === '#FFFFFF',
    // Al terminar de escribir, lo que se dejó de acomodar mientras el teclado estaba abierto.
    alDejarDeEscribir: () => {
      if (!acomodoPendiente) return;
      acomodoPendiente = false;
      acomodarAlTamano();
    },
  },
  enviar,
);

/** Dónde va cada miembro del club, como en Canva (13f, RF-BC9b; T380). */
const presencia = crearPresencia({ pdf: () => pdf, epub: () => epub, cajasDe: (l) => anotaciones.cajasDe(l) }, enviar);
marcarPresencia = presencia.aplicar;

/** El PDF como texto que se reacomoda (13g, RF-BX12; T327), con la letra, el tamaño y el tema del lector. */
const reflujo = crearReflujo({ pdf: () => pdf, estilo: estiloDeReflujo }, enviar);

function estiloDeReflujo() {
  return {
    fontFamily: familiaDe(texto.letra) ?? 'Georgia, "Times New Roman", serif',
    fontSize: `${(18 * texto.tamano) / 100}px`,
    lineHeight: String(INTERLINEADO[texto.interlineado] ?? 1.6),
    textAlign: ALINEACION[texto.alineacion] ?? 'left',
    hyphens: texto.alineacion === 'justify' ? 'auto' : 'manual',
    paddingLeft: MARGEN[texto.margenes],
    paddingRight: MARGEN[texto.margenes],
  };
}

/** El fragmento de imagen (13c, RF-BH20; T317). */
const recortador = crearRecortador({ pdf: () => pdf, epub: () => epub }, enviar);

/** El lápiz (13c, RF-BH11; T291): dibuja sobre la capa de anotaciones. */
const lapiz = crearLapiz(
  {
    forma: () => forma,
    pdf: () => pdf,
    epub: () => epub,
    lugarDeDibujo: anotaciones.lugarDeDibujo,
    provisional: anotaciones.provisional,
    dibujosVisibles: anotaciones.dibujosVisibles,
    cambiarTrazos: anotaciones.cambiarTrazos,
    postitEn: anotaciones.postitEn,
    marcoDePostit: anotaciones.marcoDePostit,
    trazosDe: anotaciones.trazosDe,
  },
  enviar,
);
alMoverseElLibro = () => lapiz.alMoverse();

/** Al terminar de seleccionar (la selección deja de cambiar), la capa avisa qué quedó seleccionado (T287). */
function escucharSeleccion(doc) {
  let espera = null;
  doc.addEventListener('selectionchange', () => {
    clearTimeout(espera);
    espera = setTimeout(() => anotaciones.alCambiarSeleccion(doc), 250);
  });
}
escucharSeleccion(document);

/**
 * Señales de vida para el tiempo de lectura (13b, RF-BR11; T318): tocar, la rueda, el teclado o el scroll
 * avisan `activity`, a lo más una vez cada 20 s. Sin ellas, 5 minutos quietos no cuentan como leídos.
 */
let ultimaActividad = 0;
function avisarActividad() {
  const ahora = Date.now();
  if (ahora - ultimaActividad < 20_000) return;
  ultimaActividad = ahora;
  enviar({ type: 'activity' });
}
function escucharActividad(objetivo) {
  for (const tipo of ['pointerdown', 'wheel', 'keydown', 'scroll']) objetivo.addEventListener(tipo, avisarActividad, { capture: true, passive: true });
}
escucharActividad(document);

function cerrar() {
  limpiarBusqueda();
  anotaciones.cerrar();
  recortador.cerrar();
  lapiz.cerrar();
  zoom = 1;
  salirDelLibro();
  reflujo.salir();
  if (pdf) {
    pdf.observador.disconnect();
    pdf.tarea.destroy();
    pdf.raiz.remove();
    pdf = null;
  }
  if (epub) {
    const { view, raiz } = epub;
    epub = null;
    // foliate puede seguir buscando o pintando marcas en un documento que ya se fue: que no truene.
    try {
      view.close?.();
    } catch {
      // nada que limpiar
    }
    raiz.remove();
  }
}

// ─── PDF ─────────────────────────────────────────────────────────────────────

let pdfjsCargado = null;
function pdfjs() {
  pdfjsCargado ??= import('./vendor/pdfjs/pdf.min.mjs').then((lib) => {
    // Empaquetado, el worker viene como texto dentro de la página; en la web, su archivo.
    if (globalThis.KAVI_PDF_WORKER) {
      const url = URL.createObjectURL(new Blob([globalThis.KAVI_PDF_WORKER], { type: 'text/javascript' }));
      lib.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' });
    } else lib.GlobalWorkerOptions.workerSrc = `${VENDOR}pdfjs/pdf.worker.min.mjs`;
    return lib;
  });
  return pdfjsCargado;
}

/**
 * Descarga el libro completo y lo abre. No se pide por partes: la dirección firmada de R2 vence en
 * una hora y una sesión de lectura puede durar más; con todo en memoria, el vencimiento no importa.
 */
async function cargarPdf(fuente) {
  const [lib, datos] = await Promise.all([pdfjs(), bytesDeFuente(fuente)]);
  const tarea = lib.getDocument({
    data: datos,
    cMapUrl: `${VENDOR}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${VENDOR}pdfjs/standard_fonts/`,
    wasmUrl: `${VENDOR}pdfjs/wasm/`,
    iccUrl: `${VENDOR}pdfjs/iccs/`,
    isEvalSupported: false,
  });
  // Un PDF que pide contraseña ya se rechaza al importarlo (RF-BL14); si aun así llega uno, se dice.
  tarea.onPassword = () => tarea.destroy();
  try {
    // Se cierra con la tarea de carga: en pdf.js 6 el documento ya no tiene `destroy`.
    return { doc: await tarea.promise, tarea };
  } catch (e) {
    if (tarea.destroyed && !e?.name) throw Object.assign(new Error('password'), { name: 'PasswordException' });
    throw e;
  }
}

/** Los bytes del libro: los que ya llegaron de la app, o descargados de la dirección firmada. */
async function bytesDeFuente(fuente) {
  if (fuente.datos) return fuente.datos;
  const respuesta = await fetch(fuente.url);
  if (!respuesta.ok) throw Object.assign(new Error(`HTTP ${respuesta.status}`), { name: 'ResponseException' });
  return new Uint8Array(await respuesta.arrayBuffer());
}

/**
 * La escala de una página en pantalla. En scroll, todo el ancho con un margen, sin pasar de 900 px (web
 * ancha); en páginas de lado, la página entera a la vista: lo que quepa a lo ancho y a lo alto.
 */
function escalaDe(base) {
  const ancho = Math.min(window.innerWidth - 16, 900) / base.width;
  if (forma !== 'paged') return ancho * zoom;
  const alto = window.innerHeight - 16 - reserva.arriba - reserva.abajo;
  return Math.min((window.innerWidth - 16) / base.width, Math.max(80, alto) / base.height) * zoom;
}

/** Medida provisional de cada página mientras no se pinta: la de la primera, con su recorte (T326). */
function medirProvisionales() {
  pdf.paginas.forEach((div, i) => acomodarEnMarco(div, pdf.base, recorteDe(i + 1)));
}

// ─── Vista del PDF: recortar márgenes y partir dobles páginas (13g, RF-BX10 – RF-BX11; T326) ───────────────
// Cada página va en un marco que deja ver solo lo que queda: la página se dibuja entera (más grande) y el marco
// esconde los márgenes recortados o la otra mitad. Así lo anotado sigue en las coordenadas de la página física
// (`data-pagina`), aunque se cambie el recorte o se partan las dobles páginas. La barra de avance y la navegación van
// por las páginas que se ven (`pdf.mapa`): partidas, cada hoja física da dos, primero la izquierda.

const SIN_RECORTE = { t: 0, r: 0, b: 0, l: 0 };
let vistaPdf = { odd: SIN_RECORTE, even: SIN_RECORTE, split: false, reflow: false };

/** Un recorte con sentido: hasta 40 % por lado y que siempre quede al menos 20 % de la página. */
function recorteValido(r) {
  const v = (x) => (Number.isFinite(x) ? Math.min(0.4, Math.max(0, x)) : 0);
  const c = { t: v(r?.t), r: v(r?.r), b: v(r?.b), l: v(r?.l) };
  if (c.t + c.b > 0.8) c.b = 0.8 - c.t;
  if (c.l + c.r > 0.8) c.r = 0.8 - c.l;
  return c;
}

/** Las páginas que se ven: una por hoja física o, partidas, dos (izquierda y derecha). */
function mapaDePaginas(fisicas, partir) {
  const mapa = [];
  for (let f = 1; f <= fisicas; f++) {
    if (partir) mapa.push({ fisica: f, mitad: 'izq' }, { fisica: f, mitad: 'der' });
    else mapa.push({ fisica: f, mitad: null });
  }
  return mapa;
}

/**
 * Lo que se esconde de la página física al ver la página `n`: el recorte de su lado (impar o par, en las páginas que
 * se ven) y, partida, la otra mitad. En una mitad, el recorte se mide contra esa mitad.
 */
function recorteDe(n) {
  const e = pdf.mapa[n - 1];
  const c = n % 2 === 1 ? vistaPdf.odd : vistaPdf.even;
  if (!e?.mitad) return c;
  return e.mitad === 'izq' ? { t: c.t, b: c.b, l: c.l / 2, r: 0.5 + c.r / 2 } : { t: c.t, b: c.b, l: 0.5 + c.l / 2, r: c.r / 2 };
}

/** La página entera a la escala que hace que lo que queda llene el lugar, dentro de su marco del tamaño de lo que queda. */
function acomodarEnMarco(div, base, c) {
  const escala = escalaDe({ width: base.width * (1 - c.l - c.r), height: base.height * (1 - c.t - c.b) });
  const ancho = base.width * escala;
  const alto = base.height * escala;
  div.style.width = `${Math.round(ancho)}px`;
  div.style.height = `${Math.round(alto)}px`;
  div.style.left = `${-Math.round(c.l * ancho)}px`;
  div.style.top = `${-Math.round(c.t * alto)}px`;
  const marco = div.parentElement;
  const w = Math.round(ancho * (1 - c.l - c.r));
  const h = Math.round(alto * (1 - c.t - c.b));
  marco.style.width = `${w}px`;
  marco.style.height = `${h}px`;
  // Lo que queda fuera del marco no se ve (ni se toca): la página se recorta a sí misma y el marco deja salir las pestañas.
  const l = Math.round(c.l * ancho);
  const t = Math.round(c.t * alto);
  div.style.clipPath = `inset(${t}px ${Math.round(ancho) - l - w}px ${Math.round(alto) - t - h}px ${l}px)`;
  return escala;
}

/** Arma las páginas que se ven (hoja → marco → página); se rehace al partir o dejar de partir. */
function armarPaginas() {
  pdf.pista.replaceChildren();
  pdf.renderizadas.clear();
  pdf.mapa = mapaDePaginas(pdf.doc.numPages, vistaPdf.split);
  pdf.total = pdf.mapa.length;
  pdf.paginas = pdf.mapa.map((e, i) => {
    const hoja = document.createElement('div');
    hoja.className = 'hoja';
    const marco = document.createElement('div');
    marco.className = 'marco-pagina';
    const div = document.createElement('div');
    div.className = 'pagina';
    div.dataset.pagina = String(e.fisica);
    div.dataset.vista = String(i + 1);
    marco.append(div);
    hoja.append(marco);
    pdf.pista.append(hoja);
    return div;
  });
}

/** La página que se ve donde está una página física (la izquierda si está partida). */
const vistaDeFisica = (f) => (vistaPdf.split ? 2 * f - 1 : f);

/**
 * La app manda la vista del PDF (recortes de las impares y las pares, y si se parten las dobles). Se rehace en el
 * mismo lugar: la misma hoja física, del mismo lado.
 */
function cambiarVistaPdf(m) {
  // Reacomodado (T327), el texto va por páginas físicas: no se parten las dobles.
  const reflow = m.reflow === true;
  const nueva = { odd: recorteValido(m.odd), even: recorteValido(m.even ?? m.odd), split: m.split === true && !reflow, reflow };
  const igual = JSON.stringify(nueva) === JSON.stringify(vistaPdf);
  const reflowCambio = nueva.reflow !== vistaPdf.reflow;
  vistaPdf = nueva;
  if (!pdf || igual) return;
  if (reflowCambio) {
    const fisica = pdf.fisica(pdf.pagina || 1);
    if (reflow) {
      void reflujo.entrar(fisica);
      return;
    }
    reflujo.salir();
    pdf.pagina = 0;
    irAPaginaPdf(vistaDeFisica(fisica), false);
    return;
  }
  const e = pdf.mapa[(pdf.pagina || 1) - 1];
  const partirCambio = (pdf.mapa.length !== pdf.doc.numPages) !== vistaPdf.split;
  for (const n of [...pdf.renderizadas.keys()]) despintar(n);
  if (partirCambio) {
    armarPaginas();
    void indicePdf(pdf.doc);
    enviar({ type: 'opened', total: pdf.total, copiable: pdf.copiable });
  }
  const destino = partirCambio && e ? (vistaPdf.split ? 2 * e.fisica - 1 + (e.mitad === 'der' ? 1 : 0) : e.fisica) : pdf.pagina || 1;
  medirProvisionales();
  observar();
  pdf.pantalla = null;
  // Con otra cuenta de páginas, la posición se vuelve a avisar aunque sea "la misma" (la barra dice el total nuevo).
  if (partirCambio) pdf.pagina = 0;
  irAPaginaPdf(destino, false);
}

/**
 * Recorte automático (RF-BX10): de varias páginas (sin la primera, que suele ser portada) se busca dónde empieza y
 * acaba lo que no es blanco, por separado en las impares y las pares, con un poco de aire. Se manda a la app.
 */
async function recorteAutomatico() {
  if (!pdf) return;
  const fisicas = pdf.doc.numPages;
  const muestra = [];
  for (let f = Math.min(2, fisicas); f <= fisicas && muestra.length < 12; f++) muestra.push(f);
  const lados = { odd: [], even: [] };
  for (const f of muestra) {
    const pagina = await pdf.doc.getPage(f);
    const base = pagina.getViewport({ scale: 1 });
    const escala = 200 / base.width;
    const vista = pagina.getViewport({ scale: escala });
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.ceil(vista.width);
    lienzo.height = Math.ceil(vista.height);
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    await pagina.render({ canvasContext: ctx, canvas: lienzo, viewport: vista }).promise.catch(() => undefined);
    const caja = cajaDeTinta(ctx.getImageData(0, 0, lienzo.width, lienzo.height));
    if (caja) (f % 2 === 1 ? lados.odd : lados.even).push(caja);
  }
  const unir = (cajas) => {
    if (!cajas.length) return SIN_RECORTE;
    const aire = 0.02;
    const t = Math.min(...cajas.map((c) => c.t));
    const b = Math.min(...cajas.map((c) => c.b));
    const l = Math.min(...cajas.map((c) => c.l));
    const r = Math.min(...cajas.map((c) => c.r));
    return recorteValido({ t: t - aire, b: b - aire, l: l - aire, r: r - aire });
  };
  const odd = unir(lados.odd);
  const even = lados.even.length ? unir(lados.even) : odd;
  enviar({ type: 'cropAuto', odd, even });
}

/** Lo que no es blanco en una imagen: cuánto blanco queda arriba, abajo y a los lados (0–1). */
function cajaDeTinta({ data, width, height }) {
  let t = height;
  let b = -1;
  let l = width;
  let r = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] < 235 || data[i + 1] < 235 || data[i + 2] < 235) {
        if (y < t) t = y;
        if (y > b) b = y;
        if (x < l) l = x;
        if (x > r) r = x;
      }
    }
  }
  if (b < 0) return null;
  return { t: t / height, b: 1 - (b + 1) / height, l: l / width, r: 1 - (r + 1) / width };
}

/**
 * Qué se pinta: en scroll, una pantalla de adelanto arriba y abajo; en páginas de lado, la de cada lado.
 * Lo que queda lejos se suelta.
 */
function observar() {
  pdf.observador?.disconnect();
  pdf.observador = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const n = Number(e.target.dataset.pagina);
        if (e.isIntersecting) pintar(n);
        else despintar(n);
      }
    },
    { root: pdf.raiz, rootMargin: forma === 'paged' ? '0px 100%' : '150% 0px' },
  );
  pdf.paginas.forEach((p) => pdf.observador.observe(p));
}

/** Rehacer la página con otra forma o tamaño: se suelta lo pintado y se vuelve a la misma página. */
function reacomodarPdf() {
  if (!pdf) return;
  const pagina = pdf.pagina || 1;
  pdf.raiz.classList.toggle('paginado', forma === 'paged');
  pdf.raiz.classList.toggle('acercado', acercado());
  for (const n of [...pdf.renderizadas.keys()]) despintar(n);
  medirProvisionales();
  observar();
  pdf.pantalla = null;
  irAPaginaPdf(pagina, false);
}

async function abrirPdf(fuente, posicion) {
  const { doc, tarea } = await cargarPdf(fuente);
  const total = doc.numPages;
  const primera = await doc.getPage(1);
  const base = primera.getViewport({ scale: 1 });

  // raíz (lo que se desplaza) → pista (lo que se corre en páginas de lado) → hoja (el lugar de cada
  // página, que la centra) → página.
  const raiz = document.createElement('div');
  raiz.id = 'pdf';
  const pista = document.createElement('div');
  pista.className = 'pista';
  raiz.append(pista);
  document.body.append(raiz);

  pdf = { doc, tarea, raiz, pista, paginas: [], mapa: [], base, renderizadas: new Map(), observador: null, total, pagina: 0, pantalla: null, copiable: true };
  // Las páginas que se ven, con su recorte y partidas si así se pidió (T326).
  armarPaginas();
  pdf.fisica = (n) => pdf.mapa[n - 1]?.fisica ?? n;
  // La letra grande (T340): un PDF se abre acercado al tamaño de letra elegido.
  zoom = zoomDeLetra();
  raiz.classList.toggle('paginado', forma === 'paged');
  raiz.classList.toggle('acercado', acercado());
  medirProvisionales();
  observar();
  gestosDePaginas(raiz);
  acercarConGestos(raiz);

  raiz.addEventListener('scroll', () => requestAnimationFrame(avisarPosicion), { passive: true });
  // Al recorrer con el dedo una hoja acercada, la pantalla en que se va (T340).
  raiz.addEventListener('scroll', (e) => e.target !== raiz && requestAnimationFrame(avisarPantalla), { passive: true, capture: true });
  // Un PDF puede prohibir copiar su texto (RF-BH9): se sigue pudiendo subrayar, no copiar.
  const permisos = await doc.getPermissions().catch(() => null);
  const lib = await pdfjs();
  pdf.copiable = !permisos || permisos.includes(lib.PermissionFlag.COPY);
  enviar({ type: 'opened', total: pdf.total, copiable: pdf.copiable });
  void indicePdf(doc);
  // Si trae texto, se puede leer reacomodado (T327); un escaneo no.
  void tieneTexto(doc).then((si) => pdf?.doc === doc && enviar({ type: 'pdfText', hasText: si }));

  const inicio = Math.min(Math.max(1, posicion?.page ?? 1), pdf.total);
  if (vistaPdf.reflow) await reflujo.entrar(pdf.fisica(inicio));
  else if (forma === 'book') await entrarAlLibro(inicio);
  else irAPaginaPdf(inicio, false);
  if (acercado() && forma !== 'book') enviar({ type: 'zoom', level: zoom });
}

/**
 * Ir a una página del PDF: en scroll se desplaza hasta ella; en páginas de lado, la pista se corre. Acercada,
 * `desde` dice en qué pantalla de la página se empieza: la primera al avanzar, la última al regresar (T340).
 */
function irAPaginaPdf(n, animar = true, desde = 'inicio') {
  if (!pdf) return;
  const pagina = Math.min(Math.max(1, n), pdf.total);
  if (forma === 'paged') {
    pdf.raiz.scrollTop = 0;
    pdf.pista.classList.toggle('sin-animar', !animar);
    pdf.pista.style.transform = `translateX(${-(pagina - 1) * 100}%)`;
    const hoja = pdf.paginas[pagina - 1]?.closest('.hoja');
    if (hoja && pagina !== pdf.pagina) {
      hoja.scrollTop = desde === 'final' ? hoja.scrollHeight : 0;
      hoja.scrollLeft = desde === 'final' ? hoja.scrollWidth : 0;
    }
    if (pagina !== pdf.pagina) {
      pdf.pagina = pagina;
      pdf.pantalla = null;
    }
    avisarPantalla();
    return;
  }
  pdf.pista.style.transform = '';
  if (pagina > 1) pdf.paginas[pagina - 1].scrollIntoView({ block: 'start' });
  else pdf.raiz.scrollTop = 0;
  avisarPosicion();
}

/**
 * Lo más que puede medir el dibujo de una página, en pixeles (como el visor de PDF de Firefox). Acercada al 400 % en un
 * teléfono de pantalla densa, una página pedía ~30 millones: se comía la memoria y todo lo demás se trababa,
 * sobre todo al volver a alejar (reporte de Areli del 21 dic 2026). Pasado el tope, se ve un poco menos nítida.
 */
const MAX_PIXELES_POR_PAGINA = 8 * 1024 * 1024;

async function pintar(n) {
  if (!pdf || pdf.renderizadas.has(n)) return;
  const estado = { cancelado: false, tarea: null, capa: null };
  pdf.renderizadas.set(n, estado);
  const fisica = pdf.fisica(n);
  const pagina = await pdf.doc.getPage(fisica);
  if (estado.cancelado || !pdf) return;
  const div = pdf.paginas[n - 1];
  const base = pagina.getViewport({ scale: 1 });
  // Entera, a la escala con que lo que queda del recorte llena el lugar (T326).
  const vista = pagina.getViewport({ scale: acomodarEnMarco(div, base, recorteDe(n)) });
  div.style.setProperty('--total-scale-factor', String(vista.scale));

  const ratio = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(MAX_PIXELES_POR_PAGINA / Math.max(1, vista.width * vista.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vista.width * ratio);
  canvas.height = Math.floor(vista.height * ratio);
  // Al cambiar el zoom, el dibujo anterior se queda estirado mientras se pinta el nuevo (sin pantallazo en blanco):
  // el nuevo entra cuando está listo. Una página nueva sí lo lleva desde el principio, con lo pegado encima.
  const anterior = div.querySelector(':scope > canvas');
  if (!anterior) {
    div.append(canvas);
    anotaciones.pintarPaginaPdf(fisica, div);
  }
  estado.tarea = pagina.render({
    canvasContext: canvas.getContext('2d'),
    canvas,
    viewport: vista,
    transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null,
  });
  try {
    await estado.tarea.promise;
  } catch {
    return; // cancelada al alejarse
  }
  if (estado.cancelado) return;
  if (anterior) {
    for (const viejo of div.querySelectorAll(':scope > canvas, :scope > .textLayer')) viejo.remove();
    div.prepend(canvas);
    anotaciones.pintarPaginaPdf(fisica, div);
  }

  const capa = document.createElement('div');
  capa.className = 'textLayer';
  div.append(capa);
  const lib = await pdfjs();
  const texto = new lib.TextLayer({ textContentSource: pagina.streamTextContent(), container: capa, viewport: vista });
  estado.capa = texto;
  await texto.render().catch(() => undefined);
  if (estado.cancelado) return;
  marcarPagina(n);
  marcarPresencia();
}

function despintar(n) {
  const estado = pdf?.renderizadas.get(n);
  if (!estado) {
    // Una página que se quedó con su dibujo anterior al cambiar el zoom (`repintarAlNuevoZoom`) y ya no se ve: se
    // suelta igual, para no guardar dibujos grandes en memoria.
    const div = pdf?.paginas[n - 1];
    if (div?.firstChild) {
      div.replaceChildren();
      div.parentElement?.querySelector(':scope > .capa-separadores')?.remove();
    }
    return;
  }
  estado.cancelado = true;
  estado.tarea?.cancel();
  pdf.renderizadas.delete(n);
  pdf.paginas[n - 1].replaceChildren();
  pdf.paginas[n - 1].parentElement?.querySelector(':scope > .capa-separadores')?.remove();
}

// ─── Leer acercado por pantallas (T340) ─────────────────────────────────────────
// Con letra grande (el PDF acercado), una página real ocupa varias pantallas: pasar de página recorre primero
// la página de arriba a abajo y luego la columna de la derecha, y solo entonces va a la siguiente. La cuenta de
// páginas del libro no cambia; la barra dice "p. 12 · 2/3".

/** Lo que se repite de una pantalla a la siguiente, para no perder el renglón. */
const TRASLAPE = 0.08;

function hojaActual() {
  return pdf && forma === 'paged' ? pdf.paginas[(pdf.pagina || 1) - 1]?.closest('.hoja') : null;
}

/** Las pantallas de una hoja acercada: filas, columnas, el paso de cada una y en cuál se está. */
function pantallasDe(hoja) {
  const estilo = getComputedStyle(hoja);
  const util = hoja.clientHeight - parseFloat(estilo.paddingTop || '0') - parseFloat(estilo.paddingBottom || '0');
  const pasoY = Math.max(40, util * (1 - TRASLAPE));
  const pasoX = Math.max(40, hoja.clientWidth * (1 - TRASLAPE));
  const maxY = Math.max(0, hoja.scrollHeight - hoja.clientHeight);
  const maxX = Math.max(0, hoja.scrollWidth - hoja.clientWidth);
  const filas = maxY > 2 ? Math.ceil(maxY / pasoY) + 1 : 1;
  const columnas = maxX > 2 ? Math.ceil(maxX / pasoX) + 1 : 1;
  const en = (valor, max, paso, n) => (n === 1 ? 0 : valor >= max - 2 ? n - 1 : Math.min(n - 1, Math.round(valor / paso)));
  return { filas, columnas, pasoY, pasoX, maxY, maxX, fila: en(hoja.scrollTop, maxY, pasoY, filas), columna: en(hoja.scrollLeft, maxX, pasoX, columnas) };
}

/** Una pantalla más (o menos) dentro de la página. Devuelve si se movió; si no, toca cambiar de página. */
function pasarPantalla(paso) {
  const hoja = hojaActual();
  if (!hoja || !acercado()) return false;
  const p = pantallasDe(hoja);
  const i = p.columna * p.filas + p.fila + paso;
  if (i < 0 || i >= p.filas * p.columnas) return false;
  const columna = Math.floor(i / p.filas);
  const fila = i % p.filas;
  const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  hoja.scrollTo({
    top: fila === p.filas - 1 ? p.maxY : fila * p.pasoY,
    left: columna === p.columnas - 1 ? p.maxX : columna * p.pasoX,
    behavior: suave ? 'smooth' : 'auto',
  });
  return true;
}

/** La posición con su pantalla: "p. 12 · 2/3" cuando la página no cabe entera. */
function avisarPantalla() {
  if (!pdf || forma !== 'paged' || reflujo.activo()) return;
  const hoja = hojaActual();
  const p = hoja && acercado() ? pantallasDe(hoja) : null;
  const total = p ? p.filas * p.columnas : 1;
  const actual = p ? p.columna * p.filas + p.fila + 1 : 1;
  const clave = `${pdf.pagina}:${actual}/${total}`;
  if (clave === pdf.pantalla) return;
  pdf.pantalla = clave;
  enviar({ type: 'position', page: pdf.pagina, total: pdf.total, fraction: pdf.pagina / pdf.total, ...(total > 1 ? { screen: actual, screens: total } : {}) });
}

/** La página que ocupa el tercio de arriba de la pantalla es "donde voy" (RF-BR9). */
function avisarPosicion() {
  // Reacomodado (T327), la posición la avisa el texto; las páginas escondidas no cuentan.
  if (!pdf || forma !== 'scroll' || reflujo.activo()) return;
  const { raiz, paginas, total } = pdf;
  const linea = raiz.scrollTop + raiz.clientHeight / 3;
  let actual = 1;
  for (const p of paginas) {
    if (p.parentElement.offsetTop <= linea) actual = Number(p.dataset.vista);
    else break;
  }
  // Al fondo del todo, la última página aunque no llegue al tercio.
  if (raiz.scrollTop + raiz.clientHeight >= raiz.scrollHeight - 4) actual = total;
  if (actual === pdf.pagina) return;
  pdf.pagina = actual;
  enviar({ type: 'position', page: actual, total, fraction: actual / total });
}

// ─── EPUB ────────────────────────────────────────────────────────────────────

/**
 * Lo que se abre con foliate: EPUB y, desde T319, Kindle (MOBI, AZW3), FB2 y cómic (CBZ). foliate reconoce el Kindle
 * por su contenido, y el cómic y el FB2 por la extensión del nombre: por eso la app manda el nombre del archivo.
 */
const TIPO_POR_EXTENSION = { epub: 'application/epub+zip', cbz: 'application/vnd.comicbook+zip', fb2: 'application/x-fictionbook+xml', fbz: 'application/x-zip-compressed-fb2' };

async function abrirEpub(fuente, posicion, nombre) {
  const [, { Overlayer }] = await Promise.all([import('./vendor/foliate/view.js'), import('./vendor/foliate/overlayer.js')]);
  const limpio = typeof nombre === 'string' && /^[^/\\]{1,200}\.[a-z0-9]{2,5}$/i.test(nombre) ? nombre : 'libro.epub';
  const extension = limpio.split('.').pop().toLowerCase();
  const archivo = new File([await bytesDeFuente(fuente)], limpio, { type: TIPO_POR_EXTENSION[extension] ?? '' });

  const raiz = document.createElement('div');
  raiz.id = 'epub';
  document.body.append(raiz);
  const view = document.createElement('foliate-view');
  raiz.append(view);
  epub = { view, raiz };

  let ultimo = '';
  view.addEventListener('relocate', (e) => {
    const { fraction, cfi, location } = e.detail ?? {};
    if (epub && typeof fraction === 'number' && forma !== 'book') epub.fraccion = fraction;
    // Las "páginas" de foliate se cuentan por cantidad de texto, no por pantallas: no cambian con la letra.
    if (epub && location?.total) epub.paginas = location.total;
    // foliate avisa varias veces por el mismo lugar (al pintar, al acomodar): solo cuenta si cambió.
    // En el libro real la posición la dice el hojeador; foliate queda escondido detrás.
    if (!cfi || cfi === ultimo || forma === 'book') return;
    ultimo = cfi;
    if (epub) epub.ultimo = cfi;
    enviar({
      type: 'position',
      cfi,
      fraction: typeof fraction === 'number' ? fraction : 0,
      page: location ? location.current + 1 : undefined,
      total: location?.total,
      // El capítulo donde va, para marcarlo en el índice (T323).
      ...(typeof e.detail?.tocItem?.href === 'string' ? { chapter: e.detail.tocItem.href } : {}),
      // Cuánto falta, en minutos, según la cantidad de texto (T324).
      ...(Number.isFinite(e.detail?.time?.section) ? { chapterMinutes: e.detail.time.section } : {}),
      ...(Number.isFinite(e.detail?.time?.total) ? { bookMinutes: e.detail.time.total } : {}),
    });
  });
  // Los subrayados (T287) los dibuja foliate con su capa, con el color y el estilo de cada uno.
  view.addEventListener('draw-annotation', (e) => {
    const { draw, annotation } = e.detail;
    const dibujo = anotaciones.dibujoEpub(annotation?.value);
    if (!dibujo) return;
    if (dibujo.estilo === 'underline') draw(Overlayer.underline, { color: dibujo.color, width: 2, padding: 1 });
    else if (dibujo.estilo === 'strike') draw(Overlayer.strikethrough, { color: dibujo.color, width: 2 });
    else draw(Overlayer.highlight, { color: dibujo.color });
  });
  // Un capítulo que se vuelve a cargar trae su capa de dibujo vacía.
  view.addEventListener('create-overlay', () => anotaciones.recargarEpub());

  await view.open(archivo);
  margenEpub(view);
  view.renderer.setAttribute('max-inline-size', '720px');
  // Los márgenes a los lados (T321).
  view.renderer.setAttribute('gap', MARGEN[texto.margenes]);
  formaEpub(view);
  await cargandoTexto;
  view.renderer.setStyles?.(estilosEpub());
  // Los toques en los bordes y el centro, el teclado y el trackpad van dentro de cada capítulo (otro
  // documento); el deslizar con el dedo ya lo hace foliate.
  view.addEventListener('load', (e) => {
    gestosDePaginas(e.detail.doc, true);
    escucharSeleccion(e.detail.doc);
    letraConGestos(e.detail.doc);
    escucharActividad(e.detail.doc);
    lapiz.enganchar(e.detail.doc);
  });
  gestosDePaginas(raiz, true);
  letraConGestos(raiz);
  // El idioma del libro: con él, "Definir" sabe si va al diccionario de inglés o a la RAE (T287).
  const idioma = view.language?.canonical ?? [].concat(view.book?.metadata?.language ?? [])[0] ?? null;
  enviar({ type: 'opened', total: null, copiable: true, lang: typeof idioma === 'string' ? idioma : null });
  enviar({ type: 'toc', items: indiceEpub(view.book?.toc, view.book) });
  if (posicion?.cfi) await view.init({ lastLocation: posicion.cfi });
  else if (posicion?.fraction) await view.goToFraction(posicion.fraction);
  else await view.init({ showTextStart: false });
  if (forma === 'book') await entrarAlLibro(posicion?.cfi ?? null);
  anotaciones.repintar();
}

/**
 * Lo que tapan los controles del lector fuera del scroll (T286b): van encima del libro, así que la página se
 * acomoda en el espacio que queda entre las barras, con o sin ellas a la vista. La app lo dice una vez
 * (`insets`) y casi no cambia: mostrar u ocultar los controles no vuelve a acomodar nada.
 */
let reserva = { arriba: 0, abajo: 0 };

function cambiarReserva(arriba, abajo) {
  const limpiar = (v) => (Number.isFinite(v) ? Math.min(300, Math.max(0, Math.round(v))) : 0);
  const nueva = { arriba: limpiar(arriba), abajo: limpiar(abajo) };
  if (nueva.arriba === reserva.arriba && nueva.abajo === reserva.abajo) return;
  reserva = nueva;
  const raiz = document.documentElement.style;
  raiz.setProperty('--reserva-arriba', `${reserva.arriba}px`);
  raiz.setProperty('--reserva-abajo', `${reserva.abajo}px`);
  if (epub) margenEpub(epub.view);
  acomodarAlTamano();
}

/** El margen de arriba y abajo de un EPUB: el suyo de siempre, o lo que tapen los controles si es más. */
function margenEpub(view) {
  const margen = forma === 'paged' ? Math.max(32, Math.max(reserva.arriba, reserva.abajo) + 8) : 32;
  view.renderer.setAttribute('margin', `${margen}px`);
}

/** En páginas de lado, una columna a la vez (como Kindle), con la animación de foliate salvo con movimiento reducido. */
function formaEpub(view) {
  margenEpub(view);
  const r = view.renderer;
  r.setAttribute('flow', forma === 'paged' ? 'paginated' : 'scrolled');
  r.setAttribute('max-column-count', '1');
  if (forma === 'paged' && !matchMedia('(prefers-reduced-motion: reduce)').matches) r.setAttribute('animated', '');
  else r.removeAttribute('animated');
}

// ─── Formas de leer (RF-BR6 – RF-BR8) ───────────────────────────────────────

/**
 * Cambiar de forma sin perder el lugar: en PDF, la misma página; en EPUB, el mismo CFI (foliate o el
 * libro real lo traducen a su página).
 */
async function cambiarForma(pedida) {
  // Con las dobles páginas partidas (T326) no hay libro real: se lee por páginas de lado.
  const nueva = pedida === 'book' && pdf && vistaPdf.split ? 'paged' : pedida;
  if (nueva === forma) return;
  // Reacomodado (T327) se lee siempre de arriba a abajo: la forma vale al volver a las páginas.
  if (pdf && reflujo.activo()) {
    forma = nueva;
    return;
  }
  const antes = forma;
  // Dónde va: lo sabe quien está a la vista.
  const pagina = libro?.pagina?.() ?? pdf?.pagina ?? 1;
  const cfi = libro?.cfi?.() ?? epub?.ultimo ?? null;
  forma = nueva;
  // Fuera del libro real, un PDF vuelve al acercamiento de su tamaño de letra (T340).
  const nuevoZoom = pdf && nueva !== 'book' ? zoomDeLetra() : 1;
  if (Math.abs(nuevoZoom - zoom) > 0.01) enviar({ type: 'zoom', level: nuevoZoom });
  zoom = nuevoZoom;
  if (antes === 'book') salirDelLibro();
  if (nueva === 'book') {
    await entrarAlLibro(pdf ? pagina : cfi);
    return anotaciones.repintar();
  }
  if (pdf) {
    pdf.pagina = pagina;
    reacomodarPdf();
  } else if (epub) {
    formaEpub(epub.view);
    if (cfi) await epub.view.goTo(cfi);
  }
  anotaciones.repintar();
}

// ─── Tema del lector (13c, RF-BH5) ───────────────────────────────────────────

const HEX = /^#[0-9a-fA-F]{6}$/;
let tema = { pagina: '#FFFFFF', letra: '#1A1A1A' };

/**
 * Los colores de la página y de la letra. En EPUB el texto toma la letra y el fondo la página (lo que el
 * libro pinte de otro color se iguala). Un PDF es una imagen: se le pasa un filtro de dos tonos, así lo
 * blanco queda del color de la página y lo negro del de la letra (las fotos se ven en esos dos tonos). Con
 * página blanca, el PDF se queda tal cual.
 */
function cambiarTema(pagina, letra) {
  if (!HEX.test(pagina ?? '') || !HEX.test(letra ?? '')) return;
  tema = { pagina, letra };
  aplicarTema();
}

function aplicarTema() {
  const raiz = document.documentElement.style;
  raiz.setProperty('--papel', tema.pagina);
  raiz.setProperty('--tinta', tema.letra);
  const blanca = tema.pagina.toUpperCase() === '#FFFFFF';
  filtroDeDosTonos(tema.pagina, tema.letra);
  raiz.setProperty('--filtro-pdf', blanca ? 'none' : 'url(#kavi-tema)');
  if (epub) epub.view.renderer.setStyles?.(estilosEpub());
}

/** Lo que se le pone a cada capítulo de un EPUB (foliate lee el fondo de `--theme-bg-color`). */
function estilosDeTema() {
  const { pagina, letra } = tema;
  return `html { --theme-bg-color: ${pagina}; }
html, body { background: ${pagina} !important; color: ${letra} !important; }
body *:not(img):not(svg):not(video) { color: inherit !important; background-color: transparent !important; }
a:link, a:visited { color: inherit !important; }`;
}

/** El filtro SVG del PDF: pasa a grises y lleva del negro (letra) al blanco (página). */
function filtroDeDosTonos(pagina, letra) {
  const canal = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  const tabla = (i) => `${canal(letra, i).toFixed(4)} ${canal(pagina, i).toFixed(4)}`;
  let svg = document.getElementById('kavi-filtros');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'kavi-filtros';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.append(svg);
  }
  svg.innerHTML = `<filter id="kavi-tema" color-interpolation-filters="sRGB">
<feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0"/>
<feComponentTransfer><feFuncR type="table" tableValues="${tabla(0)}"/><feFuncG type="table" tableValues="${tabla(1)}"/><feFuncB type="table" tableValues="${tabla(2)}"/></feComponentTransfer>
</filter>`;
}

// ─── Libro real (RF-BR5, T284) ───────────────────────────────────────────────

let creandoLibro = null;

/** Abre el libro real donde va (la página del PDF o el CFI del EPUB) y esconde la otra vista. */
async function entrarAlLibro(donde) {
  const { libroPdf, libroEpub, fijarReserva } = await import('./book.js');
  fijarReserva(reserva);
  salirDelLibro();
  zoom = 1;
  panLibro = { x: 0, y: 0 };
  libroRaiz = document.createElement('div');
  libroRaiz.id = 'libro';
  document.body.append(libroRaiz);
  gestosDePaginas(libroRaiz, true);
  acercarLibroConGestos(libroRaiz);
  seleccionarConMouse(libroRaiz);
  if (pdf) {
    pdf.raiz.style.display = 'none';
    libro = libroPdf({
      raiz: libroRaiz,
      doc: pdf.doc,
      total: pdf.total,
      base: pdf.base,
      inicio: typeof donde === 'number' ? donde : 1,
      pintar: pintarEnCanvas,
      capa: capaDelLibroPdf,
      avisar: ({ pagina, hasta, total }) => {
        pdf.pagina = pagina;
        enviar({ type: 'position', page: pagina, pageEnd: hasta, total, fraction: pagina / total });
      },
    });
    return;
  }
  if (epub) {
    epub.raiz.style.display = 'none';
    const raiz = libroRaiz;
    const tarea = libroEpub({
      raiz,
      view: epub.view,
      cfi: typeof donde === 'string' ? donde : epub.ultimo,
      texto: { tamano: texto.tamano, familia: familiaDe(texto.letra) },
      capa: anotaciones.capaLibroEpub,
      // Las hojas del libro real dependen del tamaño de letra; la cuenta de páginas es la de foliate, que no
      // cambia (T340): con letra grande, varias hojas comparten página.
      avisar: ({ cfi, pagina, total, fraccion }) => {
        if (epub) epub.ultimo = cfi;
        const paginas = epub?.paginas;
        if (paginas) enviar({ type: 'position', cfi, page: Math.min(paginas, Math.floor(fraccion * paginas) + 1), total: paginas, fraction: fraccion });
        else enviar({ type: 'position', cfi, page: pagina, total, fraction: fraccion });
      },
    });
    creandoLibro = tarea;
    const creado = await tarea;
    // Si mientras se acomodaba se cambió de forma o de libro, este ya no va.
    if (creandoLibro !== tarea || libroRaiz !== raiz) return creado.cerrar();
    creandoLibro = null;
    libro = creado;
  }
}

function salirDelLibro() {
  creandoLibro = null;
  try {
    libro?.cerrar();
  } catch {
    // ya se había ido
  }
  libro = null;
  libroRaiz?.remove();
  libroRaiz = null;
  if (pdf) pdf.raiz.style.display = '';
  if (epub) epub.raiz.style.display = '';
}

/**
 * Lo de encima de una hoja del PDF en el libro real (T330): una caja del tamaño donde quedó la página, con su
 * capa de texto (para seleccionar y subrayar) y lo anotado. Se arma una vez por hoja; si cambia lo anotado,
 * solo se repintan sus capas.
 */
function capaDelLibroPdf(n, div, rect) {
  let hoja = div.querySelector(':scope > .hoja-pdf');
  if (!hoja) {
    hoja = document.createElement('div');
    hoja.className = 'hoja-pdf';
    hoja.dataset.pagina = String(n);
    Object.assign(hoja.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    div.append(hoja);
    void textoDeHoja(n, hoja, rect);
  }
  anotaciones.pintarPaginaPdf(n, hoja, { enLibro: true });
  marcarPresencia();
}

async function textoDeHoja(n, hoja, rect) {
  if (!pdf) return;
  const pagina = await pdf.doc.getPage(n);
  const base = pagina.getViewport({ scale: 1 });
  const vista = pagina.getViewport({ scale: rect.width / base.width });
  hoja.style.setProperty('--total-scale-factor', String(vista.scale));
  const capa = document.createElement('div');
  capa.className = 'textLayer';
  hoja.prepend(capa);
  const lib = await pdfjs();
  await new lib.TextLayer({ textContentSource: pagina.streamTextContent(), container: capa, viewport: vista }).render().catch(() => undefined);
}

/**
 * En el libro real con mouse, arrastrar sobre el texto selecciona (T330); solo desde las esquinas del libro
 * se dobla la hoja, como antes. Con el dedo no cambia nada: mantener presionado selecciona y deslizar pasa.
 */
function seleccionarConMouse(raiz) {
  raiz.addEventListener(
    'mousedown',
    (e) => {
      const caja = raiz.querySelector('.libro-caja')?.getBoundingClientRect();
      if (!caja || raiz.querySelector(':scope > .lupa')) return;
      const radio = Math.min(90, caja.width * 0.15);
      const cerca = (x, y) => Math.hypot(e.clientX - x, e.clientY - y) < radio;
      const enEsquina = cerca(caja.left, caja.top) || cerca(caja.right, caja.top) || cerca(caja.left, caja.bottom) || cerca(caja.right, caja.bottom);
      // Que el hojeador no se entere (él cancelaría la selección): la hoja no se dobla desde el texto.
      if (!enEsquina) e.stopPropagation();
    },
    true,
  );
}

/** Pinta una página del PDF en el canvas de una hoja del libro real. */
async function pintarEnCanvas(n, canvas, ancho, alto) {
  if (!pdf) return;
  const pagina = await pdf.doc.getPage(n);
  const base = pagina.getViewport({ scale: 1 });
  const vista = pagina.getViewport({ scale: Math.min(ancho / base.width, alto / base.height) });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate((canvas.width - vista.width) / 2, (canvas.height - vista.height) / 2);
  await pagina.render({ canvasContext: ctx, canvas, viewport: vista }).promise.catch(() => undefined);
}

/** Una página adelante o atrás (páginas de lado o libro real). */
async function pasar(paso) {
  if (!porPaginas()) return;
  if (forma === 'book') return libro?.pasar(paso);
  if (pdf) {
    // Acercada, primero las pantallas de esta página (T340).
    if (forma === 'paged' && pasarPantalla(paso)) return;
    return irAPaginaPdf((pdf.pagina || 1) + paso, true, paso < 0 ? 'final' : 'inicio');
  }
  if (epub) await (paso > 0 ? epub.view.next() : epub.view.prev());
}

// Al girar el teléfono o cambiar el tamaño de la ventana, la página se vuelve a acomodar sin perder el
// lugar (foliate lo hace solo con el EPUB): en el libro real, de una a dos páginas o al revés.
let esperaDeTamano = null;
/**
 * Mientras se escribe en un post-it o un cuadro de texto, abrir el teclado encoge la ventana. Si en ese momento
 * se rearmaran las páginas, el post-it se volvería a pintar, perdería el foco y el teclado se cerraría (en el
 * teléfono no se podía escribir): se espera a que termine de escribir.
 */
let acomodoPendiente = false;

function acomodarAlTamano() {
  if (anotaciones.escribiendo()) {
    acomodoPendiente = true;
    return;
  }
  if (forma === 'book' && (libro || creandoLibro)) {
    const donde = pdf ? (libro?.pagina?.() ?? pdf.pagina) : (libro?.cfi?.() ?? epub?.ultimo);
    void entrarAlLibro(donde);
  } else if (pdf) reacomodarPdf();
}

window.addEventListener('resize', () => {
  clearTimeout(esperaDeTamano);
  esperaDeTamano = setTimeout(acomodarAlTamano, 200);
});

/**
 * Pasar de página sin botones (RF-BR7b) sobre `objetivo` (la raíz del PDF, o el documento de cada capítulo
 * del EPUB). Seleccionar o arrastrar sobre el texto nunca cambia de página; solo un toque o clic quieto, o
 * un deslizamiento corto del dedo.
 */
function gestosDePaginas(objetivo, esEpub = false) {
  const doc = objetivo.ownerDocument ?? objetivo;
  const ventana = doc.defaultView ?? window;
  let inicio = null;

  /** La x en la ventana del motor: los capítulos del EPUB viven en un iframe que foliate corre de lado. */
  const xEnPantalla = (e) => e.clientX + (ventana.frameElement && ventana !== window ? ventana.frameElement.getBoundingClientRect().left : 0);
  const haySeleccion = () => !!doc.getSelection?.()?.toString();

  objetivo.addEventListener('pointerdown', (e) => {
    inicio = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp, toque: e.pointerType === 'touch' } : null;
  });
  let ultimoToque = 0;
  objetivo.addEventListener('pointerup', (e) => {
    const i = inicio;
    inicio = null;
    // Soltar los dedos de un pellizco no es deslizar ni tocar.
    if (!i || haySeleccion() || pellizcando()) return;
    const dx = e.clientX - i.x;
    const dy = e.clientY - i.y;
    const dt = e.timeStamp - i.t;
    // Doble toque con la página acercada: vuelve a verse entera (RF-BH1).
    if (i.toque && Math.hypot(dx, dy) <= 8 && dt <= 500 && acercado() && forma !== 'book') {
      const doble = e.timeStamp - ultimoToque < 320;
      ultimoToque = e.timeStamp;
      if (doble) {
        fijarZoom(1);
        return;
      }
    }
    // Un toque quieto es primero de la capa de anotaciones: pegar ahí o soltar lo elegido (T286), en
    // cualquier forma de leer.
    if (Math.hypot(dx, dy) <= 8 && dt <= 500 && anotaciones.alTocar(e, doc)) return;
    if (!porPaginas()) return;
    // Acercada, la página se recorre con el dedo (no se desliza de hoja). En páginas de lado, tocar las
    // orillas lee por pantallas (T340); el centro sigue mostrando los controles.
    if (acercado()) {
      if (Math.hypot(dx, dy) > 8 || dt > 500) return;
      const x = xEnPantalla(e) / window.innerWidth;
      if (forma === 'paged' && pdf && (x < 0.2 || x > 0.8)) void pasar(x < 0.2 ? -1 : 1);
      else enviar({ type: 'tap' });
      return;
    }
    // Deslizar el dedo (en EPUB lo hace foliate).
    if (i.toque && !esEpub && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 700) {
      void pasar(dx < 0 ? 1 : -1);
      return;
    }
    // Un toque o clic quieto; mantener presionado es para seleccionar.
    if (Math.hypot(dx, dy) > 8 || dt > 500) return;
    if (e.target?.closest?.('a[href]')) return;
    const x = xEnPantalla(e) / window.innerWidth;
    if (x < 0.2) void pasar(-1);
    else if (x > 0.8) void pasar(1);
    else enviar({ type: 'tap' });
  });
  objetivo.addEventListener('pointercancel', () => (inicio = null));

  // El trackpad (o la rueda): un deslizamiento largo pasa una sola página. Se espera a que pare antes de
  // dejar pasar otra.
  let acumulado = 0;
  let bloqueado = false;
  let pausa = null;
  objetivo.addEventListener(
    'wheel',
    (e) => {
      // Ctrl/⌘ + rueda es el zoom (13c); acercada, la rueda recorre la página.
      if (!porPaginas() || e.ctrlKey || e.metaKey || acercado()) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      clearTimeout(pausa);
      pausa = setTimeout(() => {
        acumulado = 0;
        bloqueado = false;
      }, 250);
      if (bloqueado) return;
      acumulado += delta;
      if (Math.abs(acumulado) > 40) {
        bloqueado = true;
        void pasar(acumulado > 0 ? 1 : -1);
      }
    },
    { passive: false },
  );

  // El documento del motor ya escucha las teclas (abajo); los capítulos del EPUB son otros documentos.
  if (doc !== document) doc.addEventListener('keydown', teclas);
}

function teclas(e) {
  if (anotaciones.alTeclear(e)) return;
  if (!porPaginas() || e.metaKey || e.ctrlKey || e.altKey) return;
  const adelante = e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
  const atras = e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
  if (!adelante && !atras) return;
  e.preventDefault();
  void pasar(adelante ? 1 : -1);
}

document.addEventListener('keydown', teclas);

// ─── Stickers propios (T335) ─────────────────────────────────────────────────

/** Los px de margen se piensan para una imagen de 512 y se escalan a la que llegue. */
const LADO_DE_STICKER = 512;

/**
 * Hace un sticker de una imagen: recorta lo transparente de alrededor y, si se pide, le pone margen blanco que
 * sigue su silueta (con fondo transparente) o su contorno (una foto). Devuelve un PNG. Se hace aquí porque el
 * motor puede dibujar en cualquier plataforma; la app solo manda la imagen y recibe el resultado.
 */
async function contorno(id, src, margen) {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w0 = img.naturalWidth;
    const h0 = img.naturalHeight;
    const lienzo = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    // Lo que tiene algo: sin las orillas transparentes.
    const base = lienzo(w0, h0);
    const bctx = base.getContext('2d', { willReadFrequently: true });
    bctx.drawImage(img, 0, 0);
    const datos = bctx.getImageData(0, 0, w0, h0).data;
    let [x0, y0, x1, y1] = [w0, h0, -1, -1];
    for (let y = 0; y < h0; y++) {
      for (let x = 0; x < w0; x++) {
        if (datos[(y * w0 + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) [x0, y0, x1, y1] = [0, 0, w0 - 1, h0 - 1];
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const m = Math.round((Math.max(0, Math.min(40, Number(margen) || 0)) * Math.max(w, h)) / LADO_DE_STICKER);
    const final = lienzo(w + 2 * m, h + 2 * m);
    const ctx = final.getContext('2d');
    if (m > 0) {
      // La silueta corrida en círculo alrededor, pintada de blanco: el margen.
      const silueta = lienzo(w + 2 * m, h + 2 * m);
      const sctx = silueta.getContext('2d');
      const pasos = 48;
      for (let i = 0; i < pasos; i++) {
        const a = (i / pasos) * Math.PI * 2;
        sctx.drawImage(base, x0, y0, w, h, m + Math.cos(a) * m, m + Math.sin(a) * m, w, h);
      }
      sctx.drawImage(base, x0, y0, w, h, m, m, w, h);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = '#FFFFFF';
      sctx.fillRect(0, 0, silueta.width, silueta.height);
      ctx.drawImage(silueta, 0, 0);
    }
    ctx.drawImage(base, x0, y0, w, h, m, m, w, h);
    enviar({ type: 'outline', id, dataUrl: final.toDataURL('image/png'), width: final.width, height: final.height });
  } catch {
    enviar({ type: 'outline', id, error: true });
  }
}

// ─── Zoom (RF-BH1, T288) ─────────────────────────────────────────────────────

const ZOOM_MAX = 4;
let zoom = 1; // del PDF (scroll y de lado) y del libro real
let panLibro = { x: 0, y: 0 };
let vistaPrevia = null;
const acercado = () => zoom > 1.001;
const limitarZoom = (z) => Math.min(ZOOM_MAX, Math.max(1, Math.round(z * 20) / 20));
/** El acercamiento de un PDF para el tamaño de letra elegido: 100 % o menos es la página entera. */
const zoomDeLetra = () => limitarZoom(Math.max(100, texto.tamano) / 100);

/**
 * Mientras se pellizca, **todo** el documento crece o se encoge junto bajo los dedos, con `scale` (lo hace la tarjeta
 * gráfica, sin volver a acomodar nada); al soltar se pinta a su tamaño. Antes solo crecía la página de abajo y, al
 * alejar, se encogía sola dejando huecos. No pasa del 100 % ni del máximo: lo que se ve es lo que va a quedar.
 */
let escalaPendiente = null;
function mostrarVistaPrevia(escala, centro) {
  if (!pdf) return;
  const pista = pdf.pista;
  if (!vistaPrevia) {
    // El origen va en las medidas de la pista sin mover: en páginas de lado ya está corrida a la página actual.
    const r = pista.getBoundingClientRect();
    const corrida = new DOMMatrixReadOnly(getComputedStyle(pista).transform);
    pista.style.transformOrigin = `${centro.x - r.left + corrida.m41}px ${centro.y - r.top + corrida.m42}px`;
    pista.style.willChange = 'scale';
    vistaPrevia = pista;
  }
  // Un cambio por cuadro: el dedo manda más movimientos de los que la pantalla pinta.
  const pedido = escalaPendiente === null;
  escalaPendiente = limitarZoom(zoom * escala) / zoom;
  if (pedido)
    requestAnimationFrame(() => {
      if (vistaPrevia && escalaPendiente !== null) vistaPrevia.style.scale = String(escalaPendiente);
      escalaPendiente = null;
    });
}

function quitarVistaPrevia() {
  escalaPendiente = null;
  if (!vistaPrevia) return;
  vistaPrevia.style.scale = '';
  vistaPrevia.style.transformOrigin = '';
  vistaPrevia.style.willChange = '';
  vistaPrevia = null;
}

/**
 * El zoom cambió: cada página toma su tamaño nuevo al instante (su dibujo anterior se estira mientras tanto) y se
 * vuelve a pintar nítida por detrás. Así no hay pantallazo en blanco ni se pintan todas de golpe: las que dejan de
 * verse se sueltan solas (`observar`).
 */
function repintarAlNuevoZoom(f) {
  for (const n of [...pdf.renderizadas.keys()]) {
    const estado = pdf.renderizadas.get(n);
    estado.cancelado = true;
    estado.tarea?.cancel();
    pdf.renderizadas.delete(n);
    const div = pdf.paginas[n - 1];
    const antes = Number(div.style.getPropertyValue('--total-scale-factor'));
    if (antes) div.style.setProperty('--total-scale-factor', String(antes * f));
  }
  medirProvisionales();
  observar();
}

/** Acercar o alejar el PDF (o el libro real) a `nuevo`, dejando quieto lo que está bajo `centro`. */
function fijarZoom(nuevo, centro = null) {
  const z = limitarZoom(nuevo);
  quitarVistaPrevia();
  if (forma === 'book') return zoomDelLibro(z);
  if (!pdf || Math.abs(z - zoom) < 0.01) return;
  const f = z / zoom;
  const raiz = pdf.raiz;
  const r = raiz.getBoundingClientRect();
  const c = centro ? { x: centro.x - r.left, y: centro.y - r.top } : { x: raiz.clientWidth / 2, y: raiz.clientHeight / 2 };
  zoom = z;
  if (forma === 'paged') {
    const hoja = pdf.paginas[(pdf.pagina || 1) - 1]?.closest('.hoja');
    const x = (hoja?.scrollLeft ?? 0) + c.x;
    const y = (hoja?.scrollTop ?? 0) + c.y;
    raiz.classList.toggle('acercado', acercado());
    repintarAlNuevoZoom(f);
    if (hoja) {
      hoja.scrollLeft = x * f - c.x;
      hoja.scrollTop = y * f - c.y;
    }
    pdf.pantalla = null;
    requestAnimationFrame(avisarPantalla);
  } else {
    const x = raiz.scrollLeft + c.x;
    const y = raiz.scrollTop + c.y;
    raiz.classList.toggle('acercado', acercado());
    repintarAlNuevoZoom(f);
    raiz.scrollLeft = x * f - c.x;
    raiz.scrollTop = y * f - c.y;
  }
  enviar({ type: 'zoom', level: zoom });
}

/** Pellizco y Ctrl/⌘ + rueda sobre el PDF. */
function acercarConGestos(raiz) {
  const opciones = {
    activo: () => forma !== 'book',
    alMover: (escala, centro) => mostrarVistaPrevia(escala, centro),
    alTerminar: (escala, centro) => fijarZoom(zoom * escala, centro),
  };
  escucharPellizco(raiz, opciones);
  escucharRuedaConCtrl(raiz, opciones);
}

/** El libro real acercado: la caja crece desde el centro y se mueve con `panLibro`. */
function zoomDelLibro(z) {
  zoom = z;
  if (!acercado()) panLibro = { x: 0, y: 0 };
  aplicarZoomDelLibro();
  enviar({ type: 'zoom', level: zoom });
}

function aplicarZoomDelLibro(escalaEnVivo = null) {
  const caja = libroRaiz?.querySelector('.libro-caja');
  if (!caja) return;
  const z = escalaEnVivo ?? zoom;
  panLibro = limitarPan(caja, panLibro, z);
  caja.style.scale = z > 1.001 ? String(z) : '';
  caja.style.translate = z > 1.001 ? `${panLibro.x}px ${panLibro.y}px` : '';
  lupa(z > 1.001);
}

/** Que la hoja acercada no se salga de la pantalla al moverla. */
function limitarPan(caja, pan, z) {
  const ancho = caja.offsetWidth;
  const alto = caja.offsetHeight;
  const mx = Math.max(0, (ancho * z - window.innerWidth) / 2 + 16);
  const my = Math.max(0, (alto * z - window.innerHeight) / 2 + 16);
  return { x: Math.min(mx, Math.max(-mx, pan.x)), y: Math.min(my, Math.max(-my, pan.y)) };
}

/**
 * Con el libro real acercado, una capa encima recibe los dedos: arrastrar mueve la hoja (no la dobla) y el
 * doble toque vuelve a verla entera.
 */
function lupa(activa) {
  let capa = libroRaiz?.querySelector(':scope > .lupa');
  if (!activa || !libroRaiz) {
    capa?.remove();
    return;
  }
  if (capa) return;
  capa = document.createElement('div');
  capa.className = 'lupa';
  let arrastre = null;
  let ultimo = 0;
  capa.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!e.isPrimary) return;
    arrastre = { x: e.clientX - panLibro.x, y: e.clientY - panLibro.y, x0: e.clientX, y0: e.clientY };
    capa.setPointerCapture?.(e.pointerId);
  });
  capa.addEventListener('pointermove', (e) => {
    if (!arrastre || pellizcando()) return;
    panLibro = { x: e.clientX - arrastre.x, y: e.clientY - arrastre.y };
    aplicarZoomDelLibro();
  });
  capa.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    const quieto = arrastre && Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) < 8;
    arrastre = null;
    if (!quieto || pellizcando()) return;
    if (e.timeStamp - ultimo < 320) fijarZoom(1);
    ultimo = e.timeStamp;
  });
  libroRaiz.append(capa);
}

function acercarLibroConGestos(raiz) {
  let base = null;
  const opciones = {
    alMover: (escala) => {
      base ??= zoom;
      aplicarZoomDelLibro(limitarZoom(base * escala));
    },
    alTerminar: (escala) => {
      const desde = base ?? zoom;
      base = null;
      zoomDelLibro(limitarZoom(desde * escala));
    },
  };
  escucharPellizco(raiz, opciones);
  escucharRuedaConCtrl(raiz, opciones);
  // Con dos dedos, la hoja no se empieza a doblar: el segundo dedo no le llega al hojeador.
  raiz.addEventListener('touchstart', (e) => e.touches.length > 1 && e.stopPropagation(), true);
}

// ─── Letra y tamaño de un EPUB (RF-BH2, RF-BH3; T288) ─────────────────────────

let texto = { tamano: 100, letra: 'original', interlineado: 'original', margenes: 'normal', alineacion: 'original' };
let cssTexto = estilosDeTexto(texto, '');
let cargandoTexto = Promise.resolve();

/** Tema y texto juntos: lo que foliate le pone a cada capítulo. */
function estilosEpub() {
  return `${estilosDeTema()}\n${cssTexto}`;
}

/** Letra, tamaño y, en un libro que se reacomoda, interlineado, márgenes y alineación (T321). */
function cambiarTexto(tamano, letra, mas = {}) {
  const nuevo = {
    tamano: tamanoValido(tamano),
    letra: letraValida(letra),
    interlineado: interlineadoValido(mas.lineHeight),
    margenes: margenValido(mas.margins),
    alineacion: alineacionValida(mas.align),
  };
  if (['tamano', 'letra', 'interlineado', 'margenes', 'alineacion'].every((k) => nuevo[k] === texto[k])) return cargandoTexto;
  const antes = texto;
  texto = nuevo;
  cargandoTexto = (async () => {
    const caras = await caraDeLetra(texto.letra, VENDOR).catch(() => '');
    cssTexto = estilosDeTexto(texto, caras);
    letrasDelDocumento(caras);
    // En un PDF el tamaño de letra es el acercamiento (T340): se lee por pantallas sin cambiar las páginas.
    // Se acerca desde la orilla de arriba a la izquierda: se sigue leyendo desde el principio de lo que se veía.
    // Reacomodado (T327) el tamaño es el del texto: la página escondida no se acerca.
    if (pdf && antes.tamano !== texto.tamano && forma !== 'book' && !reflujo.activo()) {
      const r = pdf.raiz.getBoundingClientRect();
      fijarZoom(zoomDeLetra(), { x: r.left, y: r.top });
    }
    reflujo.estilo();
    if (!epub) return;
    epub.view.renderer.setStyles?.(estilosEpub());
    epub.view.renderer.setAttribute('gap', MARGEN[texto.margenes]);
    // En el libro real las hojas se acomodaron con la letra de antes: se vuelven a hacer en el mismo lugar.
    if (forma === 'book' && ['tamano', 'letra', 'interlineado', 'margenes', 'alineacion'].some((k) => antes[k] !== texto[k])) await entrarAlLibro(libro?.cfi?.() ?? epub.ultimo);
  })();
  return cargandoTexto;
}

/** Las letras en el documento del motor, para las hojas del libro real (viven en su sombra). */
function letrasDelDocumento(caras) {
  let estilo = document.getElementById('kavi-letras');
  if (!estilo) {
    estilo = document.createElement('style');
    estilo.id = 'kavi-letras';
    document.head.append(estilo);
  }
  estilo.textContent = caras;
}

/** En EPUB, pellizcar o Ctrl/⌘ + rueda cambia el tamaño de letra; la app lo guarda y lo manda de vuelta. */
function letraConGestos(objetivo) {
  const vista = () => epub?.raiz;
  const opciones = {
    activo: () => forma !== 'book',
    alMover: (escala) => {
      const v = vista();
      if (v) v.style.scale = String(Math.min(2, Math.max(0.5, escala)));
    },
    alTerminar: (escala) => {
      const v = vista();
      if (v) v.style.scale = '';
      const tamano = tamanoValido(Math.round((texto.tamano * escala) / 10) * 10);
      if (tamano !== texto.tamano) enviar({ type: 'textSize', size: tamano });
    },
  };
  escucharPellizco(objetivo, opciones);
  escucharRuedaConCtrl(objetivo, opciones);
}

// ─── Ir a ────────────────────────────────────────────────────────────────────

async function irA({ page, cfi, fraction, href, physical, x }) {
  // Reacomodado (T327), por página física.
  if (pdf && reflujo.activo()) return reflujo.irA(Number.isFinite(page) ? page : Math.round((fraction ?? 0) * (pdf.doc.numPages - 1)) + 1);
  // La página de una anotación es la del archivo: con dobles partidas, su mitad según dónde está (T326).
  if (pdf && physical && Number.isFinite(page)) page = vistaDeFisica(page) + (vistaPdf.split && x >= 0.5 ? 1 : 0);
  // Un capítulo del índice de un EPUB (T323): a donde empieza.
  if (epub && typeof href === 'string' && !cfi) {
    if (forma === 'book' && libro) {
      const destino = epub.view.book?.resolveHref?.(href);
      if (destino && Number.isInteger(destino.index)) return libro.irACfi(CFI_DE_SECCION(destino.index));
      return;
    }
    await epub.view.goTo(href);
    return;
  }
  if (forma === 'book' && libro) {
    if (pdf) return libro.irA(page ?? Math.round((fraction ?? 0) * (pdf.total - 1)) + 1);
    if (cfi) return libro.irACfi(cfi);
    if (typeof fraction === 'number') return libro.irAFraccion(fraction);
    return;
  }
  if (pdf) {
    irAPaginaPdf(page ?? Math.round((fraction ?? 0) * (pdf.total - 1)) + 1);
    return;
  }
  if (epub) {
    if (cfi) await epub.view.goTo(cfi);
    else if (typeof fraction === 'number') await epub.view.goToFraction(Math.min(Math.max(0, fraction), 1));
  }
}

// ─── Índice (13g, RF-BX7; T323) ──────────────────────────────────────────────

/** Hasta cuántas entradas y niveles se mandan: un índice enorme no cabe bien en el panel. */
const MAX_INDICE = 1000;
const MAX_NIVEL = 4;

/** El CFI donde empieza una sección del EPUB (para el libro real, que se mueve por CFI). */
const CFI_DE_SECCION = (indice) => `epubcfi(/6/${(indice + 1) * 2})`;

/** La tabla de contenido del EPUB, plana con su nivel: lo que dice y a dónde lleva. */
function indiceEpub(toc, book) {
  const salida = [];
  // La sección de cada capítulo (T325): con ella se sabe en qué capítulo cae un subrayado por su CFI.
  const seccion = (href) => {
    try {
      const i = book?.resolveHref?.(href)?.index;
      return Number.isInteger(i) ? { section: i } : {};
    } catch {
      return {};
    }
  };
  const recorrer = (items, nivel) => {
    for (const x of items ?? []) {
      if (salida.length >= MAX_INDICE) return;
      const label = String(x?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (label && typeof x.href === 'string') salida.push({ label, href: x.href.slice(0, 500), depth: nivel, ...seccion(x.href) });
      if (nivel < MAX_NIVEL) recorrer(x?.subitems, nivel + 1);
    }
  };
  recorrer(toc, 0);
  return salida;
}

/** El esquema del PDF (si lo trae), con la página a la que lleva cada entrada. */
async function indicePdf(doc) {
  let esquema = null;
  try {
    esquema = await doc.getOutline();
  } catch {
    esquema = null;
  }
  const salida = [];
  const pagina = async (destino) => {
    try {
      const d = typeof destino === 'string' ? await doc.getDestination(destino) : destino;
      if (!Array.isArray(d) || !d[0]) return null;
      return typeof d[0] === 'number' ? d[0] + 1 : (await doc.getPageIndex(d[0])) + 1;
    } catch {
      return null;
    }
  };
  const recorrer = async (items, nivel) => {
    for (const x of items ?? []) {
      if (salida.length >= MAX_INDICE) return;
      const label = String(x?.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const n = await pagina(x?.dest);
      if (label && n) salida.push({ label, page: vistaDeFisica(n), depth: nivel });
      if (nivel < MAX_NIVEL) await recorrer(x?.items, nivel + 1);
    }
  };
  await recorrer(esquema, 0);
  if (pdf?.doc === doc) enviar({ type: 'toc', items: salida });
}

// ─── Buscar (RF-BR4) ─────────────────────────────────────────────────────────

const textoDePagina = new Map(); // n → string[] (los pedazos de texto de pdf.js)

async function pedazosPdf(n) {
  if (!textoDePagina.has(n)) {
    const pagina = await pdf.doc.getPage(n);
    const contenido = await pagina.getTextContent();
    textoDePagina.set(
      n,
      contenido.items.map((i) => i.str ?? ''),
    );
  }
  return textoDePagina.get(n);
}

async function buscar(consulta) {
  limpiarBusqueda();
  busqueda.consulta = consulta;
  if (!consulta.trim()) return enviar({ type: 'search', count: 0, index: -1 });
  enviar({ type: 'search', searching: true, count: 0, index: -1 });
  const resultados = [];
  if (pdf) {
    // Por hoja física (partidas, se busca una vez y se lleva a su mitad izquierda; T326).
    for (let f = 1; f <= pdf.doc.numPages; f++) {
      if (busqueda.consulta !== consulta) return; // llegó otra búsqueda
      for (const r of buscarEnPedazos(await pedazosPdf(f), consulta)) resultados.push({ pagina: vistaDeFisica(f), ...r });
    }
  } else if (epub) {
    for await (const r of epub.view.search({ query: consulta })) {
      if (busqueda.consulta !== consulta) return;
      if (r === 'done') break;
      for (const s of r.subitems ?? []) resultados.push({ cfi: s.cfi });
    }
  }
  busqueda.resultados = resultados;
  busqueda.actual = resultados.length ? 0 : -1;
  if (pdf) for (const n of pdf.renderizadas.keys()) marcarPagina(n);
  await irAResultado();
}

async function pasoDeBusqueda(paso) {
  const total = busqueda.resultados.length;
  if (!total) return;
  busqueda.actual = (busqueda.actual + paso + total) % total;
  if (pdf) for (const n of pdf.renderizadas.keys()) marcarPagina(n);
  await irAResultado();
}

async function irAResultado() {
  const r = busqueda.resultados[busqueda.actual];
  enviar({ type: 'search', count: busqueda.resultados.length, index: busqueda.actual });
  if (!r) return;
  // Reacomodado (T327): a la página donde está, en el texto.
  if (pdf && reflujo.activo()) return reflujo.irA(r.pagina);
  if (forma === 'book' && libro) {
    if (pdf) libro.irA(r.pagina);
    else if (r.cfi) libro.irACfi(r.cfi);
  } else if (pdf && forma === 'paged') {
    irAPaginaPdf(r.pagina);
  } else if (pdf) {
    const div = pdf.paginas[r.pagina - 1];
    const marca = div.querySelector('mark.actual');
    if (marca) marca.scrollIntoView({ block: 'center' });
    else {
      div.scrollIntoView({ block: 'start' });
      // Al pintarse la página, `marcarPagina` centra la marca actual.
      pdf.centrarAlMarcar = true;
    }
  } else if (epub && r.cfi) await epub.view.goTo(r.cfi);
}

function limpiarBusqueda() {
  busqueda = { consulta: '', resultados: [], actual: -1 };
  textoDePagina.clear();
  try {
    epub?.view.clearSearch?.();
  } catch {
    // la sección con marcas ya no está pintada
  }
  if (pdf) for (const n of pdf.renderizadas.keys()) marcarPagina(n);
}

/** Pinta las coincidencias en la capa de texto de una página ya dibujada. */
function marcarPagina(n) {
  const estado = pdf?.renderizadas.get(n);
  const capa = estado?.capa;
  if (!capa) return;
  const divs = capa.textDivs;
  const textos = capa.textContentItemsStr;
  divs.forEach((div, i) => {
    if (div.firstElementChild) div.textContent = textos[i];
  });
  if (!busqueda.consulta) return;
  const actual = busqueda.resultados[busqueda.actual];
  const enPagina = buscarEnPedazos(textos, busqueda.consulta);
  // Cuál de las de esta página es la actual: su número dentro de la página.
  const indiceActual = actual?.pagina === n ? busqueda.resultados.filter((r, k) => r.pagina === n && k < busqueda.actual).length : -1;
  const porItem = new Map();
  enPagina.forEach((r, k) => {
    for (const t of r.tramos) {
      const lista = porItem.get(t.item) ?? [];
      lista.push({ ...t, actual: k === indiceActual });
      porItem.set(t.item, lista);
    }
  });
  for (const [item, tramos] of porItem) {
    const div = divs[item];
    const texto = [...textos[item]];
    if (!div) continue;
    div.replaceChildren();
    let i = 0;
    for (const t of tramos.sort((a, b) => a.inicio - b.inicio)) {
      if (t.inicio > i) div.append(texto.slice(i, t.inicio).join(''));
      const marca = document.createElement('mark');
      if (t.actual) marca.className = 'actual';
      marca.textContent = texto.slice(t.inicio, t.fin).join('');
      div.append(marca);
      i = t.fin;
    }
    if (i < texto.length) div.append(texto.slice(i).join(''));
  }
  if (pdf.centrarAlMarcar && indiceActual >= 0 && forma !== 'paged') {
    pdf.centrarAlMarcar = false;
    capa.textDivs.find((d) => d.querySelector('mark.actual'))?.scrollIntoView({ block: 'center' });
  }
}

// ─── Portada de un PDF (RF-BL12) ─────────────────────────────────────────────

/** Un recorte como imagen (13h, RF-CC25; T342): la página del lienzo, con su fondo y lo pegado. */
async function exportar(m) {
  try {
    if (!pdf) throw new Error('sin lienzo');
    const dataUrl = await exportarPagina({
      items: anotaciones.lista(),
      pagina: Number.isFinite(m.page) ? m.page : 1,
      ancho: Number.isFinite(m.width) ? m.width : 1600,
      proporcion: pdf.base.height / pdf.base.width,
      fondo: anotaciones.fondoActual(),
    });
    enviar({ type: 'exported', dataUrl });
  } catch {
    enviar({ type: 'exported', error: true });
  }
}

/** Dibuja la primera página y la devuelve como JPEG: es la portada del PDF, como en el Finder. */
async function portada(url, ancho) {
  const { doc, tarea } = await cargarPdf({ url });
  try {
    const pagina = await doc.getPage(1);
    const base = pagina.getViewport({ scale: 1 });
    const vista = pagina.getViewport({ scale: ancho / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vista.width);
    canvas.height = Math.round(vista.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pagina.render({ canvasContext: ctx, canvas, viewport: vista }).promise;
    enviar({ type: 'cover', dataUrl: canvas.toDataURL('image/jpeg', 0.85) });
  } finally {
    tarea.destroy();
  }
}

enviar({ type: 'ready' });
