# Spec 04 — Calendario (F2) — LA ESTRELLA

## Objetivo
El calendario es la pantalla principal y el hub de toda la app (P1). Desde él se crean, ven, editan, clasifican y comparten actividades, se gestionan reminders y se accede al módulo fitness.

## Historias de usuario
- HU-C1: Yo como persona usuaria, quiero ver mis actividades en vistas mensual, semanal y diaria para entender mi tiempo a distintos niveles.
- HU-C2: Yo como persona usuaria, quiero crear una actividad en pocos toques (título + horario + tema predefinido) para agendar sin fricción.
- HU-C3: Yo como persona usuaria, quiero editar y eliminar actividades (incluyendo "solo esta" o "toda la serie" si es recurrente).
- HU-C4: Yo como persona usuaria, quiero actividades recurrentes (diaria, semanal con días específicos, mensual) para mis rutinas.
- HU-C5: Yo como persona usuaria, quiero agregar reminders a una actividad para recibir una notificación antes de que empiece.
- HU-C6: Yo como persona usuaria, quiero filtrar el calendario por dimensión/tema para ver un área de mi vida.

## Requerimientos funcionales
### Vistas
- RF-C1. Vista **mensual**: grid de 6 semanas × 7 días con indicadores por día; tocar un día abre su lista/vista diaria. Es la **vista por defecto** al abrir el calendario. El grid es **adaptativo** (NFR-8, NFR-9): las 7 columnas y las 6 filas se reparten el espacio disponible, de modo que el mes entra completo en cualquier pantalla sin recortarse; cuántas actividades se listan por día depende del alto real de la celda, con un resumen "+N" con puntos de color para el resto —o, si ni esa fila cabe, el "+N" junto al número del día, para que siempre se lea al menos una actividad (T204)— y, cuando no cabe ni un chip, solo puntos de color. La hora se antepone al título cuando la celda es lo bastante ancha. Fines de semana y días fuera del mes se distinguen del resto. Todo escala con el tamaño de fuente del sistema.
- RF-C2. Vista **semanal**: 7 columnas con bloques horarios posicionados según hora y duración, con color del tema.
- RF-C3. Vista **diaria**: timeline del día con bloques que muestran **solo el título** — la hora ya la da su posición en la rejilla. Ningún bloque baja del alto de una línea de texto, así que una actividad de un minuto sigue siendo legible; los traslapes se calculan con ese alto pintado y no con la duración real, de modo que dos actividades muy cortas y cercanas se reparten en columnas en vez de pisarse. Despliega **las 24 horas** (00:00–23:59) —también cuando el día no tiene ninguna actividad, donde la rejilla es además la forma de crear tocando una hora (RF-C6)— y marca la **hora actual** con una línea y su etiqueta, que se refresca mientras la vista está abierta; al abrir, el scroll se sitúa en la hora actual. Es también el detalle al que se llega desde la mensual.
- RF-C4. Navegación entre fechas (swipe/flechas) y botón "Hoy". Selector de vista persistente: se recuerda la vista **elegida en el menú de vista**; abrir un día desde la mensual navega a la diaria sin cambiar esa preferencia, de modo que el calendario sigue abriendo en mensual (RF-C1).
- RF-C13. Las horas se muestran en **formato de 24 h** (`14:30`, es-MX, NFR-13). Las rejillas diaria y semanal se dibujan en **saltos de 30 minutos**, con la línea de la hora más marcada que la de la media hora.

### Creación y edición
- RF-C5. Botón flotante "+" siempre visible → formulario de actividad: título (requerido), tema (picker de temas predefinidos con icono+color, opcional), fecha, hora inicio/fin (o todo el día), descripción, recurrencia, reminders. Al elegir tema, color/icono/dimensión se auto-asignan; se pueden sobreescribir.
- RF-C6. Crear también desde la vista diaria/semanal tocando un slot vacío (hora pre-llenada, con la precisión de 30 min de la rejilla de RF-C13). El selector de hora del formulario permite cualquier **minuto de 00 a 59**, no solo múltiplos de la rejilla.
- RF-C7. Tocar una actividad → hoja de detalle con acciones: editar, eliminar, compartir, reminders, y **"Registrar entrenamiento"** si `is_gym` (ver `07-fitness.md`), y **"Seguir leyendo"** si lleva un libro de la Biblioteca (spec 13 §4).
- RF-C8. Recurrencia: sin repetición / diaria / semanal (elige días) / mensual, con fin opcional (fecha o nunca→horizonte 90 días, ver spec 02). Con fecha de fin, las fechas se generan **hasta esa fecha** (con tope de un año, que avanza solo al abrir el calendario); el horizonte de 90 días es solo para las series sin fin. Al editar/eliminar una recurrente, preguntar "¿Solo esta ocurrencia o toda la serie?". Una ocurrencia borrada (o movida de día) **no vuelve**: su día queda excluido en la madre (`recurrence_exdates`, T249) y la base se niega a recrearlo aunque lo intente una versión vieja de la app; para saber qué día local es, la madre guarda la zona horaria de quien armó la serie (`recurrence_tz`, T272).
  - Una ocurrencia borrada con "solo esta" no vuelve a aparecer: su día queda excluido de la serie
    (`recurrence_exdates`, el `EXDATE` de la madre). Lo mismo el día original de una ocurrencia que se
    mueve a otro día. Al completar la serie, un día que ya tiene instancia (aunque con otra hora) no se
    vuelve a generar.

