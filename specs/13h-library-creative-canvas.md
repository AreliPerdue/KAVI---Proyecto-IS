# Spec 13h · KAVI Library — Lienzo creativo: Recortes y Journal

> **Aprobada (14 oct 2026)** con las decisiones de §14. Parte de la spec 13. Sale del documento conceptual de
> Areli "KAVI Library — Recortes / Journal" (v8). **Reemplaza la spec 13e** (ver §11) y los recortes del lector
> de la 13c (RF-BH19 – RF-BH21) ahora se llaman **Fragmentos**.
>
> Principio: **"KAVI gives you the canvas. You give it the color."** KAVI pone el lienzo, la estructura y
> las piezas; la persona pone el color, la personalidad y el whimsy.

## 1. Dos lugares, un solo lienzo (RF-CC1 – RF-CC3)

- **RF-CC1. Recortes = "yo con este libro".** Viven dentro de un libro: Library → libro → **Mi libreta** →
  Recortes. Guardan la experiencia de esa lectura: personajes, fan art, quotes, teorías, momentos, playlists,
  moodboards, reseña, DNF. Un libro puede tener muchos recortes; cada recorte es de un solo libro.
- **RF-CC2. Journal = "yo como lector".** Vive a nivel de toda la biblioteca. La persona puede tener **los
  Journals que quiera** (uno por año, uno de fantasía…); se ven en el librero como piezas.
  Habla de la persona: Get to Know the Reader, su año lector, estadísticas, premios, eras, metas. Es un
  **cuaderno**: tiene portada (spec 13i) y páginas, y cada página es un lienzo.
- **RF-CC3. Un solo editor.** Recortes y páginas del Journal usan el mismo **Lienzo creativo**: las mismas
  piezas, módulos, herramientas, color, plantillas y biblioteca personal. No hay dos editores.

**Diferencia con lo que ya existe:** una **nota** o post-it (13c) es información rápida sobre la página; una
**ficha** (13d) evalúa el libro con campos; un **recorte** es composición visual y memoria. Un recorte puede
llevar texto, pero nunca debe sentirse como un formulario ni como una nota grande.

## 2. El lienzo es una página del lector, no una página web (RF-CC4 – RF-CC7)

- **RF-CC4. Un recorte es una página como las del visor de PDF** (decisión de Areli del 14 oct 2026: misma
  medida estándar para compartir el zoom, los stickers, los post-its, las asas y las formas de leer que ya
  existen). La proporción es la de la serie ISO A, **1 : √2** (la de A4 y **A5**, la misma del Journal),
  **vertical u horizontal**. Se elige al crear; la proporción nunca cambia. Un recorte y una página del
  Journal se abren en el mismo visor que un PDF: scroll, páginas de lado o libro real.
- **RF-CC5. Sin reacomodo.** Todo se guarda en coordenadas relativas al lienzo (x, y, ancho de 0 a 1, más
  proporción y giro). En computadora, tableta y teléfono se ve **idéntico**, solo más grande o más chico.
  La interfaz alrededor sí se adapta (paneles a los lados en web, hojas abajo en el teléfono); el lienzo no.
- **RF-CC6.** Un lienzo horizontal en el teléfono pide girarlo; sin girar se ve completo pero chico.
- **RF-CC7. Acercar:** pellizco o rueda con ⌘/Ctrl, como en el lector; "Ajustar" vuelve a verlo entero.

## 3. Todo se puede cambiar (RF-CC8 – RF-CC10)

- **RF-CC8. "If it's on the canvas, you can change it."** Nada viene bloqueado por la plantilla.
- **RF-CC9. Cada elemento**, cuando tenga sentido: mover, cambiar de tamaño (las 8 asas de KAVI), girar,
  duplicar, borrar (botón, Supr o Retroceso), traer al frente / mandar atrás, bloquear, **agrupar y
  desagrupar**, opacidad, color, borde, sombra, tamaño y tipo de letra, y **variante** (p. ej. polaroid
  clásica ↔ mini ↔ con cinta).
- **RF-CC10.** Deshacer y rehacer en todo; se guarda solo (sin red, en la cola del dispositivo, como lo
  anotado).

## 4. Color sin paletas de KAVI (RF-CC11 – RF-CC13)

- **RF-CC11.** La interfaz de KAVI sigue monocroma. El lienzo puede ser de cualquier color, pero **KAVI no
  trae paletas** ("KAVI Pink", "Ocean"…): plantillas y piezas empiezan en neutros (blanco, papel, grises,
  tinta).
- **RF-CC12. Selector de color:** rueda/cuadro de color, **campo HEX**, **colores recientes** y **mis
  colores** (paleta que la persona guarda y reutiliza en cualquier recorte o página). Se aplica a fondo,
  texto, bordes, papeles, formas y stickers recolorables.
- **Decisión de Areli (22 oct 2026; T365):** el selector también trae **colores con nombre**: los básicos, el set de
  Office (los del tema y los estándar, como en Word) y **"De tus portadas"** (el color de cada portada de tu
  biblioteca); la del set de Office se titula "Colores". Al pasar el cursor (o al elegir uno) se ve su nombre o el título del libro. No son paletas de KAVI:
  son referencias que la persona ya conoce; las piezas y plantillas siguen empezando en neutros.
