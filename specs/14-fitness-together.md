# Spec 14 · Fitness Together: retos con tu pal

> **Aprobada (27 dic 2026)** con las decisiones de §11. Sale del documento de Areli "KAVI Fitness — Product Concept &
> Development Brief" (dic 2026). Esta spec cubre **solo lo básico** que Areli eligió para empezar: retos de dos,
> rachas juntos, Bingo, Medidor compartido, Misión del día, reacciones, empujoncitos y avisos. El diario visual,
> el álbum de stickers, los libros de Fitness en Library, los demás juegos y los grupos van en specs posteriores
> (§12). Amplía la spec 07; no la reemplaza.
>
> Principio del documento: **constancia antes que intensidad, ánimo antes que competencia, progreso personal antes
> que comparar números.** Nadie es castigado por descansar, enfermarse o faltar.

## 1. Qué es Together

Together es una sección **dentro de Fitness**, no un módulo aparte ni una red social. Sirve para que dos personas
—aunque vivan lejos y tengan niveles distintos— se animen a moverse. Su forma es la de un **menú del que cada
quien elige**: hay varios tipos de reto y de juego para que no se vuelva rutina, pero ninguno es obligatorio y
nada aparece todo junto en la misma pantalla (P2).

- **RF-TG1. Dónde vive.** Fitness → **Together**. Arriba, los retos activos (una tarjeta por reto); debajo, el
  botón "Nuevo reto" y la lista de retos terminados. El catálogo de tipos se abre al crear, agrupado en
  **Retos** y **Juegos**; los grupos "VS", "En equipo" y "Quests" del documento se llenan en specs posteriores.
- **RF-TG2. Pals = contactos.** Un pal es un contacto aceptado de la spec 06; no hay un segundo sistema de
  amistades. Para invitar a alguien a un reto se elige de los contactos. Si todavía no es contacto, el botón
  lleva a "Agregar contacto" (RF-S1) y luego de vuelta al reto.

## 2. Retos de dos (RF-TG3 – RF-TG8)

- **RF-TG3. Solo dos personas por ahora** (decisión de Areli del 27 dic 2026). Las tablas guardan participantes
  en filas aparte (`challenge_participants`), así que pasar a grupos no pide rehacerlas (§12).
- **RF-TG4. Crear un reto** en un máximo de cuatro pasos: tipo → pal → meta → fechas. Todo lo demás tiene un
  valor por omisión. Campos: nombre (se sugiere uno), tipo, modo, meta de cada quien, fecha de inicio y de fin
  (o "sin fin"), y si hay VS.
- **RF-TG5. Invitación.** El pal recibe la invitación en sus avisos (§6) y la acepta o la rechaza. Antes de
  aceptar ve todas las reglas del reto, incluida cualquier evidencia que pida (en esta versión ningún reto pide
  fotos). El reto empieza cuando ambos aceptaron; si la fecha de inicio ya pasó, empieza ese día.