### Reminders (propios)
- RF-C9. Presets: al momento, 10 min, 30 min, 1 h, 1 día antes; múltiples permitidos.
- RF-C10. Se programan como notificaciones locales (Expo Notifications) al crear/editar; se cancelan y reprograman al cambiar horario o eliminar la actividad. En web: fallback a banner in-app al abrir la app si el reminder venció (P5).

### Vistas (RF-C16, RF-C17)
- RF-C16. **Cinco vistas**: día, 3 días, semana, mes y agenda. Las de 3 días y agenda se
  toman de Google Calendar por motivos distintos: la de tres días vuelve usable la rejilla
  de horas en un teléfono, donde repartir 7 columnas en 390 px deja cada bloque ilegible; y
  la agenda hace legible un mes con pocas actividades, donde la rejilla se ve casi vacía y
  hay que recorrerla con la vista para hallar las tres cosas que sí hay. La agenda solo
  pinta los días con algo agendado, y comparte el rango del mes para que "anterior" y
  "siguiente" signifiquen lo mismo en todas las vistas.
- RF-C17. **La barra de vistas se configura.** Cinco no caben legibles en una pastilla, así
  que se muestran las que cada quien fije y el resto vive en su menú, donde se fijan y se
  quitan con un alfiler. El menú nunca desaparece: es lo que garantiza que ninguna vista
  quede inalcanzable por cómo esté configurada la pastilla, y por lo mismo no se puede
  dejar la pastilla sin ninguna vista. En pantallas angostas la pastilla se reduce a un
  botón con el nombre de la vista actual, que abre el mismo menú.

  **Criterio.** *Dado* que "3 días" no está en la pastilla, *cuando* la fijo desde el menú,
  *entonces* aparece en la pastilla en su lugar del orden —día, 3 días, semana, mes,
  agenda— y no al final.

### Filtros y estados
- RF-C11. Filtro por dimensión (chips con las 7) y por tema; combinables; afectan las 5 vistas.
  El filtro alcanza **todo lo que se pinta en el calendario**, incluidas las capas derivadas
  (entrenamientos sueltos de RF-F10 y cumpleaños de RF-A10): cada una lleva su dimensión, y
  dejarlas visibles al filtrar por otra contradice el criterio de aceptación de abajo. Los
  interruptores de Perfil son independientes: deciden si esa capa existe, no si pasa el filtro.
- RF-C18. **Solo pendientes de listas.** Interruptor en la hoja de filtros que esconde las
  actividades y deja en pantalla los pendientes de listas del día. No es un filtro más de la
  misma familia: los de dimensión y tema acotan *qué actividades* se ven, y este decide *si
  se ven actividades*, así que se aplica antes y no dentro de `applyFilters`.
- RF-C12. Estados de carga (skeleton), vacío ("No tienes actividades este día") y error con retry.

### Atajos (widgets) — propuesta del 14 oct 2026, falta aprobarla
Pedido de Areli: que en la pantalla principal (el calendario) la persona ponga atajos a lo que más usa, como
"seguir leyendo" el libro en curso.