- **RF-CC13.** Las piezas recolorables están hechas en escala de grises con textura; el color se aplica
  encima conservando sombras y textura (no hay un archivo por color).

## 5. Piezas: módulos y assets (RF-CC14 – RF-CC17)

- **RF-CC14. Módulos** (tienen contenido): **texto**, **imagen** (con formas de recorte), **polaroid**
  (componente estrella: clásica, mini, con pie, con cinta, doble, pila, tira de película), **quote** (cita,
  quién, capítulo, comentario), **rating** (estrellas, corazones, número), **forma**, **color** (muestra de
  paleta), **sticker** (incluye los Nobi y la tienda, 13c RF-BH13b), **papel** (scrap) y **libro**
  (referencia a un libro de Library: portada y título; tocarlo lo abre). Después: mood, character, song,
  tag, fecha/lugar, progreso, ranking, timeline, teoría, predicción, lección, checklist.
- **RF-CC15. Assets** (decoración): papeles rasgados, arrugados, rayados, cuadriculados, punteados, de
  libreta, de periódico, con esquina doblada o perforaciones; notas y etiquetas (memo, ticket, bookmark,
  etiqueta con agujero, papel con clip o cinta); cintas (washi); formas (corazones, estrellas, flores,
  blobs, marcos irregulares, burbujas simples); doodles (sparkles, flechas, ramas, lazos, costuras).
  **Dirección visual:** papel realista en grises con fibras y bordes orgánicos, linework delicado; **nada
  estilo cómic**; sin fondo; recolorables con un HEX.
- **RF-CC16. Nobi y stickers son opcionales:** ninguna plantilla los trae por fuerza; se agregan desde
  **+ Agregar**.
- **RF-CC17. Los assets llegan como los stickers:** packs en la nube que se descargan (13c RF-BH13b); unos
  básicos vienen incluidos para que el lienzo sirva sin red desde el primer día.

## 6. Plantillas (RF-CC18 – RF-CC21)

- **RF-CC18.** Una plantilla es un **punto de partida**: un acomodo inicial de módulos y assets en neutros.
  Al usarla se copia al recorte; después todo se mueve, se borra o se cambia. No hay una plantilla por cada
  variación pequeña.
- **RF-CC19. Lienzo en blanco** siempre disponible, con **+ Agregar**.
- **RF-CC20.** (T365) Una plantilla propia se borra con su botón de borrar, a la vista en "Mis plantillas" (y
  manteniéndola presionada), con confirmación; las de KAVI no se borran.
- **RF-CC20. Guardar como plantilla:** un recorte o página personalizado se guarda en **Mis plantillas**
  (con nombre y miniatura) y se reutiliza para otros personajes, libros o páginas.
- **RF-CC21. Plantillas de inicio (MVP):**
  - **Recortes:** Book Review, Character Collage, Favorite Quotes, Reading Experience, DNF Graveyard.
  - **Journal:** Get to Know the Reader.
  - Después: Moodboard, Character Analysis, Theory Board, Predictions, Soundtrack, Book DNA, Book Passport,
    Emotional Damage Report, Would I Survive?, Reading Year, Reading Stats, Reading Awards, Reading Eras…
    Cada plantilla tiene su nombre **en español y en inglés** (spec 12): "Reseña del libro" / "Book Review",
    "Collage de personaje" / "Character Collage", "Cementerio DNF" / "DNF Graveyard", etc.

## 7. Journal usa los datos de Library (RF-CC22)

- **RF-CC22.** El Journal no duplica libros: el módulo **libro** apunta a uno de Library. Las plantillas de
  estadísticas y año lector (fase posterior) leen los datos reales: libros terminados, páginas, tiempo de
  lectura (13b RF-BR11 – BR13), fichas (13d).

## 8. Mi libreta de un libro (RF-CC23 – RF-CC24)

- **RF-CC23.** En el detalle del libro, **Mi libreta** junta lo personal de esa lectura: **Recortes**,
  **Fragmentos** (lo que se recortó al leer, §11) y, cuando existan, **fichas** (13d). Cada recorte se ve
  como miniatura; tocarlo lo abre; **+ Nuevo recorte** pregunta plantilla o lienzo en blanco y el formato.
- **RF-CC24.** Un fragmento o un subrayado se puede **pegar en un recorte** como quote o imagen.

## 9. Compartir (RF-CC25)

- **RF-CC25.** Todo es **privado**. **Exportar como imagen** (PNG del lienzo a buena resolución) y
  compartirla con la hoja del sistema. Compartir plantillas entre personas queda fuera del MVP.

## 10. Cómo se construye (para desarrollo)

- **Un lienzo = un documento JSON** con su formato y su lista de elementos en orden de capa; cada elemento:
  `id`, `type` (módulo o asset), `x`, `y`, `w`, `ar`, `rot`, `z`, `locked`, `group`, `style` (color, opacidad,
  borde, sombra, letra) y `content` (texto, imagen, referencia…). Coordenadas de 0 a 1 respecto al lienzo.