- **RF-TG6. Modos.**
  - **Metas personales** (por omisión): cada quien tiene su propia meta dentro del mismo reto ("yo, 4 días por
    semana; mi prima, 3").
  - **Juntos:** los dos suman hacia una sola meta compartida (se ve como Medidor compartido, §4).
  - **VS (opcional, apagado por omisión):** gana quien cumple **el mayor porcentaje de su propia meta**, nunca
    quien hace más en números crudos. Se avisa al crear: "Se compara qué tanto cumplió cada quien su meta".
- **RF-TG7. Tipos de reto de esta versión** (todos se cuentan con lo que KAVI ya registra; ver §3):
  - **Días activos:** moverse X días por semana.
  - **Entrenos:** X entrenos por semana.
  - **Minutos activos:** X minutos por semana.
  - **Rep bank:** juntar repeticiones de ejercicios elegidos del catálogo (sentadillas, lagartijas…).
  - **Personalizado:** nombre y descripción propios, con cualquiera de las unidades anteriores.

  - **Pasos** y **Distancia** (T430): con Health Connect conectado, cuenta solo el total del día que mide tu teléfono
    (§11, decisión P-3).
- **RF-TG8. Salir, pausar, terminar.** Cualquiera de los dos puede pausar su participación (la racha juntos se
  congela, no se pierde) o salirse; el otro recibe un aviso. Quien lo creó puede terminarlo antes. **Terminar o
  salir nunca borra entrenos, registros ni logros**: el reto queda en "Terminados" con su resumen.

## 3. Cómo cuenta lo que haces (RF-TG9 – RF-TG13)

- **RF-TG9. Se registra una sola vez.** Un entreno de KAVI (spec 07) completado cuenta solo, en todos los retos
  activos donde aplique; nadie tiene que registrarlo dos veces.
- **RF-TG9a. Entrenos de otras apps (decisión P-3).** Con Health Connect conectado (spec 11, RF-H11), una sesión de
  ejercicio de otra app (una caminata o yoga de Samsung Health) cuenta sola como check-in, igual que un entreno de
  KAVI: tipo y minutos, sin título ni calorías. Si se traslapa al menos la mitad con un entreno de KAVI (RF-H6),
  cuenta solo el de KAVI. Como el de KAVI, solo admite nota; los minutos salen de la otra app. Se pone al día
  (hoy y ayer) al abrir KAVI, al volver a la app, al abrir Together y al terminar un entreno; si la sesión
  desaparece de la otra app o resulta ser un entreno de KAVI, su check-in se quita. Sin permiso de entrenamientos,
  o si Health Connect no responde, no se toca nada de lo que ya contó.
- **RF-TG10. "Me moví".** Para lo que no pasó por el Gym Tracker (una caminata, yoga, bailar), un botón en
  Together registra un movimiento a mano: tipo (de una lista corta con iconos), minutos y nota opcional. Es un
  registro válido, pero **nunca se presenta como verificado**.
- **RF-TG11. Lo que ve tu pal es un resumen, no tu entreno.** Los entrenos siguen siendo privados (spec 07,
  reglas de negocio). Al contar en un reto se crea un **check-in** (`challenge_checkins`) con lo mínimo: día,
  tipo, minutos, repeticiones si el reto las suma, y la nota si la persona la escribió. Tu pal ve el check-in;
  nunca tus series, pesos ni notas del entreno.
- **RF-TG12. Sin contar doble.** Un mismo entreno o movimiento cuenta **una vez por reto**, aunque cuente en
  varios retos a la vez.
- **RF-TG13. El día es el de cada quien.** El corte del día y de la semana sigue la zona horaria de cada
  participante (lunes a domingo, como la Racha de Hierro). Se puede registrar o corregir un check-in **hasta el
  día siguiente**; después, el día queda cerrado para el reto (el entreno sigue en el historial).

## 4. Rachas (RF-TG14 – RF-TG16)

- **RF-TG14. La racha juntos es por semanas.** Igual que la Racha de Hierro (RF-F58): la unidad es la semana,
  porque una racha diaria castiga el descanso. La **racha juntos** suma una semana cuando **los dos** cumplieron
  su meta de esa semana.
- **RF-TG15. No se pierde por un tropiezo.** La semana en curso nunca rompe: suma en cuanto los dos cumplen. Una
  semana pasada sin cumplir usa la **semana de gracia del mes** (una por mes, se usa sola y se avisa: "Usaron su
  semana de gracia"), y la racha sigue sin sumar esa semana. Si ese mes ya la usaron, la racha vuelve a cero,
  pero **lo logrado no se borra**: la mejor racha queda guardada. Las semanas con pausa se congelan (ni suman ni
  gastan gracia) y las semanas incompletas del principio o del final suman si cumplen y no rompen si no.
- **RF-TG16. Se calcula, no se guarda.** Como en el Gym Tracker, la racha y el progreso se calculan de los
  check-ins; solo se guardan las decisiones (pausas, gracia usada).

### Cómo se ve el avance (RF-TG32 – RF-TG39, aprobado por Areli el 28 dic 2026 a partir de sus imágenes)

La racha sigue siendo **por semanas, sin límite** (RF-TG14), pero los días se ven. Todo con el sistema de diseño de
KAVI (colores de persona, iconos, nada de lila), tomando ideas de sus imágenes de referencia, sin copiar ninguna app.

- **RF-TG32. La semana en círculos.** En el detalle del reto, una fila L M M J V S D de la semana en curso por cada
  quien: el día con registro va lleno en el color de la persona con palomita; hoy lleva anillo; los días que faltan
  van vacíos y los de pausa con guion. En la tarjeta del reto va la mía, pequeña. Es informativa: un día vacío no
  regaña a nadie.
- **RF-TG33. Racha · Total · Mejor.** Tres recuadros: la racha juntos en semanas, el **total de días que se movieron
  los dos** (días con registro de cada quien en el mismo día) y la mejor racha. En retos de una persona (el pal no ha
  aceptado) solo se ve lo propio.
- **RF-TG34. "Día 22 de 60".** En un reto con fecha de fin, cuántos días van y una barra de avance; sin fin, "Día 22".
  Al crear un reto, atajos de duración: 7, 30, 60, 90 días o sin fin (las fechas se siguen pudiendo elegir a mano).
- **RF-TG35. "Hoy ya cumpliste".** Si hoy ya hay un registro mío en el reto, el botón "Me moví" se vuelve una tarjeta
  "Hoy ya te moviste" con lo registrado; lo hecho a mano se puede deshacer ahí mismo (un entreno de KAVI no: se
  corrige en el Gym Tracker). Se puede seguir registrando más.
- **RF-TG36. Registros de cada quien.** Una lista con cada participante y cuántos registros lleva en el reto (y esta
  semana). En VS, una corona junto a quien va arriba por porcentaje de su meta (RF-TG6), nunca por números crudos.
- **RF-TG37. Esta semana en barras.** Una gráfica pequeña con los minutos de cada día de la semana, apilados con el
  color de cada quien, para ver de un vistazo cómo se movieron juntos.
- **RF-TG38. Resultados al terminar.** Un reto terminado abre con su resumen: días, días juntos, mejor racha, total de
  cada quien y, en VS, quién ganó y por cuánto, con un tono de celebración para los dos (nada de "perdiste").
- **RF-TG39. Tus rachas siempre a la vista.** Arriba de Together, una fila con cada pal (su avatar) y la racha que
  llevan juntos (la mayor entre sus retos activos), para verla sin entrar a cada reto; tocarla abre ese reto. Debajo,
  **"Actividad de tus pals"**: sus registros recientes de todos los retos, con la reacción a la mano (RF-TG23). Sin
  avisos de culpa: no se muestra "no ha hecho nada" ni "falló 3 días".

Fuera por ahora: puntos, niveles, insignias y tablas con desconocidos (piden un sistema propio; van a "Después").

## 5. Juegos de esta versión (RF-TG17 – RF-TG22)

### Bingo
- **RF-TG17. Tablero.** 3×3, 4×4 o 5×5 (por omisión 4×4 en teléfono). Cada casilla es una actividad de una lista
  segura y amable (caminar 20 min, estirar 10 min, probar un ejercicio nuevo, entrenar al aire libre, yoga,
  subir escaleras, descanso activo…). KAVI propone un tablero al azar y se pueden cambiar casillas antes de
  empezar. La casilla del centro de un tablero impar es libre.
- **RF-TG18. Tablero de cada quien o compartido.** Cada quien con el suyo (el pal ve su avance) o uno solo para
  los dos (cualquiera marca casillas). Se elige al crear.
- **RF-TG19. Marcar.** Una casilla se marca con un check-in de ese día (un entreno o un "Me moví"); se elige cuál
  lo respalda. Gana o termina al completar la condición elegida: línea, diagonal, cuatro esquinas o tablero
  lleno. En modo VS, gana quien la complete primero.

### Medidor compartido
- **RF-TG20.** Es la vista del modo **Juntos** (RF-TG6): una barra o recipiente que se llena con lo que suman los
  dos, con el aporte de cada quien en su color (el color de persona de RF-S15) y marcas al 25, 50, 75 y 100 %.

### Misión del día
- **RF-TG21.** Cada día el reto propone **una misión pequeña** (10 min de movimiento, estirar, una caminata
  corta), la misma para los dos, de una lista segura. Cumplirla es un check-in de ese día. Se puede cambiar por
  otra **una vez al día**. No hay castigo por no hacerla.
- **RF-TG22. Lista de actividades seguras.** Bingo y Misión del día salen de una sola fuente
  (`src/constants/together-activities.ts`), con nombre, icono, minutos sugeridos y textos en español e inglés
  (spec 12). Nada de ejercicios de riesgo ni de retos extremos.

## 6. Ánimo y avisos (RF-TG23 – RF-TG30)

- **RF-TG23. Reacciones.** A un check-in de tu pal le puedes dejar una reacción de una lista corta ("¡Bien!",
  "Orgullo", "¡Vamos!", chocar las manos). Una por persona por check-in; se puede cambiar.
- **RF-TG24. Empujoncitos.** Desde el reto, "Mandar ánimo" ofrece frases cortas ("¡Tú puedes!", "¿Un poco de
  movimiento hoy?", "¡Que no se nos caiga la racha!"). Máximo **3 al día** por persona y reto.
- **RF-TG25. Avisos dentro de la app** (en las tres plataformas). Una lista "Avisos" en Together, con número en
  la pestaña de Fitness. Avisos de esta versión: invitación a un reto, pal aceptó o salió, empujoncito,
  reacción, pal completó su meta de la semana, racha juntos (cada semana que sigue, con hitos; ver RF-TG29), bingo ganado, quedan 3 días del
  reto, reto terminado.
- **RF-TG26. Notificación en el teléfono (push).** Los mismos avisos llegan como notificación del teléfono en
  **Android**; en iOS cuando exista la cuenta de Apple Developer; en web se quedan en la lista (excepción que
  ya permite P5). Cada dispositivo registra su token (`push_tokens`, RLS por dueño) y el servidor (una Edge Function
  de Supabase) manda el aviso por el servicio de push de Expo.
- **RF-TG27. Quien envía es el servidor.** Los avisos se crean en el servidor (la base, ver §8) verificando que
  ambos estén en el reto, que el destinatario no lo haya silenciado y el tope de empujoncitos; las horas de
  silencio las aplica el push. El cliente nunca escribe avisos para otra persona.
- **RF-TG28. Control de cada quien.** En Fitness → ⚙ Ajustes → "Together": silenciar a un pal o un reto (sin
  salirse), apagar los empujoncitos, y **horas de silencio** (por omisión 22:00–08:00 en tu zona horaria).
  En horas de silencio el aviso se guarda en la lista, pero no suena.
- **RF-TG29. Avisos que dependen de la hora** los revisa una tarea programada del servidor (`pg_cron`, P-2) una
  vez por hora, respetando la zona y las horas de silencio de cada quien: `pg_cron` llama a la Edge Function
  `together-hourly`, que cuenta la racha con el mismo núcleo que la app (`supabase/functions/_shared/together-streak.ts`)
  y anota cada aviso en `together_notices_sent` (sin acceso desde la app) para no repetirlo. A quien está en horas
  de silencio el aviso le llega en la primera hora fuera de ellas. **No hay avisos de culpa** ("tu pal no ha
  hecho nada hoy"): el documento pide ánimo sin presión. Son:
  - **Quedan 3 días** de un reto con fecha de fin.
  - **Racha juntos (aprobado por Areli el 28 dic 2026):** cada semana que la racha sigue ("5 semanas en racha con
    Ana en “Moverse juntas”"), y con texto de hito al llegar a 4 semanas (un mes), 12 (tres meses), 26 (medio año) y 52 (un
    año), y a 10, 25, 50, 100, 200 y 365 **días juntos** (RF-TG33). Se avisa una vez por hito y por semana.
  - **Reto terminado** al pasar su fecha de fin (el reto se termina solo y abre con sus resultados, RF-TG38). El
    aviso no nombra a nadie: "“Moverse juntas” llegó a su fecha final. Mira cómo les fue".
- **RF-TG30. Textos** en `src/i18n/es` y `src/i18n/en`; el humor solo en `src/constants/gymrat.ts` y se apaga
  con "Modo serio" (spec 07 §8).

## 7. En el calendario (P1)

- **RF-TG31.** El calendario sigue siendo uno solo. Se agrega el filtro **"Retos"**: muestra mis check-ins y los
  de mis pals (en su color de persona) como puntos en el mes y como marcas en el día, y los días de inicio y fin
  de cada reto. Tocar un check-in abre su detalle con las reacciones. Apagado el filtro, el calendario se ve
  igual que hoy.

## 8. Datos (para desarrollo)

Tablas nuevas, todas con RLS en la misma migración (P4) y con su versión en el modo demo:

| Tabla | Qué guarda | Quién la ve |
|---|---|---|
| `challenges` | nombre, tipo, unidad, cadencia (por semana o total), modo, VS, meta compartida, ejercicios del Rep bank, fechas, juego (`bingo`, `mission` o ninguno; el Medidor es el modo Juntos), creador, estado | los participantes; lo edita y termina quien lo creó, y solo lo borra para cancelar una invitación que nadie aceptó |
| `challenge_participants` | reto, persona, meta propia, estado (invitada, activa, pausada, salió), fecha de unión | los participantes |
| `challenge_checkins` | reto, persona, día local, tipo, minutos, reps, nota, origen (`kavi`, `manual` o `route`) y `source_id` (el entreno, movimiento o ruta) | los participantes; solo el dueño escribe, y solo mientras está activo en un reto activo y el día sigue abierto |
| `challenge_pauses` | tramos en que alguien pausó (los escribe un trigger al pausar y seguir) | los participantes; nadie los escribe desde el cliente |
| `challenge_mission_swaps` | reto, día, quién cambió la Misión del día (una vez por reto y día; la misión sale de una fórmula con el reto y el día, no se guarda) | los participantes; cambia quien está activo con el día abierto, solo en retos con misión, y no se deshace |
| `bingo_boards` / `bingo_squares` | tablero (de una persona o el compartido, con la hora en que empezó); casilla, actividad, posición, check-in que la marcó, quién y cuándo. El tamaño, la condición y si es compartido son reglas del reto (`challenges.bingo_*`) | los participantes; mueve el tablero su dueña (o cualquiera de los dos si es compartido) mientras juega; las casillas se cambian solo antes de la primera marca; se marca con un check-in propio del reto y nadie pisa ni quita la marca del otro |
| `checkin_reactions` | check-in, persona, reacción | los participantes; reacciona quien sigue en el reto (activa o en pausa, reto activo) a lo del pal, no a lo propio |
| `challenge_nudges` | reto, quién manda, a quién, frase, hora (la pone la base) | solo quien lo mandó; se manda a un pal activo, máximo 3 al día por persona y reto (día en la zona de quien manda), y no se borra ni se cambia |
| `notifications` | destinatario, quien envía, tipo, objeto relacionado, leído, fecha | solo el destinatario; nadie la inserta desde el cliente |
| `push_tokens` | persona, token, plataforma, última vez visto | solo el dueño |
| `together_settings` | silencios, horas de silencio, empujoncitos sí/no | solo el dueño |

- `source_id` en el check-in es solo para no contar doble; **no es llave hacia `workouts`**: el pal sigue sin poder
  leer el entreno.
- La regla "una vez por reto" (RF-TG12) es un índice único `(challenge_id, source_id)`.
- La gracia mensual (RF-TG15) no se guarda: se calcula igual en cada teléfono (la primera semana fallida de cada mes
  la usa). Solo las pausas se guardan, porque no se pueden deducir de los check-ins.
- Reglas en la base: tope de dos (trigger después de insertar, para que la RLS rechace primero a quien no está),
  cambios de estado válidos (invitada → activa o rechazó; activa ⇄ pausada; activa o pausada → salió), reglas del reto
  fijas después de crearlo y un reto terminado no vuelve a empezar. Pruebas en `supabase/tests/together.sql`.
- Los check-ins de entrenos (RF-TG9) los arma el teléfono: al terminar una sesión y al abrir Together se comparan los
  entrenos terminados de hoy y ayer con sus check-ins y se crea, corrige o quita lo que haga falta (`lib/together/
  checkins.ts`). Un check-in de entreno solo admite nota: los minutos y las repeticiones salen de la sesión, así que se
  corrigen editando el entreno. Un "Me moví" usa el mismo `source_id` en todos los retos donde cuenta, y corregirlo o
  borrarlo lo cambia en todos. Un Rep bank sin ejercicios elegidos suma las repeticiones de todo el entreno (series
  hechas, sin calentamiento).
- "La hice" de la Misión del día es un check-in de hoy en los retos donde cuenta, con un `source_id` fijo por reto, día
  y persona: marcarla dos veces no cuenta doble y así se sabe si cada quien ya la hizo. Ya hecha, no se cambia.
- Bingo: quién ganó y cuándo se calcula con las horas de las marcas (la que cierra el primer grupo); si se borra el
  check-in que respaldaba una casilla, la casilla se desmarca sola. En VS solo compiten tableros de cada quien.
- Los avisos dentro de la app los crea la base (T420): triggers `security definer` sobre lo que ya pasó (invitación,
  aceptar, salir, terminar, el check-in que cruza la meta semanal, la marca que completa un Bingo) llaman a
  `together_notify()`, que no avisa a quien lo provocó, solo a quien sigue en el reto, y respeta los silencios (la
  invitación siempre llega). Nadie, ni el cliente, puede llamar a esa función ni insertar en `notifications`; del aviso
  propio solo se cambia `read_at`. Así no hace falta la llave de servicio para los avisos. En un Bingo compartido el
  aviso llega a los dos. Las reacciones avisan una vez por persona y check-in (cambiarla solo actualiza el aviso) y cada
  empujoncito avisa con su frase, salvo que el pal haya apagado los empujoncitos (T421).
- El push (T422) y la tarea programada (T423) viven **en Supabase** (decisión de la §11): al nacer un aviso, un trigger
  llama con `pg_net` a la Edge Function `together-push`, que lo manda por el servicio de push de Expo con la llave de
  servicio que Supabase le pone (nunca sale de ahí). La función solo recibe el id del aviso; lo manda si es reciente,
  no salió antes (`pushed_at`) y no es hora de silencio de quien lo recibe (las horas de silencio deciden si suena,
  no si se guarda). Los textos del push repiten los de la lista y una prueba cuida que digan lo mismo. `push_tokens`
  se escribe solo por `register_push_token` (el teléfono que cambia de cuenta pasa a la nueva; 10 por persona) y se
  borra al cerrar sesión. `google-services.json` no va en git: `app.config.ts` lo toma de la raíz o de la variable de
  archivo `GOOGLE_SERVICES_JSON` en EAS.

## 9. Criterios de aceptación

- *Dado* que Ana es mi contacto, *cuando* creo un reto "Días activos, 3 por semana" con ella, *entonces* le llega
  la invitación con las reglas y el reto empieza cuando acepta.
- *Dado* un reto activo de entrenos, *cuando* termino una sesión en el Gym Tracker, *entonces* cuenta en el reto
  sin registrar nada más, y Ana ve "1 entreno · 50 min", pero no mis series ni pesos.
- *Dado* que el mismo entreno cuenta en dos retos, *cuando* veo cada reto, *entonces* suma una vez en cada uno.
- *Dado* que yo cumplí la semana y Ana no, *cuando* empieza la siguiente semana, *entonces* la racha juntos usa la
  gracia del mes (con aviso) y no vuelve a cero; *y si* ya la usamos ese mes, vuelve a cero, pero la mejor racha
  sigue guardada.
- *Dado* un VS donde mi meta es 4 días y la de Ana 2, *cuando* yo hago 3 y ella 2, *entonces* Ana va arriba
  (100 % contra 75 %).
- *Dado* un bingo 4×4 compartido, *cuando* entre los dos completamos una línea, *entonces* el bingo se marca
  ganado y a los dos nos llega el aviso.
- *Dado* que ya mandé 3 empujoncitos hoy, *cuando* intento otro, *entonces* el botón explica que ya no se puede
  hoy, y el servidor también lo rechaza.
- *Dado* que Ana tiene horas de silencio de 22:00 a 08:00, *cuando* le reacciono a las 23:00, *entonces* el aviso
  aparece en su lista, pero su teléfono no suena.
- *Dado* que estoy en web, *cuando* Ana me manda ánimo, *entonces* lo veo en Avisos con número en Fitness.
- *Dado* que salgo de un reto, *cuando* abro mi historial, *entonces* mis entrenos y check-ins siguen ahí.
- *Dado* una persona que no está en el reto, *cuando* consulta sus check-ins directamente, *entonces* no recibe
  ninguna fila.

## 10. Enmiendas que pide

- **P8.** Agregar al alcance V2 *Fitness Together* (esta spec) y el *GPS* (spec 15).
- **Spec 01, fuera de alcance.** Quitar "Notificaciones push remotas vía servidor": entran para los avisos de
  Together. Los reminders del calendario siguen siendo locales.
- **Backlog de `tasks.md`.** Quitar "push remoto".

## 11. Decisiones

- **Aprobadas por Areli (27 dic 2026):** empezar por lo básico y crecer poco a poco · retos de solo 2, con las
  tablas listas para grupos · primeros juegos: Bingo, Medidor compartido y Misión del día · el catálogo es un
  menú para elegir, no todo a la vez.
- **P-1 (aprobada por Areli el 27 dic 2026; sustituida por P-3 el 28 dic). Pasos y distancia en los retos.** Hoy los pasos se leen del teléfono
  y, por la decisión S4 de la spec 11, **nunca salen de él** (la app lo promete en pantalla). Un reto de pasos
  necesita que el total del día llegue a tu pal, así que se sube al servidor **solo el número total del día**,
  solo de quien está en un reto de pasos, y solo después de una pregunta clara la primera vez: "Para este reto,
  tu pal verá cuántos pasos diste cada día. ¿Va?". Si dice que no, no entra a ese reto; nada más cambia. Es una
  excepción acotada a S4 que se anota en la spec 11. Los retos de pasos llegan **después** de lo básico.
- **P-3 (aprobada por Areli el 28 dic 2026; sustituye a P-1). Health Connect cuenta solo en tus retos.** "Si el
  usuario ya tiene Health Connect, debería contar directamente para sus retos de Together cuando aplique". El permiso
  se da **una sola vez, al conectar Health Connect**, porque Together es parte de Fitness: la tarjeta de conexión dice
  que los totales del día y los entrenos de otras apps cuentan en tus retos y que tu pal ve el resumen (spec 11,
  decisión S8). Ya no hay pregunta por reto.
- **P-2 (aprobada por Areli el 27 dic 2026). Push y tarea programada dentro de Supabase, no en Vercel.** El plan
  gratis de Vercel solo corre tareas programadas una vez al día (RF-TG29 pide cada hora) y mandar el push desde
  Vercel pedía copiar la llave de servicio a Vercel. En Supabase la Edge Function ya trae su llave y `pg_cron` corre
  cada hora, sin costo.

## 12. Después (otras specs)

Grupos de más de dos · invitación por enlace · Diario visual del día y libros de Fitness en Library (spec 14a) ·
Álbum de stickers que se ganan (spec 14b) · más juegos (Spin the Wheel, Pasaporte, Quests, Aventura virtual,
Rompecabezas…) · VS de pasos · comentarios.
