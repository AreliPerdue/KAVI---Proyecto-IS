# Spec 13g · KAVI Library — Más para leer

> **Aprobada (2 dic 2026; propuesta del 13 oct).** Parte de la spec 13. Sale de una lista de Areli con lo que
> tienen los buenos lectores (ReadEra, Kindle, Moon+). Aquí va solo lo que no estaba ya en 13a – 13f; lo que
> sí estaba se anota al final para no duplicarlo.

## 1. Más formatos (RF-BX1 – RF-BX3)

- **RF-BX1. Kindle sin candado:** MOBI y AZW3 se importan y se leen como un EPUB (foliate-js ya los abre,
  `mobi.js`). Un archivo con DRM se rechaza con su motivo, como el EPUB con candado (RF-BL14).
- **RF-BX2. Más libros de texto:** FB2 (FictionBook) y CBZ (cómic: una imagen por página), también con
  foliate. El CBZ se lee como páginas fijas, igual que un PDF.
- **RF-BX3. TXT:** un archivo de texto se lee como un libro que se reacomoda: se arma un EPUB mínimo en el
  dispositivo (un capítulo por cada línea que parezca título, "Capítulo 1", "I."), con su codificación
  detectada (UTF-8 o Latin-1).

- **Hecho (T319, 2 dic 2026):**
  - **Tipos nuevos** `mobi`, `azw3`, `fb2` y `cbz` (migración `20261202100000`); se leen con foliate como un EPUB
    (`seLeeConFoliate`), así que su lugar y sus subrayados son CFI. El club sigue siendo solo para PDF y EPUB.
  - **Al importar** se reconocen por el contenido: Kindle por su cabecera "BOOKMOBI" (AZW3 si es versión 8), FB2
    por `<FictionBook>`, y entre los zips, FBZ (trae un `.fb2`) y cómic (puras imágenes). Título, autores,
    editorial, sinopsis, saga y portada salen del EXTH (Kindle), de `<title-info>` (FB2, también en Windows-1251)
    o de `ComicInfo.xml` y la primera página (cómic). Kindle con DRM se rechaza con su motivo.
  - **Se guardan con la extensión de su formato** (foliate reconoce el cómic y el FB2 por el nombre) y el motor
    recibe ese nombre al abrir (`name` en `open`/`openBegin`).
  - **Las páginas fijas de foliate en la web:** `fixed-layout.js` importaba un polyfill por nombre de paquete que el
    navegador no resolvía; `vendor-reader.mjs` lo quita al copiar (como el empaquetado del teléfono). Esto también
    arregla los EPUB de diseño fijo en la web.

- **Hecho (T320, 2 dic 2026):** un archivo de texto (sin bytes nulos, casi todo imprimible) se vuelve un EPUB 3 mínimo
  al traerlo: UTF-8 si está bien formado, si no Latin-1; un capítulo por cada línea que parezca título (con número,
  romano u ordinal; un "Parte de la mañana…" no cuenta); con renglones en blanco, cada bloque es un párrafo, y si no,
  cada línea. Su índice (`nav.xhtml`) trae los capítulos. Se guarda como EPUB y al importarlo dice "TXT".

## 2. Letra y pantalla (RF-BX4 – RF-BX6)

- **RF-BX4. Interlineado y márgenes** en EPUB y texto: tres o cuatro pasos cada uno, más la alineación
  (izquierda o justificada). Se recuerdan junto con el tamaño de letra (RF-BH2).
- **RF-BX5. Brillo dentro del lector:** una barra que baja el brillo solo mientras se lee (en el teléfono, el
  de la pantalla, y vuelve al salir; en la web, un velo oscuro sobre la página).
- **RF-BX6. Filtro de luz cálida:** un tono ámbar ajustable sobre la página para leer de noche, que se
  puede programar ("del atardecer al amanecer" o un horario). Va encima de cualquier tema (RF-BH5).

- **Hecho (T321, T322, 2 dic 2026):** interlineado (Original, Junto, Holgado, Amplio), márgenes (Chicos a Muy grandes)
  y alineación (Original, Izquierda, Justificada) en la hoja Lectura. Brillo en cuatro pasos como velo oscuro (el de la
  pantalla del teléfono queda para cuando se compile la app con `expo-brightness`) y luz cálida ámbar en tres
  intensidades: siempre, de noche (puesta y salida del sol calculadas para la zona horaria del aparato, sin pedir
  ubicación) u horario propio.