- **Se dibuja en el motor del lector**: el recorte es una página en blanco de proporción 1 : √2 (un "PDF" de
  una o más páginas que arma el motor) y sus elementos van en la misma capa que lo pegado (`annotations.js`:
  asas, giro, arrastre, escribir directo, capas, stickers de la tienda). Los módulos nuevos (polaroid, quote,
  papel…) son tipos nuevos de esa capa. Así se reutilizan zoom, pellizco, Supr, deshacer, cola sin red y libro
  real, se ve igual en web e iOS/Android, y exportar a imagen es dibujar la página en un `<canvas>`.
- **Recolorear** una pieza en grises: `mix-blend-mode`/filtro en el motor (multiplicar el color sobre la
  textura) y lo mismo al exportar.
- **Datos (spec 02):** `library_canvases` (dueño, contexto `book` o `journal`, `item_id` o `journal_id`,
  título, formato, orientación, `doc` jsonb, versión, miniatura en R2) y `library_canvas_templates` (Mis
  plantillas: nombre, formato, `doc`, miniatura). "Mis colores" va en el perfil. RLS: solo lo propio. Las
  imágenes subidas van a R2 como las de las anotaciones (y se borran a la hora si se quitan, T333).
- **Plantillas de KAVI** en el cliente (`src/constants/library/canvas-templates/`), igual que el catálogo de
  ejercicios: crecen sin migraciones.

- **Hecho (C1, T351, 21 oct 2026):**
  - **La página:** el motor arma un PDF de páginas en blanco A5 (`public/reader/blank.js`, mensaje `openCanvas`) y
    lo abre como cualquier PDF, entera a la vista (páginas de lado). Así el recorte comparte zoom, pellizco y la
    capa de lo pegado.
  - **Elementos:** texto, imagen, forma y sticker son lo pegado de esa capa. La forma es un tipo nuevo (rectángulo,
    óvalo, corazón, estrella, mancha) en gris neutro, que se estira y se gira.
  - **Lo elegido:** escribir (texto), traer al frente, mandar atrás, bloquear, duplicar, **elegir varios**,
    agrupar, desagrupar y quitar (también con Supr). Un grupo se elige y se mueve junto con un contorno punteado;
    para cambiar el tamaño o girar uno, se desagrupa. Soltar un grupo es un solo paso (`moves`) para deshacer.
  - **Guardar:** el documento vive en el editor con deshacer y rehacer, y se guarda solo 0.6 s después del último
    cambio en la cola sin red (`op: 'canvas'`), con `version` que sube en cada guardado. Las imágenes van a R2 en
    la carpeta del libro, como las pegadas al leer.
  - **Datos:** `library_canvases` (migración `20261020170000`) se adelantó de C2 a C1, porque C1 ya guarda. RLS:
    solo lo propio y de un libro propio; al borrar el libro se van sus recortes; documento de 1 MB como máximo.
  - **Entrada provisional:** "Nuevo recorte" en el menú ⋯ del libro (vertical u horizontal) abre el lienzo. Mi
    libreta, la lista con miniaturas, el color, exportar y borrar un recorte son C2 (T342).

- **Hecho (C2, T342, 21 oct 2026):**
  - **Mi libreta** (RF-CC23): en el menú ⋯ del libro (reemplaza la entrada provisional de T351). Recortes con su
    miniatura (dibujada en la app a escala, sin guardar una imagen aparte), "Nuevo recorte" con la forma de la página,
    tocar para abrir y ⋯ → Borrar recorte (con confirmación; sus imágenes se borran de R2). Abajo, Fragmentos de ese
    libro (se abren ya filtrados) y sus Fichas.
  - **"+ Agregar"** (RF-CC19) junta texto, imagen, forma y sticker; la barra sin nada elegido es Agregar, Fondo y
    Exportar. Tocar el nombre del recorte lo cambia.
  - **Color** (RF-CC12): cuadro de saturación y brillo, barra de tono, **HEX**, **recientes** (en el dispositivo,
    12) y **Mis colores** (en la cuenta, hasta 30, tabla `library_saved_colors` privada; migración
    `20261021100000`). Se aplica al fondo de la página, al texto, a las formas y al borde.
  - **Estilo de lo elegido** (RF-CC9): color, opacidad (100/75/50/25 %), borde (sin, fino, grueso, con su color) y
    sombra; se aplica a todo el grupo y se deshace. Los recolorables con textura (RF-CC13) llegan con los assets (C3).
  - **Exportar** (RF-CC25): el motor dibuja la página en un `<canvas>` (`public/reader/export.js`, PNG de 1600 px
    de ancho) y se comparte con la hoja del sistema; en la web, la del navegador o se descarga.
  - **Imágenes:** quitar una deja su archivo una hora (por si se deshace) y el borrado revisa que el recorte ya no
    la use.