- RF-C19 – RF-C21: **aprobadas por Areli el 21 dic 2026** (T353 – T356); los widgets se eligen con ella antes de T355.
- RF-C19. **Fila de atajos** arriba del calendario (debajo del encabezado y las personas): tarjetas chicas que
  se deslizan de lado. Se **personaliza** desde "Editar atajos": agregar de un catálogo, quitar y reordenar
  arrastrando; se puede **ocultar** toda la fila. Por defecto, vacía con una invitación ("Agrega atajos a lo que
  más usas") que se puede descartar. Es del dispositivo (como la vista elegida) y no tapa el mes: el grid se
  reparte el espacio que queda (RF-C1).
- RF-C20. **Catálogo inicial:**
  - **Seguir leyendo:** la portada del libro que se leyó más recientemente y no está terminado, con "p. 12 de 340"
    o el %; tocarla abre el lector donde se quedó. Sin libros en curso no se ofrece.
  - **Entrenar:** empieza el entrenamiento de hoy o uno vacío (spec 07).
  - **Una lista:** una lista elegida (spec 10) con sus pendientes de hoy y un "+" para agregar sin salir.
  - **Nueva actividad** a una hora o tema fijo (p. ej. "Leer 30 min", que crea la actividad de lectura).
  - **Tiempo leído hoy** (13b RF-BR13).
  Cada tarjeta respeta tema claro/oscuro y no trae color propio salvo el de su contenido (portada, dimensión).
- RF-C21. **Fuera de la app** (fases posteriores, requieren recompilar):
  - **Accesos del ícono** (mantener presionado el ícono de KAVI): Seguir leyendo, Nueva actividad, Entrenar — iOS
    y Android, con `expo-quick-actions` (módulo nativo, sin código nativo propio).
  - **Widget de la pantalla de inicio:** en iOS con `expo-widgets` (estable desde SDK 56; necesita la cuenta de
    Apple Developer, hoy bloqueada); en Android con `react-native-android-widget` (elegidos con Areli el 21 dic 2026;
    T355). Los tres primeros, cada uno en claro y oscuro según el teléfono:
    - **Hoy:** "Hoy · lun 21 dic" y lo que queda del día (las de todo el día y las que no han terminado), cada una
      con su hora y el color de su actividad. Tocar una la abre; tocar el resto abre el calendario.
    - **Seguir leyendo:** la portada, el título, "p. 120 de 340" (o el %) y su barrita del libro que se leyó más
      reciente sin terminar. Tocarlo abre el lector donde se quedó.
    - **Una lista:** la primera lista fijada (o, sin fijadas, la más reciente con pendientes), con hasta 6
      pendientes y "+n más". El círculo **palomea sin abrir la app**; el texto abre la lista.
    - Los widgets no consultan el servidor: la app deja una **foto** (hoy y mañana, el libro con su portada chica, la
      lista) cada vez que cambian sus datos, y el widget se repinta solo cada 30 min con la hora del momento. Si la
      foto es de otro día, dice "Abre KAVI para ver tu día". Lo palomeado sin red se sube al abrir la app.
    - Siguientes (segunda tanda, sin aprobar todavía): Tu semana en bienestar, Entrenar y Nobi.
- RF-C22. **Días festivos** (pedido de Areli del 21 dic 2026; T408). En Perfil → "El calendario muestra" hay dos
  interruptores: **"Días festivos de México"** (prendido por omisión) y **"Días festivos de EE. UU."** (apagado por
  omisión). Se guardan en el dispositivo, como "Cumpleaños".
  - Salen como actividades **de todo el día**, una capa calculada como los cumpleaños (no se guardan ni se editan;
    tocarlas lo dice). Llevan el icono de bandera y color neutro: no son de ninguna dimensión, así que un filtro de
    dimensión las esconde (RF-C11).
  - **México:** Año Nuevo, Día de la Constitución (1.er lunes de febrero), Día del Amor y la Amistad (14 feb), Día de la
    Bandera (24 feb), Natalicio de Benito Juárez (3.er lunes de marzo), Jueves y Viernes Santo, Día del Niño (30 abr),
    Día del Trabajo (1 may), Día de las Madres (10 may), Día del Padre (3.er domingo de junio), Día de la Independencia
    (16 sep), Transmisión del Poder Ejecutivo (1 oct, cada seis años desde 2024), Día de Muertos (2 nov), Revolución
    Mexicana (3.er lunes de noviembre), Día de la Virgen de Guadalupe (12 dic), Nochebuena, Navidad y Fin de Año.
  - **EE. UU.:** New Year's Day, Martin Luther King Jr. Day (3.er lunes de enero), Valentine's Day, Presidents' Day
    (3.er lunes de febrero), St. Patrick's Day, Easter, Mother's Day (2.º domingo de mayo), Memorial Day (último lunes
    de mayo), Father's Day, Juneteenth (19 jun), Independence Day (4 jul), Labor Day (1.er lunes de septiembre),
    Columbus Day (2.º lunes de octubre), Halloween, Veterans Day (11 nov), Thanksgiving (4.º jueves de noviembre),
    Christmas Eve, Christmas y New Year's Eve.
  - Los nombres van en el idioma de la app. Con los dos países, lo que comparten (Año Nuevo, 14 de febrero, Día del
    Padre, Nochebuena, Navidad, Fin de Año) sale una vez; lo de uno solo lleva "· México" o "· EE. UU.".
  - Criterio: *Dado* el calendario de febrero de 2027, *cuando* lo abro, *entonces* el lunes 1 dice "Día de la
    Constitución"; *cuando* prendo los de EE. UU., *entonces* el lunes 15 dice "Presidents' Day · EE. UU." y el 14 de
    febrero sale una sola vez.

## Reglas de negocio
- Actividades pueden traslaparse (sin validación de conflicto en V1; la coordinación se resuelve con disponibilidad en F4).
- `is_gym` se activa automáticamente si el tema seleccionado es "Gimnasio", y puede alternarse manualmente en el formulario.
- Zona horaria: se muestra todo en la zona del dispositivo; se guarda UTC.

## Criterios de aceptación
- Given actividades guardadas, When abro cualquier vista, Then las veo con su color/icono correcto en ≤ 3 s (P9).
- Given el formulario rápido, When escribo solo título y guardo, Then se crea con duración default de 1 h iniciando en la próxima media hora.
- Given una actividad recurrente semanal L-M-V, When la veo en el mes, Then aparecen instancias solo en esos días hasta el horizonte.
- Given que edito "solo esta ocurrencia", When guardo, Then las demás instancias no cambian.
- Given un reminder de 30 min, When llega la hora, Then recibo la notificación local con el título de la actividad (iOS y Android).
- Given filtro por dimensión "física", When lo aplico, Then solo veo actividades de esa dimensión en las 5 vistas.
- Given los entrenamientos visibles en el calendario, When filtro por una dimensión distinta de
  "física", Then dejan de verse, igual que las actividades que no pasan el filtro.

## UI
Ruta principal: `/(app)/calendar` (tab inicial). Header: mes/rango actual, selector de vista, botón filtros. FAB "+". Hoja de detalle como bottom sheet.

- RF-C14. **Visibilidad por actividad.** Al crear una actividad se elige quién ve su
  título, con tres opciones:

  | | Quién ve el título |
  |---|---|
  | **Normal** (por defecto) | Quienes tengan tu calendario «con detalles» |
  | **Algunos** | Solo las personas marcadas, y aun así con «con detalles» |
  | **Privada** | Nadie |

  En los tres casos el hueco **sigue apareciendo ocupado**: se protege el contenido,
  no la disponibilidad.

  En una serie, **cada fecha se ve igual que la serie**: la base copia la visibilidad
  (y, con «Algunos», la lista) a cada fecha que se genera, aunque la genere un APK
  viejo. Editar la actividad sustituye la lista por la que se marcó en el formulario;
  con otra opción queda vacía (`set_activity_viewers`, porque la dueña no puede leer
  las filas de la lista: solo la persona nombrada).

  La regla que las gobierna es que **solo restringen, nunca amplían**: el nivel dado a
  cada persona sobre el calendario es el techo. Marcar a alguien a quien compartes en
  modo «solo ocupación» no le enseña el título — lo contrario convertiría este ajuste
  en una forma de saltarse lo que decidiste para esa persona, y la interfaz lo avisa
  al marcarla.

  Se aplica en la base de datos y en dos sitios, no en uno: la RPC de disponibilidad
  no entrega el título, **y** la política de lectura no deja leer la fila. Solo con lo
  primero, una petición hecha a mano contra la tabla devolvería el título de una
  actividad privada. Una privada tampoco admite invitados, y un disparador lo rechaza
  además de la interfaz.

  **Criterio.** *Dado* un contacto con visibilidad «con detalles», *cuando* marco una
  actividad como privada, *entonces* esa persona ve el bloque como ocupado y sin
  título, mientras sigue viendo el título del resto de mis actividades.

- RF-C15. **Dónde abre la aplicación.** Con sesión iniciada abre siempre en el
  calendario, que es la pantalla principal del producto. La única excepción es la
  primera vez que se usa: ahí abre en Perfil, donde están el Nobi y el cumpleaños,
  porque un calendario vacío no dice qué hacer a continuación.

  La pestaña inicial se declara explícitamente: sin hacerlo, el enrutador elegía por
  su cuenta y la aplicación arrancaba en Compartido o en Perfil.