## 3. Moverse por el libro (RF-BX7 – RF-BX9)

- **RF-BX7. Índice:** la tabla de contenido del EPUB (o el esquema del PDF, si lo trae) en un panel; tocar un
  capítulo lleva a él y el capítulo actual va marcado. Sin índice, el panel lo dice.
- **RF-BX8. Más avance a la vista:** además de la página o el porcentaje (RF-BR10), cuánto falta del
  capítulo ("12 páginas para terminar el capítulo") y, con el tiempo de lectura (RF-BR11), un estimado de
  cuánto falta del libro.
- **RF-BX9. Exportar lo anotado:** subrayados y notas de un libro (RF-BH17) se exportan como Markdown o
  texto, con el capítulo y la página de cada uno, y se comparten con la hoja del sistema.

## 4. PDF y escaneos (RF-BX10 – RF-BX12)

- **RF-BX10. Recortar márgenes:** quitar el blanco de alrededor de las páginas de un PDF para que el texto
  se vea más grande; automático (lo calcula de la página) o a mano con un recuadro, para todo el libro o
  separado para páginas pares e impares.
- **RF-BX11. Partir dobles páginas:** un PDF escaneado con dos páginas por hoja se lee como páginas
  sencillas (izquierda y luego derecha), con la opción de quitarlo si no era doble.
- **RF-BX12. Texto que se reacomoda en un PDF:** un modo que saca el texto del PDF y lo muestra como un
  EPUB (letra, tamaño, tema), para PDFs de texto en pantallas chicas. Los PDF escaneados no tienen texto: se
  dice y no se ofrece.

## 5. Lo que ya estaba (no se duplica)

- Tema oscuro, sepia y propio: RF-BH5 (hecho, T288b). Letras incluidas y para dislexia: RF-BH3 (T288).
- Separadores (marcadores) y panel de anotaciones: RF-BH15, RF-BH17 (T290, T286). Subrayar: RF-BH7 (T287).
- Escuchar en voz alta con la frase resaltada: RF-BH6 (T292).
- Word, Pages, PowerPoint y Excel: se convierten a PDF al importarlos (L6, T300).
- Barra de avance con página o porcentaje: RF-BR10 (hecho, T279).

- **Hecho (T323 – T326, 2 dic 2026):** índice en un panel (TOC del EPUB o esquema del PDF) con el capítulo actual
  marcado; bajo la barra, cuánto falta del capítulo (páginas en PDF por el índice, minutos en EPUB) y del libro (con el
  ritmo propio desde 10 min leídos, o el estimado de foliate); exportar subrayados y notas en Markdown o texto desde el
  panel de anotaciones; recortar márgenes (automático, o a mano con pasos de 2 % por lado, igual o distinto en impares
  y pares) y partir dobles páginas. Lo anotado se guarda siempre en la página física del PDF: cambiar la vista no lo
  mueve. A mano no hay recuadro para arrastrar (se ajusta por lado), y en el libro real se ve la página entera.

- **Hecho (T327, 2 dic 2026):** "Texto que se reacomoda" para un PDF con texto: los párrafos de cada página con la
  letra, tamaño, interlineado, márgenes, alineación y tema del lector, sin imágenes ni anotaciones (no se anota en este
  modo). Un PDF escaneado no lo ofrece y lo dice.

## 6. Criterios de aceptación

- *Dado* un AZW3 sin DRM, *cuando* lo importo, *entonces* se agrega con su portada y se lee como un EPUB.
- *Dado* un TXT con líneas "Capítulo 1", "Capítulo 2", *cuando* lo abro, *entonces* el índice muestra esos
  capítulos y el texto cambia de tamaño con la letra.
- *Dado* un EPUB, *cuando* abro el índice y toco el capítulo 5, *entonces* el lector va al capítulo 5 y el
  índice lo marca como actual.
- *Dado* un PDF escaneado de dos páginas por hoja, *cuando* activo "Partir dobles páginas", *entonces* leo
  la izquierda y luego la derecha, y la cuenta de páginas se duplica.
- *Dado* el filtro de luz cálida programado al atardecer, *cuando* abro un libro de noche, *entonces* la
  página se ve con el tono ámbar sin que lo active.