- **Hecho (C3, módulos, T343a, 21 oct 2026):**
  - **Polaroid** en siete variantes: clásica, mini, con pie, con cinta, doble (2 fotos), en pila y tira de película
    (3 fotos). Se agrega eligiendo la variante; **Poner foto** (en la doble y la tira, primero el hueco), **Pie de
    foto** y **Cambiar polaroid** (conserva las fotos que caben; las que sobran se borran de R2 a la hora). El color
    de su papel se cambia en Estilo. No se deforma desde las esquinas.
  - **Tira de película que se alarga (T383, pedido de Areli del 30 nov 2026):** sus cuadros tienen un tamaño fijo
    respecto del ancho de la tira; al estirarla caben más cuadros (hasta 12) y al encogerla menos, en vez de
    separarse los tres de siempre. Más ancha que alta, se acuesta (perforaciones arriba y abajo). Las fotos de los
    cuadros que dejan de caber se guardan y vuelven al estirarla otra vez. Nueva, sale con tres cuadros.
  - **Cita:** la cita (obligatoria), quién la dice, capítulo y un comentario; se escribe en su hoja antes de pegarla
    y se edita con doble toque o "Editar cita". Letra con serifa, que crece con la caja.
  - **Calificación:** estrellas o corazones del 0 al 5 de medio en medio, o un número del 0 al 10; al pegarla se
    abre su hoja; cambiar de escala conserva la calificación (5 estrellas = 10).
  - **Libro** (RF-CC22): se elige de la Biblioteca, se ve con su portada (o su color y título) y "Abrir libro" lo
    abre; si el libro se borra, queda un libro sin título en gris.
  - Los cuatro se pintan en el motor (`public/reader/modules.js`), se exportan igual (`export.js`) y salen en la
    miniatura de Mi libreta. Doble toque abre la hoja de cada uno.
- **Hecho (C3, assets, T343b, 21 oct 2026):** decisión de Areli: el arte lo genera Claude.
  - **"Papeles y más"** en "+ Agregar", con 24 piezas en cuatro pestañas:
    - **Papeles:** rasgado, arrugado, hoja de libreta, cuadriculado, punteado, esquina doblada, con fibras y tira
      rasgada.
    - **Notas:** memo, boleto, etiqueta y marcapáginas.
    - **Cintas washi:** lisa, rayas, puntos y cuadros.
    - **Doodles:** destellos, flecha, rama, moño, costura, y corazón, estrella y círculo a mano.
  - **Cómo se hacen:** las genera `scripts/library/assets-lienzo.mjs` con canvas en Chrome y semilla fija: ruido de
    fibras, orillas rasgadas, pliegues que se desvanecen y trazo a mano con temblor. Salen en PNG gris con paleta de
    256 tonos (1,4 MB las 24).
  - **Van incluidas:** viven en `public/reader/lienzo/basicos/` y dentro del motor del teléfono (`KAVI_ASSETS`), así
    que sirven sin red (RF-CC17).
  - **Color (RF-CC13):** se elige en Estilo.
    - Los de textura (papeles, notas y cintas) llevan una capa del color recortada con su forma y el gris encima
      multiplicando, así conservan fibras, pliegues y rayas.
    - Los doodles toman el color en su trazo.
    - Exportar hace lo mismo en el `<canvas>`. La miniatura de Mi libreta los tiñe enteros.
  - **Pendiente (T343c):** que más packs de assets lleguen por la tienda en la nube, como los stickers (T337).

- **Hecho (C4, plantillas, T344, 21 oct 2026):**
  - **Nuevo recorte** ofrece tres formas de empezar: en blanco (vertical u horizontal), una de las **plantillas de
    KAVI** o una de **Mis plantillas**. Cada plantilla se ve en miniatura, con el libro del recorte puesto.
  - **Plantillas de KAVI** (`constants/canvas-templates.ts`, en la app): Reseña del libro, Collage de personaje, Citas
    favoritas, Experiencia de lectura y Cementerio DNF.
    - Van en neutros, sin colores ni Nobi, y con texto de ejemplo en el idioma de la app.
    - Están hechas con las piezas de C1–C3.
    - El recorte nace con el nombre de la plantilla.
  - **Usar una plantilla** la copia con ids nuevos (también de sus grupos). Su libro, "este libro", se vuelve el libro
    donde se hace el recorte.
  - **Guardar como plantilla** (RF-CC20), en la barra del recorte: pide un nombre.
    - Guarda el acomodo y el texto, pero no las fotos ni las imágenes propias: las polaroids quedan con sus huecos.
    - El libro del recorte se guarda como "este libro".
    - Se guarda en `library_canvas_templates` (migración `20261021110000`, solo del dueño).
    - Mantener presionada una plantilla propia la borra; los recortes hechos con ella no cambian.
- **Hecho (C3, tienda de papeles y más, T343c, 22 oct 2026):** RF-CC17 completo.
  - Los packs de papeles, notas, cintas y doodles viven en la tienda con los stickers: `sticker_packs.kind = 'assets'`
    (migración `20261022110000`) y el mismo bucket público `stickers`. De cada pieza: nombre, proporción, categoría,
    cómo se recolorea y su nombre en los dos idiomas.
  - En "Papeles y más", abajo, **Más packs en la tienda**: obtener un pack mete sus piezas en sus categorías (en el
    teléfono se guardan para verse sin red, como los stickers); se pegan y se recolorean igual que los básicos.
  - El primero: **Papelería** (17 piezas: periódico, perforado, con clip, kraft, sobre, sello postal, esquina de foto,
    cintas de corazones, estrellas y zigzag, marco a mano, burbuja, nube de pensamiento, flor, hoja, subrayado y
    espiral), hecho por Claude con `scripts/library/assets-lienzo.mjs --pack papeleria`.
  - **Doodles redibujados (T369, 22 oct 2026, pedido de Areli: "están super feos"):** los 15 doodles (8 básicos y 7 de
    Papelería) se dibujan con una pluma de presión —entra y sale afilada, grosor variable, ondula con ruido suave en
    vez de temblar punto por punto— y formas de bullet journal: destellos de lados cóncavos, flecha con rizo, ramita
    de hojas alternadas, lazo con pliegues y colas, flor de 5 pétalos en gota con centro relleno, hoja con venas
    curvas, nube de bultos, burbuja redondeada y subrayado de pincel. Papelería pasa a la versión 4.
- **Hecho (T368, 22 oct 2026, pedido de Areli: "todas las demás plantillas" y que sean personalizables):**
  - **Las que faltaban de RF-CC21:** Tablero de teorías, Predicciones, Soundtrack, El ADN del libro, Pasaporte del
    libro, Reporte de daños emocionales, ¿Sobreviviría? (recortes) y Mis eras lectoras (Journal).
  - **Las más comunes de los journals lectores** (Book Riot, Archer & Olive y otros): Notas del club (recorte); TBR del
    mes, Librero de leídos (lomos para colorear), Bingo lector (25 casillas), Tracker de sagas, Tropes que amo y que
    no, Reto A–Z, Meta del año (termómetro y el dato de libros terminados) y Mi mes en libros (Journal).
  - **Personalizables (decisión de Areli; RF-CC11 sigue: empiezan en neutros):** al elegir una plantilla se ve en
    grande con sus **Colores de la página** —papel (el fondo), tinta (textos y módulos) y acento (papeles, cintas,
    doodles y formas)— antes de usarla. En el editor, "Colores de la página" recolorea una página ya hecha (en una
    tapa, sin papel: es el material). Las muestras de color, las fotos y los libros no cambian.
- **Letra de los textos (T375, 26 oct 2026, para las plantillas "como las de Pinterest"):** en Estilo, un texto elige
  su letra: **Normal** (la del sistema), **Serifa** (Literata) o **Manuscrita** (Patrick Hand), las dos OFL que el
  motor ya trae para leer. Se ve igual en el lienzo, al leer el Journal y en la imagen exportada; en las miniaturas de
  la web, con las mismas letras; en el teléfono, con las parecidas del sistema (Georgia o serif; Noteworthy o casual).
- **Alinear el texto** *(aprobada el 2 dic 2026, pedida por Areli para las portadas del Journal; T381)*: en Estilo, junto a la letra, cuatro botones como en Word: **izquierda, centro, derecha y
  justificado**. Cuenta para cada texto del lienzo (portada, lomo y contraportada del Journal, recortes y páginas),
  y se ve igual en el lienzo, al leer, al exportar y en las miniaturas. Por omisión, como hoy.
- **Hecho (T374, 26 oct 2026, pedido de Areli: las 18 de "yo como lector" también para recortes):** una fila aparte,
  **Yo como lector**, en "Nuevo recorte" y en "Nueva página" del Journal, con:
  - Las seis que ya había en el Journal: Conoce a quien lee, Mis eras lectoras, Mi año lector, Mis números del año,
    Premios lectores y Meta del año (en el Journal salen de la fila de KAVI para no repetirse).
  - Trece nuevas, a partir de los journals lectores más comunes (Book Riot, Bibliolifestyle, Erin Condren y otros):
    Mi personalidad lectora (cómo leo, en casillas; mood; si fuera un personaje; mi superpoder), Mis favoritos (ocho
    cajitas: personaje, pareja, villano, escena, frase, portada, saga, mundo), Mis libros favoritos (top 5 con
    corazones y por qué), Mis autores favoritos (cuatro polaroids y su mejor libro), Mis géneros favoritos (diez para
    marcar, su color y el de confort), Mis hábitos de lectura (cuándo, cómo y con qué; horas y páginas del año en
    vivo), Mis recuerdos lectores (timeline, polaroid y fecha), Mis metas lectoras (libros del año en vivo, seis metas
    y la palabra del año), Mi estética lectora (fotos, paleta, tres palabras y la canción), Mi rincón de lectura (foto,
    lo que nunca falta y lo que suena), Por qué leo (motivos, una cita y "un libro me salvó cuando…"), Libros que me
    cambiaron (antes y después de tres libros) y Mi relación con la lectura (cómo me hace sentir, lo que disfruto, lo
    que me cuesta, mi mejor experiencia y lo que quiero cambiar).
  - Hablan de quien lee, no de un libro: sus libros son **por elegir** también en un recorte (no se vuelven "este
    libro").
  - **Como las de Pinterest (T376, decisión de Areli del 26 oct 2026: "más bonitas, más KAVI"; reemplaza para estas el
    criterio de empezar en neutros de §13):** cada una trae su paleta suave (rosa polvo, salvia, lavanda, café con
    leche o cielo: papel de fondo, tinta y tres acentos), papeles encimados y girados (hoja de libreta, memo, ticket,
    tira rasgada, cuadriculado) teñidos, cintas en las esquinas, una mancha suave de fondo (el blob de los Nobi), el
    título en manuscrita del tamaño que quepa en un renglón, etiquetas con serifa y doodles en tinta. Las seis del
    Journal se visten igual en esta fila. Siguen personalizables con "Colores de la página".
  - Un libro por elegir se ve en un tono claro y cálido (`#DCD3C8`), no en un bloque gris (en todas las plantillas).
  - **Con estilo KAVI (T377, 26 oct 2026; Areli las vio "muy genéricas" y eligió los tres estilos de una comparación;
    reemplaza la paleta Pinterest de T376):** cada una tiene uno de tres estilos y el color de una dimensión:
    - **Zine:** papel `#F2F2F2` y tinta, título con la letra del logo, barra del color y subtítulo con la del eslogan,
      tarjetas blancas con borde negro, cintas negras y una mancha sólida.
    - **Bloques:** el título en un bloque de color con borde y sombra dura; tarjetas de los colores claros de las
      dimensiones (y amarillo) con borde grueso y sombra dura; manchas con borde, como un Nobi.
    - **Noche:** fondo tinta y letras claras, "plan more. read more." con la del eslogan, halos de color y tarjetas
      oscuras con contorno fino.
    - El título se mide para caber en uno o dos renglones y lo de abajo se encoge lo justo para empezar debajo; las
      manchas no van detrás del título.
  - **Letras de la marca en el lienzo (T377):** a Normal, Serifa y Manuscrita se suman **KAVI** (Moirai One, la del
    logo) y **Fina** (Poiret One, la del eslogan), OFL, en el motor (de `@fontsource`) y en las miniaturas (las de la
    app). Es contenido de quien lo crea, no texto de interfaz: la regla de kavi-design de usarlas solo en el wordmark
    sigue para la app.
- **Hecho (C6, segunda parte, T349b, 22 oct 2026; Areli eligió todo):**
  - **Módulos nuevos** (RF-CC14, "después"): **checklist** (título y renglones con casilla; los marcados se tachan),
    **mood** (ocho caritas dibujadas —no emojis— y una palabra), **canción** (un reproductor dibujado, sin sonido, con
    título y artista), **fecha y lugar** (empieza en la fecha de hoy; se escribe en el idioma de la app) y
    **timeline** (sucesos en una línea con puntos). Se llenan en su hoja antes de pegarlos y se editan con doble toque
    o con el lápiz; se exportan en la imagen del recorte.
  - **Plantillas nuevas:** Moodboard y Análisis de personaje (recortes); Mis números del año (datos grandes,
    trimestres y metas) y Premios lectores (seis premios con su libro por elegir) para el Journal.
- **Hecho (C6, primera parte, T349, 22 oct 2026):**
  - **Fragmentos pegados** (RF-CC24): "+ Agregar → Fragmento" muestra Mis fragmentos, primero los del libro del
    recorte. Uno de texto se pega como **cita** con su página (y el libro, si es de otro); uno de imagen, como
    **imagen**, copiada al recorte (si se borra el fragmento, el recorte no la pierde).
  - **Dato de mi biblioteca** (RF-CC22), módulo nuevo `stat`: libros terminados, páginas leídas u horas leyendo, de
    este año (queda fijo: un Journal de 2026 sigue contando 2026) o de siempre. No se copia: se cuenta en vivo de los
    libros y las sesiones de lectura (`lib/library/journal-stats.ts`). Un libro terminado cuenta en el año de su
    última sesión; los Journals no cuentan.
  - **Mi año lector**, plantilla del Journal: los tres datos del año, "mi favorito del año" (un libro por elegir),
    listas, la frase del año y cómo fue el año.
  - **Muestra de color** (RF-CC14), módulo `swatch`: el color arriba y su nombre y HEX abajo; pide su color al
    pegarse y se nombra con "Nombrar el color".
  - Lo demás de "después" (mood, canción, timeline, checklist…) y las plantillas Moodboard, Reading Stats, Awards y
    Eras quedan para T349b.
- **Hecho (C5, páginas del Journal, T347, 22 oct 2026):**
  - **Cada página es un lienzo** de `library_canvases` con contexto `journal` y el Journal como `item_id`; no hizo
    falta migración. Van en el orden en que se hicieron y tienen la forma del Journal (no se elige).
  - **En el Journal** (`journal/[id]`): "N de M páginas", miniaturas de cada página ("Página n" y, si lo tiene, su
    nombre), tocar abre el lienzo creativo de siempre y su ⋯ la borra. "Nueva página" se apaga cuando ya se usaron
    todas las páginas del Journal y dice que se le agregan en "Editar Journal".
  - **Nueva página:** en blanco, **Conoce a quien lee** (`plantillasDeJournal`, en neutros, en los dos idiomas) o
    una de Mis plantillas de la misma forma. El "este libro" de una plantilla queda como un libro por elegir.
  - **Hojear** (`journal/flip`): el motor arma una página en blanco por cada lienzo y los pinta en libro real,
    bloqueados (solo se ven) y con el color de cada página (`canvasBackground` acepta `pages`). El motor llega a 400
    páginas, lo más que tiene un Journal.
  - Pendiente para después: reordenar páginas (pide una columna de orden) y el espiral o la tapa en libro real
    (llega con la portada decorada, J2).

## 11. Qué cambia en otras specs

- **13e (cuadernos, diarios, álbumes por capas) se reemplaza:** el cuaderno pasa a ser el **Journal** con
  portada (13i) y páginas-lienzo; los diarios y álbumes se vuelven **plantillas de página** del Journal; los
  trackers, módulos de una fase posterior. Los estilos "Moderno/luxury" y "Cottagecore con dragones" dejan de
  ser estilos de color fijo (chocaba con RF-CC11) y pasan a ser **colecciones de assets** recolorables (la
  primera, Fantasy / Dragon, como dice el documento). RF-BP5 ("cada estilo en los colores de los Nobi") se
  elimina.
- **13c RF-BH19 – RF-BH21 ("Recortes" del lector, T317) se renombran a "Fragmentos"**, para no chocar con los
  Recortes de aquí. Siguen igual: recortar texto o imagen al leer, y ahora se pegan en un recorte (RF-CC24).
- **13d (fichas):** la plantilla Book Review puede llevar el módulo **rating**; la ficha completa sigue siendo
  aparte. Decidido al llegar a L4 (19 oct 2026): la ficha sigue **aparte** (13d); el lienzo podrá mostrar una.

## 12. Fases propuestas

| Fase | Qué entra | Depende de |
|---|---|---|
| **C1 · Lienzo base** | Motor `canvas` (A5 vertical/horizontal, sin reacomodo, zoom), elementos con las 8 asas, giro, capas, agrupar, deshacer, guardar con cola sin red; módulos **texto, imagen, forma, sticker**. | Lo pegado (13c) |
| **C2 · Recortes** | Mi libreta en el libro, lista de recortes con miniatura, lienzo en blanco, + Agregar, color (HEX, recientes, mis colores), opacidad/borde/sombra, exportar imagen. | C1 |
| **C3 · Polaroids y papeles** | Módulo polaroid y sus variantes, quote, rating, libro; primer pack de **assets** (papeles, cintas, doodles) recolorables en la tienda. | C2, tienda (T337) |
| **C4 · Plantillas** | Las 5 de Recortes, **Guardar como plantilla** y Mis plantillas. | C3 |
| **C5 · Journal** | El Journal con páginas-lienzo y Get to Know the Reader; su portada es la spec 13i. | C4, 13i |
| **C6 · Más** | Módulos y plantillas avanzados, Journal con datos (año, estadísticas, premios), fragmentos pegados (T317). | C5 |

## 13. Criterios de aceptación

- *Dado* un recorte A5 vertical hecho en la computadora, *cuando* lo abro en el teléfono, *entonces* cada
  elemento está en el mismo lugar, tamaño, giro y capa (solo cambia la escala).
- *Dado* un recorte desde Character Collage, *cuando* borro un espacio de imagen y agrego cinco polaroids,
  *entonces* la plantilla no lo impide y nada queda bloqueado.
- *Dado* un papel rasgado en grises, *cuando* escribo `#7A1E3A` en HEX, *entonces* toma ese color conservando
  su textura, y el color queda en "recientes".
- *Dado* un recorte personalizado, *cuando* elijo **Guardar como plantilla** y lo uso en otro libro,
  *entonces* empiezo con el mismo acomodo y contenido de ejemplo, y el original no cambia.
- *Dado* un recorte, *cuando* elijo **Exportar**, *entonces* obtengo una imagen igual a lo que veo.
- *Dado* una plantilla de KAVI, *cuando* la abro, *entonces* no trae colores ni Nobi puestos.

## 14. Decisiones de Areli (14 oct 2026)

1. Los recortes del lector (13c, T317) se llaman **Fragmentos**.
2. Se aprueba **reemplazar la 13e** como dice §11.
3. Los Recortes usan **la medida de página del visor de PDF** (1 : √2, como A5), para compartir zoom,
   stickers y todo lo que ya existe (RF-CC4).
4. Tratamientos del MVP: impreso, hundido (deboss), **relieve (emboss)** y recortado (13i).
5. Los primeros assets/texturas salen del **muestrario de Areli, limpiado y hecho repetible por Claude**.
6. Se pueden tener **varios Journals**, los que la persona quiera.
7. Las plantillas tienen nombre **en los dos idiomas**.

## 15. Menú del editor renovado (RF-CC26 – RF-CC34) — aprobado el 2 dic 2026 (T391 – T395)

Pedido de Areli con seis mockups ("KAVI journal editor — new add flow"): que agregar y editar en el lienzo sea más
claro y rápido. Lo aprobó con "avientate todo ya" después de la revisión de Claude, que adapta los mockups al teléfono
y al sistema de diseño (la interfaz sigue monocroma, RF-CC11: la selección, las guías y los interruptores van en
tinta, no en azul ni rosa; nada de "rueda para girar", que choca con desplazarse y acercar: se gira con su asa).

- **RF-CC26. Panel "Agregar".** Las piezas por categoría, cada una con su icono y su nombre en una cuadrícula:
  **Básicos** (texto, imagen, forma), **Decoración** (sticker, papeles y más, polaroid, muestra de color),
  **Lectura** (cita, calificación, libro, fragmento, dato de mi biblioteca) y **Más** (checklist, mood, canción,
  fecha y lugar, timeline). Arriba, **Recientes** (las últimas seis piezas usadas, en el dispositivo) y **Buscar**
  (por nombre: piezas, variantes de polaroid, formas y papeles básicos). En la web ancha (≥ 1024 px) es un panel fijo a
  la izquierda; en el teléfono, la hoja de "+ Agregar" con la misma cuadrícula.
- **RF-CC27. Variantes a la vista.** Polaroid y Forma abren su página dentro del panel con un dibujo de cada variante
  (no una lista de nombres). Forma trae además el color de relleno (los neutros y "Más colores") y **Relleno o
  Contorno**: con contorno, la forma va sin relleno y su color es el del trazo.
- **RF-CC28. Tocar = al centro.** Tocar una pieza la pone al centro de la página a la vista, ya elegida, con el aviso
  "Puesta al centro · arrástrala para moverla". Un texto empieza a escribirse ahí mismo. Lo que pide algo antes (una
  imagen, un sticker, la cita, un libro…) se pone al centro al terminar de elegirlo.
- **RF-CC29. Arrastrar a la página** (web ancha): una pieza del panel se arrastra y cae donde se suelta; mientras, se ve
  su silueta en la página. Soltar fuera de la página o **Esc** cancela.
- **RF-CC30. Guías de alineación.** Al mover una pieza o al arrastrar una nueva, aparecen guías cuando su orilla o su
  centro coincide con el centro o las orillas de la página o de otra pieza, y se pega a ellas (imán de unos pocos
  píxeles). En la web y en el teléfono.
- **RF-CC31. Barras con nombre.** La barra de abajo lleva el nombre bajo cada icono (Editar, Estilo, Adelante, Atrás,
  Bloquear, Duplicar, Elegir varios, Quitar, Listo), y sin nada elegido: Agregar, Fondo, Colores, Capas, Plantilla y
  Exportar. En la web ancha, además, una **barra flotante junto a lo elegido** con lo más usado (la acción propia de la
  pieza —Foto, Editar, Escribir—, Duplicar, Adelante, Atrás y Quitar), que sigue a la pieza al moverla, desplazar o
  acercar.
- **RF-CC32. Paneles a los lados en la web ancha.** Estilo, color, la cita y las hojas de cada módulo se abren en un
  panel a la derecha, sin tapar la página, y sus cambios se ven en ella al momento; lo que es para agregar (stickers,
  papeles, libro, fragmento, dato, imagen) se abre en el panel de la izquierda. Con algo elegido y nada abierto, el
  panel derecho muestra **Capas**. Si la ventana no da para los dos paneles, el de la izquierda se encoge a una columna
  de iconos. En el teléfono todo sigue en hojas.
- **RF-CC33. Capas.** La lista de las piezas de arriba abajo, con su nombre (tipo, variante o el principio de su texto)
  y un candado si está bloqueada; tocar una la elige; **Subir** y **Bajar** la mueven un lugar. En la web ancha, en el
  panel derecho; en el teléfono, desde "Capas" en la barra.
- **RF-CC34. La cita, más fácil.** "De": los libros que ya están en la página (tocar uno llena quién lo dice con su
  autor y su título) u **Otra persona…** (se escribe). Capítulo y **página** (opcional) y tu comentario. **Aspecto:**
  Normal, **Tarjeta** (sobre una tarjeta de color, crema por omisión, que se cambia en Estilo) o **Polaroid** (en un
  marco blanco con cinta). Se ve igual en el lienzo, al exportar y en las miniaturas.
- **Criterio.** *Dado* el editor en la web a 1280 px, *cuando* toco "Polaroid" y luego "Con cinta", *entonces* aparece al
  centro de la página, elegida, sin abrir una hoja encima; *cuando* la arrastro junto al libro, *entonces* sale la guía
  al alinear sus orillas y se pega. *Dado* el teléfono, *cuando* toco "+ Agregar" → "Texto", *entonces* el texto queda
  al centro escribiéndose.
