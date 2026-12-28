# tasks.md — KAVI V1

Fuente de verdad del avance. Reglas: trabajar en orden, respetar dependencias, marcar `[x]` al completar, commit `[Txxx] …`. Cada tarea referencia su spec (RF/NFR) — sus criterios de aceptación definen el "done".

**Decisión de orden (1-sep-2026):** el frontend completo se construye primero sobre el **modo demo** (backend en memoria, `services/demo/*`, ver CLAUDE.md). Toda la integración real (migraciones, RLS, tipos generados, implementaciones `services/supabase/*`, pruebas con backend) se concentra en la **Fase 8**, al final. Cada contrato nuevo en `services/contracts.ts` se implementa en demo de inmediato y en Supabase en la Fase 8.

## Fase 0 — Setup (Sprint 1)
- [x] T000 Skills de proyecto `kavi-dev` y `kavi-design` (síntesis de vercel-react-native-skills, ui-ux-pro-max y frontend-design) enlazadas como regla en CLAUDE.md; paquete SDD (specs, plan, tasks) en el repo.
- [x] T001 Crear proyecto Expo SDK 57 con TypeScript strict y Expo Router. (plan §1)
- [x] T002 Estructura de carpetas de plan §2 (app/, src/, supabase/). Dep: T001
- [x] T003 Instalar dependencias con `npx expo install`: supabase-js, tanstack-query, zustand, date-fns(-tz), expo-notifications, expo-secure-store, lucide-react-native, react-hook-form, zod. Dep: T001
- [x] T004 Cliente Supabase en `src/lib/supabase.ts` con adapter SecureStore (nativo) y default (web); `.env` + `.env.example`; `.gitignore`. (NFR-5, NFR-7) Dep: T003
- [x] T005 Inicializar Supabase CLI y carpeta `supabase/migrations/`. Dep: T001
- [x] T006 Providers raíz en `app/_layout.tsx`: QueryClient + AuthProvider (esqueleto). Dep: T002
- [x] T007 Script de verificación: `npx tsc --noEmit` documentado en CLAUDE.md/README. Dep: T001

## Fase 1 — Auth (UI sobre modo demo) — spec 03
- [x] T010 Migración: tabla `profiles` + RLS + trigger `handle_new_user`. (02 §1) Dep: T005
- [x] T011 `services/auth.ts`: signUp (con username), signIn, signOut, resetPassword, getSession. Dep: T004, T010
- [x] T012 AuthProvider real: sesión persistente, auto-refresh, estado de carga. (RF-A4) Dep: T011
- [x] T013 Rutas `(auth)`: login, register, forgot-password con react-hook-form+zod y errores en español. (RF-A1, RF-A3, RF-A7) Dep: T012
- [x] T014 Guard de rutas: redirect por sesión entre `(auth)` y `(app)`. (RF-A5) Dep: T012
- [x] T015 Tabs `(app)/_layout.tsx`: Calendario, Compartido, Fitness, Perfil (pantallas placeholder). Dep: T014
- [x] T016 Pantalla Perfil: ver/editar display_name y username, cerrar sesión. (RF-A6) Dep: T015
- [x] T018 Modo demo sin backend (`EXPO_PUBLIC_DEMO_MODE`, datos en memoria en `services/demo/`) y carga perezosa de módulos nativos. Fachadas `services/*.ts` sobre `services/backend.ts`.

### Continuar con Google (RF-A14, pedido de Areli del 20 dic 2026)
- [x] T399 Migración: `handle_new_user` con nombre de Google (`full_name`/`name`) y usuario libre derivado del correo
  cuando no viene en los metadatos (mismas reglas que `lib/username.ts`). Probado en PGlite. (RF-A14, RF-A2) Dep: T010
  **Hecho (21 dic 2026):** `20261220100000_google_sign_in_profiles.sql` (aplicada): `username_from_email` (sin
  permiso para `anon`/`authenticated`, solo la usa el trigger) y el nombre de `full_name`/`name`. En PGlite: alta por
  pasos igual, Google → `maria_perez`, repetidos → `maria_perez2`/`3`, correo corto → `jousuario`, agotados → `user_…`.
- [x] T400 "Continuar con Google" en login y en el primer paso del alta: servicio `googleAvailable` (lee
  `/auth/v1/settings`) y `signInWithGoogle` (web: redirección; teléfono: `expo-web-browser` + `kavi://auth/callback`
  y `setSession`), demo incluido; botón con la marca de Google solo si está activado. (RF-A14) Dep: T399
  **Hecho (21 dic 2026):** `components/account/google-sign-in.tsx` (línea "o" + botón con la "G", colores en
  `constants/brands.ts`), ruta `auth/callback` que regresa al inicio. En el demo, Google entra con
  `demo.google@gmail.com` y pasa a "Antes de empezar". Pruebas del botón, del servicio (web, teléfono, cancelar) y del
  demo. Falta que Areli cree el cliente OAuth en Google Cloud y lo active en Supabase: hasta entonces el botón no sale.
- [x] T401 Cuentas sin contraseña: eliminar la cuenta con código al correo (`sendDeleteCode`,
  `deleteAccountWithCode`), aviso en "Cambiar contraseña" y la página `/eliminar-cuenta` lo menciona. (RF-A14, RF-A12)
  Dep: T400
  **Hecho (21 dic 2026):** la hoja de eliminar elige sola la forma (`useHasPassword`: identidad `email` en
  `app_metadata.providers`) y deja cambiar entre contraseña y código (`CodeInput`); "Cambiar contraseña" en Perfil
  explica cómo crear una con "Olvidé mi contraseña"; el paso 3 de `/eliminar-cuenta` menciona el código.

## Fase 2 — Calendario núcleo (UI, modo demo) — spec 04
- [x] T039 Base del calendario: `lib/dates.ts` (rangos mes/semana/día, formatos es-MX, próxima media hora), `lib/storage.ts` (persistencia clave-valor multiplataforma), store Zustand (vista, fecha, filtros) y set de iconos curado `constants/icons.ts` + componente `Icon`. Dep: T018
- [x] T040 `services/activities.ts`: CRUD + query por rango (contrato + demo). Dep: T039
- [x] T041 `hooks/useActivitiesRange` con TanStack Query (cache por rango) + prefetch de rangos adyacentes. (NFR-1, NFR-2) Dep: T040
- [x] T042 Vista mensual: grid, puntos de color, tocar día→vista diaria. (RF-C1) Dep: T041
- [x] T043 Vista diaria: timeline con bloques posicionados. (RF-C3) Dep: T041
- [x] T044 Vista semanal: 7 columnas con bloques. (RF-C2) Dep: T043
- [x] T045 Navegación de fechas + botón Hoy + selector de vista persistente. (RF-C4) Dep: T042–T044
- [x] T046 Formulario de actividad (crear/editar): título, fecha, horas, todo-el-día, descripción; default 1 h. (RF-C5) Dep: T040
- [x] T047 Crear desde slot vacío con hora pre-llenada. (RF-C6) Dep: T043, T046
- [x] T048 Hoja de detalle: editar, eliminar (con confirmación/undo). (RF-C7 parcial, NFR-12) Dep: T046
- [x] T049 Estados carga/vacío/error en las 3 vistas. (RF-C12, NFR-11) Dep: T042–T044
- [x] T050 ✅ HITO: CRUD completo visible en 3 vistas en modo demo (web verificado con capturas; móvil por confirmar en build nativo del desarrollador). Dep: T045–T049

## Fase 3 — Temas, filtros y recurrencia (UI, modo demo) — spec 05 + RF-C8
- [x] T060 `constants/dimensions.ts` + `constants/themes.ts` (seed sistema) + `services/themes.ts` CRUD (contrato + demo). Dep: T039
- [x] T061 ThemePicker agrupado por dimensión con búsqueda. (RF-T1) Dep: T060
- [x] T062 Integrar picker al formulario: auto-asigna dimensión/color/icono e `is_gym` si tema Gimnasio. (RF-T1, regla 04) Dep: T061, T046
- [x] T063 CRUD de temas propios (paleta 12 colores, ~30 iconos); protección de temas sistema. (RF-T2, RF-T3) Dep: T061
- [x] T064 Eliminar tema propio: copia de estilo + set null verificado en demo. (RF-T6) Dep: T063
- [x] T065 Filtros por dimensión/tema (chips) aplicados a las 3 vistas. (RF-C11) Dep: T062
- [x] T066 Recurrencia en formulario: diaria/semanal(días)/mensual + fin. (RF-C8) Dep: T046
- [x] T067 `lib/recurrence.ts` (RRULE simplificada) + materialización de instancias a 90 días en demo; extensión de horizonte al abrir app. (plan §4) Dep: T066
- [x] T068 Editar/eliminar "solo esta" vs "toda la serie". (RF-C8) Dep: T067
- [x] T069 ✅ HITO: calendario personalizable con temas, filtros y recurrencia en modo demo. Dep: T062–T068

## Fase 4 — Reminders propios — RF-C9/C10
- [x] T070 `lib/notifications.ts`: permisos, programar/cancelar, `syncNotifications()` idempotente; expo-notifications cargado perezosamente; no-op en web. (plan §3.4) Dep: T039
- [x] T071 `services/reminders.ts` (contrato + demo) + UI de reminders en formulario/detalle (presets, múltiples). (RF-C9) Dep: T046, T070
- [x] T072 Reprogramación al editar horario/eliminar actividad; sync al login y foreground. (RF-C10) Dep: T071
- [x] T073 Fallback web: banner in-app de reminders vencidos. (RF-C10, NFR-10) Dep: T071
- [ ] T074 ✅ HITO: notificación local llega en iOS y Android con el título correcto (requiere build nativo recompilado). Dep: T072
  **Android ✓ (5 oct 2026, emulador Pixel 8 Pro, build de desarrollo en demo):** actividad "Prueba T074" a las
  10:38 con recordatorio "Al momento" → llega "Prueba T074 · Empieza a las 10:38" con la app en segundo plano;
  "Cerrada T074" a las 10:42 → llega igual con el proceso detenido (`am kill`). **Falta iOS** (cuenta de Apple
  Developer). Dos observaciones, sin cambiar nada todavía: (1) llegan entre 50 y 90 s tarde porque Android usa
  alarmas inexactas; para que sean puntuales haría falta `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM`, que Google
  Play permite a apps de calendario. (2) Van por el canal genérico de Expo (`expo_notifications_fallback…`), que
  en Ajustes de Android sale como "Miscellaneous"; un canal propio "Recordatorios" se vería mejor.
- [x] T153 Reactivar `expo-notifications` con la versión del SDK 57 (~57.0.20). La incompatibilidad era de versión, no de implementación: la instalada era para SDK 53.
- [x] T155 Los entrenamientos sueltos se pintan en el calendario como capa derivada, con interruptor en Perfil (RF-F10, spec actualizada). Se derivan en vez de crear actividades: alcanza tambien a los ya registrados y se puede ocultar sin borrar nada.
- [x] T160 Fecha escrita en lugar de navegada (cumpleanos y fin de recurrencia): el calendario mensual exige tantos toques como meses de distancia.
- [x] T161 Actividades privadas: los contactos ven el hueco ocupado pero nunca el titulo, sea cual sea su nivel de visibilidad (RF-C14). La regla vive en la RPC, no en el cliente.
- [x] T165 Confirmacion de asistencia con tres respuestas —voy, tal vez, no voy— y lista de invitados agrupada por respuesta (RF-S19).
- [x] T166 La app abre siempre en el calendario, salvo la primera vez que se usa (RF-C15).
- [x] T167 Modo claro elegible desde Perfil → Presentación (Sistema / Claro / Oscuro). La preferencia es del dispositivo y se guarda con las demás de presentación; sin elección se queda en oscuro, igual que antes. `app.json` pasa a `userInterfaceStyle: "automatic"` y el autofill del navegador sigue el tema mediante un atributo del documento, que es lo único que no se puede pintar desde React Native Web. El splash queda fijo en oscuro a propósito. (NFR-18)
- [x] T168 Juego claro de los veinte Nobis: el fondo va pintado dentro del PNG y no es transparente, así que el avatar sobre el esquema equivocado se veía como un recuadro de otro color dentro del círculo. Cada color pasa a tener dos imágenes indexadas por esquema y quien las pinta —avatar y selector de Perfil— elige por `useResolvedScheme()`. Lo que se guarda en el perfil sigue siendo el identificador del color, así que la versión la decide el esquema de quien mira, no el de quien eligió. Además, la mascota entra por fin en las specs (RF-A11), que hasta ahora no la recogían. (RF-A11, NFR-18)
- [x] T170 El modo claro no llegaba a aplicarse en el móvil: `hydrate()` leía las preferencias del disco y, cuando volvía, aplicaba lo guardado **encima** de lo que se acababa de elegir. En web no se veía porque `localStorage` contesta en el mismo tick; en un teléfono AsyncStorage tarda y da tiempo a tocar el ajuste, que se deshacía solo. Ahora `hydrate` no pisa lo elegido en la sesión. Además, las piezas nativas —barra de pestañas, teclado, hojas del sistema— seguían al esquema del sistema operativo y no a la preferencia: se alinean con `Appearance.setColorScheme`, y los iconos de la barra dejan de ir fijos en blanco. (NFR-18)
- [x] T171 El cumpleaños salía con icono de etiqueta: pedía `cake` y ese nombre no estaba en el catálogo, así que `ThemeIcon` caía a su icono genérico sin avisar. Se añade el pastel y los nombres que la app genera sola quedan fijados por prueba, que es lo que faltaba para que el fallo no fuera silencioso. (RF-A10, RF-T2)
- [x] T172 Los temas del sistema se pueden personalizar —nombre, dimensión, color e icono— y restablecer desde un botón con confirmación. Su fila es global y la comparten todas las cuentas, así que editarla en sitio le cambiaría el tema a todo el mundo: la personalización vive en `theme_overrides`, una fila por persona y tema, y la lista se compone al leer. Restablecer borra solo esas filas, así que no puede alcanzar a los temas propios. (RF-T3)
- [x] T173 Paleta de personas de 8 a 20 colores, uno por cada Nobi y con su mismo identificador: con ocho, del noveno contacto en adelante se repetían y dos personas compartían color justo en la vista que existe para distinguirlas. Por omisión cada quien sale del color de su Nobi, y el propio también se elige (antes era azul fijo). Los tonos se calcularon para cumplir ≥ 3:1 sobre los dos fondos —la apariencia se puede cambiar— y el orden alterna matices, porque es el que se reparte. Hay pruebas que miden contraste y que ningún par se confunda, para que nadie los retoque a ojo. (RF-S15, NFR-18)
- [x] T174 El tema se reparte por contexto en vez de resolverlo cada componente. Con una suscripción por componente basta con que uno no se vuelva a renderizar para que se quede pintado con el tema anterior, y la pantalla queda a medias. Ahora el esquema se calcula una vez en la raíz y baja por contexto, que atraviesa memoización y contenedores nativos. (NFR-18)
- [x] T175 La pastilla de la pestaña activa en Android quedaba negra sobre negro: no se le pasaba `indicatorColor`, así que la elegía Material 3 por su cuenta y el icono desaparecía al tocar. Va en `surfaceAlt`, que contrasta en los dos esquemas. (NFR-18)
- [x] T176 Las personalizaciones de tema no pueden tumbar la lista de temas: la consulta a `theme_overrides` iba con `unwrap` y una base sin la migración aplicada dejaba la pantalla en «algo salió mal». Los temas hacen funcionar al calendario y las personalizaciones son un extra. (RF-T3, NFR-17)
- [x] T177 Triaje del escaneo de ZAP: los seis hallazgos que quedan están revisados uno a uno en `.zap/reglas.tsv`, cada uno con el motivo escrito por el que se acepta —silenciar un aviso sin dejar constancia del porqué es indistinguible de esconderlo—. La CSP `style-src unsafe-inline` se queda en `WARN` y no en `IGNORE` a propósito: es el único con contenido real, es estructural mientras la web se genere con Expo, y así sigue saliendo en cada informe. 18 → 12 → 6 hallazgos, 0 de riesgo alto. (NFR-3)
- [x] T178 Informe de cierre regenerado con las cifras finales (143 commits, 147/150 tareas, 1 564 pruebas, 84 % de cobertura, 12 505 líneas analizadas) y con la lección nueva «medir antes que deducir». Las cifras salen de Jest, de la API de SonarQube y de tasks.md, así que son reproducibles.
- [x] T179 Presentación individual del reto y guion de voz en off, cubriendo los seis bloques de la rúbrica con la evidencia visual capturada del proyecto real. El guion incluye un anexo con las cinco preguntas más probables, porque la rúbrica da 15 puntos por responder con seguridad.
- [x] T180 Presentación rediseñada: 23 diapositivas ligeras en vez de 13 densas, para que no se quede una sola en pantalla mientras se habla. Toma el lenguaje visual de la referencia —formas orgánicas en las esquinas con línea de acento, tarjetas redondeadas, alternancia claro/oscuro— con la identidad de KAVI: wordmark en Moirai One rasterizado, los siete puntos de dimensión como motivo y Nobis recortados en círculo. Los entregables pasan a `kaviland/` y los generadores quedan versionados en `reports/presentacion/`. (NFR-19)
- [x] T181 Presentación con más evidencia de producto y tipografía propia: se añaden dos diapositivas de recorrido —crear actividad con su visibilidad, gimnasio y temas— y una de paridad entre plataformas con móvil y navegador en modo claro. La tipografía deja de ser Calibri en todo: Century Gothic para títulos y cifras, de la misma familia visual que el wordmark, y Corbel para leer. Ambas vienen con Office, así que no dependen de instalar nada. 25 diapositivas. (NFR-19)
- [x] T182 Guion sincronizado con la presentación: una acotación por diapositiva y, debajo, solo lo que se dice con esa en pantalla. Antes varias acotaciones agrupaban dos diapositivas y el texto quedaba cruzado —la frase de la 2 se leía todavía en la portada, y lo de las dimensiones bajo la acotación de la 2—, que es justo lo que confunde al leer en voz alta. Verificado: las 25 aparecen una sola vez y en orden.
- [x] T183 El recorrido del producto pasa de una diapositiva con tres miniaturas ilegibles a cuatro con la captura grande: el calendario, crear una actividad —con los tres niveles de visibilidad, que es lo distintivo—, el registro de gimnasio y la paridad entre plataformas. La captura de Fitness se sustituye por el detalle de un entrenamiento, que sí tiene contenido. 26 diapositivas y el guion renumerado.
- [x] T184 Presentación repartida en 37 diapositivas: ninguna nota pasa de 70 palabras, para que ninguna pantalla se quede fija mientras se habla más de medio minuto. Catorce diapositivas tenían más de 60 palabras y tres pasaban de 130. El texto hablado vive ahora en las notas del propio PowerPoint, así que el guion en .docx deja de existir como pieza aparte. Tono formal y menos técnico, pensado para un público que ya ha visto varios proyectos seguidos.
- [x] T185 Renderizado de la presentación sin depender de PowerPoint, que dejó de responder a la automatización y dejó la revisión visual a ciegas dos veces. Se instala LibreOffice y queda `revisar.sh`. Limitación documentada: sustituye las fuentes por una serif, así que sirve para composición pero no para tipografía.
- [x] T186 Presentación en lenguaje llano: fuera JWT, SQL, XSS, CSP, SDK, lint, pipeline, deuda técnica, políticas a nivel de fila y consultas parametrizadas, explicados por lo que hacen en vez de por su nombre. Solo quedan «OWASP ZAP» y «SonarQube», que la rúbrica pide citar. La lección sobre las cifras falsas del panel de calidad se sustituye por la compilación que salió conectada a los datos de práctica: un caso que sí se vivió y se puede defender si preguntan.
- [x] T169 CI sobre Node 24 y runner fijado en `ubuntu-24.04`: Node 20 quedó deprecado en los runners y `ubuntu-latest` migra a Ubuntu 26 el 19 de octubre de 2026. De paso, la cobertura del código nuevo vuelve sobre el 80 % que exige el quality gate: `lib/notifications.ts` no tenía ninguna prueba y era el agujero grande (43 de 124 líneas nuevas sin cubrir), y `app/index.tsx` decidía la primera pantalla sin nada que lo fijara. El generador del informe de pruebas dejaba caer en silencio los archivos que no tenía clasificados —diez— y llevaba las cifras de portada escritas a mano; ahora salen del resultado de Jest y un archivo sin clasificar detiene la generación. (NFR-4, NFR-14)
- [x] T163 Visibilidad por actividad con tres estados —normal, solo algunos, privada— y lista de quien puede ver el detalle (RF-C14). Solo restringe: el nivel del calendario es el techo, y la interfaz avisa cuando marcar a alguien no va a servir. Arreglo del 28 dic 2026: editar cualquier actividad (una fecha o la serie) fallaba con "Algo salió mal" porque el formulario manda `viewerIds` y el servicio la pasaba al update como si fuera columna; ahora va aparte y se sustituye con la RPC `set_activity_viewers`. Además las fechas de una serie heredan en la base la visibilidad y la lista de la madre (una serie privada dejaba ver sus fechas), y se corrigieron las que ya existían.
- [x] T164 Cerrado el hueco de la politica de lectura: una peticion a mano contra `activities` devolvia el titulo de una actividad privada aunque la RPC no lo entregara.
- [x] T158 Cumpleanos en el perfil y en el calendario, propio y de los contactos aceptados, con icono de pastel e interruptor (RF-A10). Migracion 20260923100000.
- [x] T159 El calendario reabre en mensual al volver a su pestana (RF-C1). Se escucha tabPress y no el foco, para no sacar de la vista semanal al cerrar una actividad.
- [x] T156 Recordatorio con antelacion libre, ademas de los cinco presets (RF-C9). El texto "agregalos desde Editar" pasa a boton que abre el formulario y se desplaza a la seccion.
- [x] T157 Avatares Nobi: diez colores de la mascota elegibles desde Perfil. Se guardan en el perfil, no en el dispositivo, para que los contactos vean el mismo avatar.
- [x] T154 Avisos de solicitudes de contacto e invitaciones a actividades (RF-S17). Se detectan comparando lo que refresca Realtime, no leyendo el evento, para que los datos sigan pasando por la capa de servicios. Solo llegan con la app en ejecución; el push con la app cerrada queda en el plan de mejora.

## Fase 5 — Compartido (UI, modo demo) — spec 06
- [x] T080 `services/connections.ts` (contrato + demo con varias cuentas seed) + pantalla Contactos: búsqueda, solicitar, aceptar, eliminar. (RF-S1–S3) Dep: T039
- [x] T081 `services/shares.ts` + Compartir actividad desde detalle → shares pending. (RF-S4) Dep: T080, T048
- [x] T082 Invitaciones: badge en tab, aceptar/rechazar; estilo distintivo en calendario del invitado. (RF-S5) Dep: T081
- [x] T083 Solo-lectura para invitados + salirse del share. (RF-S6) Dep: T082
- [x] T084 Compartir calendario por contacto con visibilidad busy/details + revocar. (RF-S7) Dep: T080
- [x] T085 Vista Disponibilidad (`services/availability.ts`, multi-contacto). (RF-S8) Dep: T084
- [x] T086 "Encontrar horario": huecos comunes → pre-llenar formulario. (RF-S9) Dep: T085
- [x] T087 Suscripción a cambios (demo: emisor en memoria; Supabase Realtime en Fase 8) e invalidación de cache. (RF-S14) Dep: T082
- [x] T088 Reminders compartidos: herencia al aceptar, sync de cambios, silenciar individual, texto "Compartida por…". (RF-S10–S13) Dep: T087, T072
- [x] T089 ✅ HITO: criterios de spec 06 recorridos en modo demo cambiando entre cuentas seed. Dep: T083–T088

## Fase 6 — Fitness (UI, modo demo) — spec 07
- [x] T090 `services/workouts.ts` (contrato + demo). Dep: T039
- [x] T091 Botón "Registrar/Ver entrenamiento" en detalle si is_gym; relación 1:1. (RF-F1) Dep: T090, T062
- [x] T092 Pantalla de entrenamiento: encabezado + tarjetas de ejercicio con campos abiertos; guardado incremental. (RF-F3–F5) Dep: T091
- [x] T093 Autocompletado de nombres usados antes. (RF-F4) Dep: T092
- [x] T094 Eliminar ejercicio con undo. (RF-F6) Dep: T092
- [x] T095 Historial + detalle lectura + editar + entrenamiento libre. (RF-F2, RF-F7) Dep: T092
- [x] T096 Duplicar workout en actividad futura o libre. (RF-F8, HU-F4) Dep: T095
- [x] T097 Privacidad en UI: invitados no ven el botón ni el contenido del entrenamiento. (regla 07) Dep: T091
- [x] T098 ✅ HITO: flujo calendario→entrenamiento→historial completo en modo demo. Dep: T092–T097

## Fase 7 — NFR y pulido del frontend — spec 08
- [ ] T100 Matriz de pruebas por feature en iOS/Android/web en modo demo; corregir hallazgos. (NFR-8) — web verificado con capturas en cada fase; iOS/Android pendientes de build nativo del desarrollador.
- [x] T102 Revisión de estados carga/vacío/error en todas las pantallas. (NFR-11)
- [x] T103 Web responsive del calendario (semana completa ≥ 1024 px). (NFR-9)
- [x] T104 Revisión textos es-MX y confirmaciones/undo. (NFR-12, NFR-13)
- [x] T106 `tsc --noEmit` limpio, limpieza de código muerto, checklist kavi-design por pantalla. (NFR-14)

## Fase 7b — Refactor UX del calendario y responsive (2-sep-2026, feedback del desarrollador)
- [x] T110 Selector de hora en formato 12 h: hora 1–12, minuto 0–59 y AM/PM; formato 12 h en toda la UI. (RF-C5)
- [x] T111 Vista mensual con chips por actividad (título con color), "+N más" y celdas que llenan la pantalla; tocar un día abre el día por horas. (RF-C1, RF-C3)
- [x] T112 Pestañas de personas "Tú · contacto · + Contactos" para superponer el calendario de un contacto (busy sin títulos, details con títulos). (RF-S7, RF-S8)
- [x] T113 Header con mes desplegable (ir a fecha), Hoy, menú de vista y filtros; swipe horizontal para cambiar de periodo. (RF-C4)
- [x] T114 Responsive: `Screen` ya no desborda en nativo (ancho resuelto con alignSelf + maxWidth); verificado en simulador iPhone 17 en todas las pestañas. (NFR-9)
- [x] T115 `GestureHandlerRootView` en la raíz y `EXPO_PUBLIC_DEMO_START` para abrir cualquier ruta en desarrollo/capturas.
- [x] T116 Tema oscuro por defecto y sistema de color sobre las anclas `#131313` / `#F2F2F2`; paleta clara reescrita como inversa. Contrastes verificados ≥ 4.5:1. (NFR-18) Dep: T114
- [x] T117 Encuadre de pantallas modales: `Screen modal` deja de aplicar el inset superior de la ventana raíz (iOS reporta 62 pt dentro de un modal presentado) y los encabezados alinean ópticamente el icono con el borde de contenido. Dep: T116
- [x] T118 `Toggle` propio con tokens en lugar del `Switch` nativo: en iOS se ignoran `thumbColor` y el riel apagado, y el pulgar blanco del sistema desaparecía sobre el riel encendido. Dep: T116
- [x] T119 Calendario en 24 h: formatos `formatMinutes`/`formatHourLabel`, rejilla diaria y semanal en saltos de 30 min, las 24 horas visibles e indicador de hora actual en vivo. Selector de hora 00–23 / 00–59. (RF-C3, RF-C6, RF-C13, NFR-13) Dep: T116
- [x] T120 La vista mensual vuelve a ser la de apertura: entrar a un día desde el mes usa `openDay` y ya no sobrescribe la vista persistida. (RF-C1, RF-C4) Dep: T119
- [x] T121 Color por persona en el calendario superpuesto: paleta `constants/people-colors.ts` (8 matices, ≥ 5,6:1 sobre `#131313`), color por contacto en `Contact`/`ConnectionsApi.setContactColor` (demo + stub Supabase) con reparto automático del primer color libre, y selector en la ficha del contacto que se ofrece al aceptarlo. (RF-S15) Dep: T116
- [x] T122 Pestañas de personas multiselección: se superponen varios contactos a la vez y, mientras haya alguno, las actividades se pintan por dueño en vez de por tema; "Tú" a solas restaura el color coding de dimensiones. Seed demo con Pedro como segundo contacto que comparte. (RF-S15) Dep: T121
- [x] T123 La vista diaria despliega la rejilla de 24 h también sin actividades: el estado vacío pasa a ser un aviso en línea sobre la rejilla en vez de reemplazarla. (RF-C3, NFR-11) Dep: T119
- [x] T124 Vista mensual responsive: rejilla por filas con `flex` en vez de anchos `100/7 %` (en Android redondeaban a >100 % y el domingo saltaba de fila) y 6 filas que se reparten el alto (antes `Math.max(76,…)` + `overflow:hidden` recortaba las últimas semanas en pantallas bajas). Verificado en 720×1280@320, 1080×2400@420 y 1600×2560@280. (RF-C1, NFR-8, NFR-9) Dep: T120
- [x] T125 Densidad adaptativa de la celda del mes: los chips crecen para llenar la celda, la hora se antepone al título en celdas anchas, fallback a puntos de color cuando no cabe ningún chip, y fin de semana diferenciado. Número de día con `numberOfLines` y caja escalada: con fuente grande "14" envolvía y se recortaba. (RF-C1) Dep: T124
- [x] T126 Primitivas `SettingsGroup` / `SettingsRow` (tarjeta agrupada, tile de icono, valor, chevron, tono destructivo) para el patrón de lista de ajustes. Dep: T116
- [x] T127 Rediseño de Perfil: cabecera de identidad, resumen de uso, ajustes agrupados (cuenta, calendario, avisos, demo, acerca de), edición en hoja y cierre de sesión con confirmación. Nuevo `notificationPermissionGranted()` para mostrar el estado sin pedir el permiso. (RF-A6, NFR-12) Dep: T126
- [x] T128 Contrato de alta por pasos: `startEmailSignUp` / `verifyEmailOtp` / `setPassword` / `changePassword` en `AuthApi`, implementados en demo (código fijo `123456`) y en Supabase (`signInWithOtp` + `verifyOtp` + `updateUser`, con reautenticación antes de cambiar la contraseña). Username automático en `lib/username.ts`. (RF-A8, RF-A9) Dep: T127
- [x] T129 Pantalla de registro en 4 pasos con progreso y vuelta atrás. `signUpPending` en `AuthProvider`: verificar el OTP abre sesión, y sin esa bandera el guard entraba al calendario antes de pedir la contraseña. (RF-A8) Dep: T128
- [x] T130 Perfil: cambio de contraseña en hoja (actual + nueva + confirmar) y correo marcado como identificador inmutable. (RF-A9) Dep: T128
- [x] T131 `Sheet` esquiva el teclado: dentro de un `Modal` la ventana no se reajusta y el teclado tapaba por completo los formularios en hoja. Dep: T130
- [x] T132 Fuera el username: deja de mostrarse y de editarse, `ProfileUpdate` solo lleva el nombre y la búsqueda de personas pasa a **correo exacto**. Se conserva la columna como handle interno para las iniciales del avatar. (RF-A1, RF-A9, RF-S1) Dep: T130
- [x] T133 Perfil simplificado: la cuenta (nombre, correo bloqueado, contraseña) vive en la hoja de editar perfil, y el resumen pasa a cuatro tarjetas (mes, amigos, temas, entrenamientos). (RF-A6, RF-A9) Dep: T132
- [x] T134 Aviso de choque de horario al compartir: se consulta la disponibilidad de los contactos en el rango exacto de la actividad y cada fila indica ocupado/libre/no comparte, con resumen de los seleccionados. No bloquea la invitación. (RF-S16) Dep: T122
- [x] T135 Editor de ejercicios dentro del formulario de actividad al activar el toggle de gimnasio; se guardan creando el entrenamiento tras crear la actividad. Si ya existe uno, se ofrece abrirlo. (RF-F9) Dep: T134
- [x] T136 Vista diaria con solo la etiqueta en cada bloque, alto mínimo de una línea de texto y traslapes calculados sobre el espacio pintado (`visualEnd`), para que una actividad de 1 minuto no se recorte ni se solape con la siguiente. (RF-C3) Dep: T119
- [x] T137 Identidad de marca: ícono de la app, ícono adaptativo de Android (con monocromo) y favicon generados del logo oficial sobre `#131313`; splash nativo con el logo + eslogan y `SplashView` con la misma imagen para relevarlo sin salto. Se retiran los assets del template de Expo. (NFR-19) Dep: T136
- [x] T138 Wordmark tipográfico: `components/ui/Wordmark` escribe KAVI en Moirai One y el eslogan en Poiret One con las proporciones del logo; se usa en el encabezado de auth (eslogan solo en inicio de sesión) y en la barra superior web. Fuentes en `assets/fonts/`, embebidas por el config plugin de `expo-font` y cargadas también en runtime (`useBrandFonts`) para que apliquen sin recompilar; la puerta del splash espera a que estén listas. (NFR-19) Dep: T137
- [x] T139 Permanencia mínima del splash: `useSplashGate` sostiene marca 3 s desde el arranque del JS (no desde el montaje, para que el tiempo del splash nativo cuente) y retira el splash nativo y `SplashView` en el mismo instante. (NFR-19) Dep: T138
- [x] T140 Retirar los atajos de desarrollo del modo demo: `EXPO_PUBLIC_DEMO_AUTOLOGIN` y `EXPO_PUBLIC_DEMO_START` salen de `lib/env.ts`, de la rama de ruta libre en `app/index.tsx`, del arranque de `services/demo/store.ts` (siempre sin sesión) y de `.env.example`/README. El modo demo en sí sigue activo: es el único backend hasta la Fase 8. Dep: T139

## Fase 8 — Backend e integración real (al final) — spec 02 + spec 08
- [x] T020 Migración: enum `dimension` + tabla `themes` + RLS. Dep: T010
- [x] T021 Seed de ~19 temas del sistema (05). Dep: T020
- [x] T022 Migración: `activities` + índice + trigger updated_at + RLS de owner (sin shares aún). Dep: T020
- [x] T023 Migración: `connections` + RLS + función `are_connected`. Dep: T010
- [x] T024 Migración: `calendar_shares`, `activity_shares` + RLS; ampliar policy select de activities (02 §7). Dep: T022, T023
- [x] T025 Migración: `reminders`, `reminder_recipients` + RLS + RPC `add_reminder_recipients`. Dep: T024
- [x] T026 Migración: `workouts`, `workout_exercises` + RLS. Dep: T022
- [x] T027 RPC `get_availability` (security definer, solo bloques). Dep: T024
- [x] T028 Recurrencia a 90 días materializada en el cliente con `lib/recurrence.ts` en vez de la RPC `generate_recurrences`: la expansión de la RRULE ya existía y duplicarla en PL/pgSQL habría abierto la puerta a que demo y Supabase difirieran (revisión en plan.md §4). (plan §4) Dep: T022
- [x] T029 `types/database.ts` generado por introspección del esquema (`supabase gen types` exige Docker, que no hay en la máquina); filas mapeadas a `types/domain.ts` en los services. (NFR-15) Dep: T020–T028
- [x] T030 ✅ HITO: las 9 migraciones corren de cero y `supabase/tests/rls.sql` pasa sus 14 aserciones con 3 usuarios, cubriendo los criterios de spec 02 y de spec 09. Verificado contra un Postgres real con el entorno de Supabase simulado. (NFR-4) Dep: T029
- [x] T031 `services/supabase/*`: implementar todos los contratos (activities completo, themes CRUD, recurrencia vía RPC, reminders, connections, shares, availability, workouts). Dep: T029
- [x] T032 Realtime: suscripciones a activities compartidas, activity_shares, reminders/recipients → invalidación + `syncNotifications()`. (RF-S14) Dep: T031
- [x] T141 Fuga de credenciales: `.env` estaba versionado y `.gitignore` tenía la sección vacía. Se añade `.env` al ignore y se saca del índice con `git rm --cached`. (NFR-5) Dep: —
- [x] T142 Modo administrador (spec 09): columna `profiles.role`, trigger `protect_profile_role` contra el auto-ascenso, `is_admin`, RPC `admin_stats` y `admin_accounts`, contrato `AdminApi` con backend demo y real, y pantalla `/(app)/admin` accesible desde Perfil solo con rol `adminkavi`. Dep: T031
- [x] T143 Endurecer `EXECUTE`: Supabase concede ejecución a `anon` por defecto en funciones nuevas y `revoke from public` no lo deshace. Se revoca explícitamente a `anon` en todas salvo `is_username_available`, que el alta necesita sin sesión (RF-A1). Detectado sondeando el proyecto ya desplegado. (NFR-4) Dep: T031
- [x] T144 Fitness: (a) el check `char_length(trim(name)) >= 1` en `workout_exercises` impedía añadir ejercicios, porque «+ Ejercicio» crea la tarjeta con el nombre vacío para escribirlo dentro (RF-F4); se deja solo el tope de 80. (b) La fecha del entrenamiento se muestra sin hora: el selector es de día. (c) La duración total deja de capturarse y se calcula sumando la de los ejercicios; se elimina la columna `workouts.duration_minutes`. (RF-F3, RF-F4) Dep: T031
- [x] T145 El indicador de hoy y de la hora actual pasa del acento cálido al bloque de máximo contraste: número del día (mensual y cabecera semanal), línea de ahora, su punto y su píldora van en `ink` con el texto en `onInk` (17:1). El token `today` se queda solo para avisos —recordatorio vencido, filtros activos, choque de horario—, que es lo que sí pide un color de alerta. (kavi-design §2) Dep: T119
- [x] T146 El detalle de actividad deja de presentarse como `formSheet` en iOS y pasa a `modal`, igual que el resto de rutas modales. Abría con el contenido fuera de la zona visible y desaparecía al desplazar o tocar: dentro lleva un `Sheet` (elegir ocurrencia o serie) que es un `Modal` de React Native, y presentarlo desde dentro de un formSheet desprende el contenido de la hoja. De paso, `Screen` ya no pone `flex: 1` a su contenido dentro del ScrollView —eso le quita alto propio— y usa `flexGrow`, que conserva el centrado. Dep: T117
- [x] T147 Username público, editable y buscable: unicidad sobre `lower(username)` (antes `Pedro` y `pedro` podían coexistir), formato validado en BD igual que en la app, trigger que normaliza antes de validar, y RPC `search_profiles` que resuelve correo o `@usuario` sustituyendo a `search_profile_by_email`. En la app: campo de usuario en editar perfil, `@usuario` en la tarjeta de identidad y en los resultados, y buscador que acepta ambos. `is_username_available` excluye el propio para no reportar "ocupado" al guardar sin cambiarlo. (RF-A1, RF-A9, RF-S1) Dep: T031
- [x] T148 Refresco al tocar un contacto: aceptar, eliminar o cambiar visibilidad solo invalidaba `['connections']`, así que el calendario seguía mostrando las actividades de un excontacto y la disponibilidad quedaba obsoleta. La lista de lo afectado (conexiones, actividades, shares, recordatorios, disponibilidad) se centraliza en `lib/query-invalidation.ts` y la comparten las mutaciones y Realtime, que antes la tenían duplicada y distinta. Además el buscador de personas gana estado de error: sin él, una búsqueda fallida se veía igual que una sin resultados (en blanco). (RF-S2, NFR-11) Dep: T147
- [x] T149 Buscador de personas incremental: el username se busca por prefijo (3 letras) con resultados ordenados —exacto primero, luego por longitud— y tope de 8; el correo sigue exigiendo la cadena completa, porque aceptar prefijos ahí permitiría cosechar direcciones. En el cliente, `useDebouncedValue` evita una petición por tecla y `keepPreviousData` quita el parpadeo a vacío entre pulsaciones. Los resultados se ocultan si el término baja del mínimo, para no dejar en pantalla la coincidencia de lo escrito antes. (RF-S1) Dep: T148
- [x] T150 El alta pide el usuario en su propio paso (nombre → correo → **usuario** → código → contraseña). Llega propuesto desde el correo y se puede cambiar; se comprueba que esté libre antes de enviar el código y otra vez al enviarlo, por si alguien lo tomó en medio. El username viaja en los metadatos de `signInWithOtp` para que el trigger `handle_new_user` lo escriba al crear la cuenta, en vez de asignar uno provisional y corregirlo después. (RF-A8) Dep: T147
- [x] T152 Pruebas unitarias con Jest (`jest-expo`): 97 casos en 6 archivos sobre lógica pura (`lib/recurrence`, `lib/env`, `lib/username`) y el CRUD del backend demo (actividades, temas, entrenamientos), que implementa los mismos contratos que Supabase. El estado demo es un singleton de módulo, así que cada caso lo recarga con `jest.resetModules()`. `pnpm test` entra como barrera en los dos workflows de CI, antes de gastar créditos de EAS. **Sin spec previa**: no hay NFR de pruebas unitarias (NFR-4 cubre RLS en SQL y NFR-8 la matriz manual); si se adopta, conviene añadirlo a `specs/08-nfr.md`. Dep: T031
- [x] T017 ✅ HITO: registro→login→sesión persistente→logout verificado en Android y web con Supabase real. iOS queda cubierto en simulador; su distribución depende de la cuenta de Apple Developer. Dep: T031
- [x] T101 Rendimiento con 500 actividades: 421 ms al abrir (objetivo ≤3 s) y navegación entre meses sin spinner. Medido en navegador, ver reports/rendimiento.md. (NFR-1, NFR-2) Dep: T031
- [x] T105 Pruebas de RLS ampliadas con actividades privadas y cumpleaños (bloques 11-13), y la regla de que el acceso a datos solo vive en services pasa a ser una regla de lint en vez de una convención. (NFR-4, NFR-6) Dep: T031
- [ ] T107 ✅ HITO FINAL: versión candidata KAVI V1 con backend real — 26 de septiembre de 2026.

## Fase 9 — KAVI como proyecto personal (30-sep-2026 en adelante)
La entrega académica cerró con 100. De aquí en adelante KAVI deja de tener rúbrica y las
decisiones son de producto. Se mantiene SDD: nada se implementa sin spec.

### Correcciones
- [x] T187 Los filtros del calendario no alcanzaban a las capas derivadas: al filtrar por
  cualquier dimensión, los entrenamientos sueltos y los cumpleaños seguían pintados. Estaba
  escrito como decisión deliberada ("no tienen dimensión elegida por nadie"), pero sí la
  tienen —`fisica` y `social`—, así que incumplía el criterio de aceptación de RF-C11, que
  pide ver *solo* lo de la dimensión elegida. El filtro pasa a aplicarse sobre actividades y
  derivadas juntas; los interruptores de Perfil siguen siendo independientes, porque
  responden a otra pregunta (si la capa existe, no si pasa el filtro). Se aclara RF-C11 en
  la spec y quedan 5 pruebas de regresión. (RF-C11, RF-F10, RF-A10) Dep: —

### Cascarón de navegación (en pausa)
Los cuatro accesos se quedan como están. El cambio se hace cuando haya módulos que
poner en el dropdown —lectura, sueño, diario—; con solo Fitness dentro, el menú sería
un clic de más para llegar a lo mismo.
- [x] T188 Barra de accesos configurable: **3 módulos a elección + el menú fijo en el cuarto
  lugar**. Todos los módulos siguen siendo rutas bajo `(tabs)/`; la preferencia decide cuál
  lleva botón, no cuál existe. El menú nunca es configurable, porque es la única vía de
  regreso si alguien quita Perfil de sus tres. La preferencia vive en `preferences-store`
  (dispositivo, como `appearance` y `selfColor`). En web no aplica el límite: caben todos.
  Plan A con `NativeTabs`; si cambiar el conjunto en caliente rompe el estado de navegación,
  plan B es la barra propia con `expo-router/ui` que la web ya usa. Requiere sección nueva de
  navegación en `specs/01-product-overview.md`. Dep: —
  **Decisiones del 5 oct 2026 (RF-N1–N6):** el Calendario queda fijo en el primer lugar, así que se eligen
  **dos** módulos, y por omisión Perfil vive en Más. Se hace junto con T189. En `NativeTabs`, ocultar una
  pestaña en caliente reinicia el navegador y una pestaña oculta no se puede abrir; por eso la barra nativa
  tiene cuatro rutas fijas (`calendar`, `acceso-1`, `acceso-2`, `mas`) y los dos accesos pintan el módulo
  elegido. Los módulos fuera de la barra se abren en `(app)/modulo/[id]`. Toda navegación a un módulo pasa
  por `moduleHref`.
  **Hecho (5 oct 2026, con T189):** probado en Android (emulador, demo): barra por omisión, Más, Perfil apilado
  con "Atrás", cambiar e intercambiar lugares sin reiniciar la navegación, y el número de Compartido en Más
  cuando sale de la barra. Más es una pestaña con su pantalla, no un menú emergente: `NativeTabs` no deja
  interceptar el toque de una pestaña para abrir un menú encima. Falta verlo en iOS.
- [x] T189 Menú emergente de módulos. El cuarto lugar lo ocupa un icono de **cuatro
  cuadrados** que despliega una lista con icono + texto por módulo: pesa · Fitness, libro ·
  Lectura, luna · Sueño, pluma · Diario, y los que vengan. Es también donde se eligen los
  tres accesos de la barra. El icono no cambia con la selección: es siempre "lo demás de
  KAVI", y esa constancia es lo que lo hace encontrable. Dep: T188
- [x] T189b Acceso a Listas desde el calendario: botón ○✓ a la izquierda del selector de
  vistas, como el de tareas de Google Calendar. Abre la franja de pendientes sin salir del
  calendario, igual que Fitness se abre desde una actividad de gimnasio. Dep: T188, T194
  **Hecho (5 oct 2026):** el botón ○✓ ya existía desde T198 y abre Listas, que es lo que pide la spec 10 §UI
  (la spec manda sobre la frase "abre la franja" de esta tarea). Lo que faltaba, según esa misma spec, era
  registrar Listas en el menú de módulos: ahora es un módulo de Más y candidato de la barra (RF-N6), en la
  barra se pinta sin "Atrás" y el botón ○✓ la abre donde esté. En Más, los lugares de la barra se eligen
  con una hoja de opciones: con cuatro módulos el control segmentado partía "Compartido" en dos líneas.

### Densidad y vistas del calendario
- [x] T190a Píldoras del mes más delgadas. Se inflaban solas: el alto máximo era 28 px y
  en pantallas grandes los chips crecían hasta ahí siempre, así que una celda se llenaba
  con dos pastillas gordas en vez de con cuatro delgadas. Baja el alto base a 18, el tope
  a 20 y la separación a 2, como Calendar y Google Calendar, que mantienen la píldora a
  alto fijo y dejan el sobrante en blanco. La hora baja a una variante `micro` de 11 px
  para que ceda espacio al título y se lean más letras antes de los puntos suspensivos;
  es la única excepción al mínimo de 12 px y queda documentada en `kavi-design` §2.
  Verificado en web con las tres actividades por celda ya visibles. Dep: —
- [x] T190b Misma revisión de densidad en las vistas de día y semana. Ahí el alto lo manda
  la duración, así que lo que queda por ajustar es la tipografía: hoy el título va en
  `label` (14) y la hora en `caption` (12) — la jerarquía ya es correcta, pero ambos se
  ven grandes frente a la referencia de Apple y Google. Pendiente de decidir con capturas
  a la vista. Dep: T190a
  **Hecho (5 oct 2026, aprobado con capturas):** los bloques ya estaban en 12/11 px desde T198. Lo que faltaba
  era la semana en el teléfono (columnas de ~43 px): título en `micro` y menos relleno, y tantas líneas como
  quepan en el bloque (`compactTitleLines`) en vez de dos fijas — "Estu / di…" pasa a "Estudio · álgebra". La
  fila de todo el día dice "Todo el día" en vez de "día". Escritorio, día y mes sin cambios.
- [x] T191 Vista **Agenda**: lista cronológica agrupada por día, sin rejilla de horas, que
  **solo pinta los días con algo**. Ese es el punto: con pocas actividades la rejilla
  mensual se ve vacía y hay que recorrerla con la vista para hallar las tres cosas que sí
  hay. Comparte el rango del mes en vez de desplazarse sin fin como la de Google, para que
  "anterior" y "siguiente" signifiquen lo mismo en todas las vistas; el scroll infinito
  pedía otro modelo de navegación solo para ella. Es la única vista con estado vacío
  propio: las de horas no lo necesitan porque la rejilla es la referencia y además es la
  forma de crear tocando una hora. (RF-C16) Dep: T190
- [x] T192 Vista **3 días**: la misma rejilla de la semanal con tres columnas, arrancando en
  el día ancla y no en lunes, porque aquí lo que importa es "hoy y lo que viene". Existe
  porque la semana reparte 7 columnas en 390 px y cada bloque queda demasiado angosto para
  leer su título. (RF-C16) Dep: T190
- [x] T193 Selector de vistas configurable: pastilla con las vistas fijadas más un menú con
  las cinco, donde cada una se fija y se quita con un alfiler. Cinco no caben legibles en
  una pastilla, así que cada quien elige cuáles quiere a un toque. La preferencia vive en
  `preferences-store` junto a las demás del dispositivo, conserva el orden canónico en vez
  del orden en que se fijaron —para que la pastilla no cambie de forma según cómo se
  configuró— y nunca se queda vacía. En pantallas angostas se reduce a un botón con el
  nombre de la vista actual. (RF-C17) Dep: T191, T192
- [x] T193b Ajustes de la revisión visual: el encabezado se parte en dos filas por debajo de
  720 px —el mes competía con Hoy, Listas, la vista y los filtros y salía como "Septie…",
  que es justo el dato que dice dónde estás parada—, y la vista de 3 días usa un alto de
  hora más apretado que la semanal, porque con tres columnas sobra ancho y lo que escasea
  es alto. Dep: T193
- [x] T193c El FAB encoge mientras se baja y vuelve al subir. En la agenda tapaba el horario
  de las filas de abajo, y ahí la hora es información, no adorno. Encoge exactamente hasta
  el mínimo táctil y no menos: más chico se vería mejor y se tocaría peor. Se elige
  "bajar/subir" y no "hay scroll" porque en una lista larga uno está casi siempre
  desplazado, y con esa regla el botón viviría encogido y el gesto dejaría de significar
  algo. Respeta movimiento reducido. Dep: T191

### Módulo de listas — spec 10 (pendiente de escribir)
- [x] T194 Escribir `specs/10-lists.md`: filosofía, franja de pendientes del día, vistas,
  colaboración y criterios de aceptación en Given/When/Then. Alcance acotado a la Fase 1
  acordada. **Fuera del alcance para siempre**: rastreo de precios y vistas previas de
  tiendas. Dep: —
- [x] T195 Modelo de datos de listas en `specs/02-data-model.md`: `lists`, `list_sections`,
  `list_items`, `list_shares`, todas con RLS desde su creación. Dos cuidados aprendidos en
  este repo: helper `security definer` para evitar la recursión de RLS entre `lists` y
  `list_shares` (ver T-fix de `20260923220000`), y orden de ítems en `numeric` con índices
  fraccionarios, no enteros, para que dos personas reordenando a la vez no se pisen. La
  fecha sin hora va como `date` y no como `timestamptz`: es una fecha flotante y guardarla
  como instante UTC la corre de día según la zona. Excepción consciente a la regla de fechas
  de CLAUDE.md, documentada en la spec.
  Hecho: migración `20260930120000_lists.sql` con las tres tablas, sus índices —uno parcial
  sobre `due_date`, que solo la minoría de los elementos tiene—, los triggers de
  `updated_at`, el helper `can_edit_list` y las políticas. Y `supabaseLists` implementado
  contra ella. Se adelanta respecto al plan original: Areli valida en Vercel con datos
  reales, así que dejar la migración para el final la tenía probando a ciegas. Dep: T194

- [x] T198 Cascarón de Lists funcionando contra el backend demo: tipos de dominio,
  contrato `ListsApi`, backend demo completo de la fase 1 con semilla (Súper con secciones
  y Pendientes de casa con un ítem fechado hoy), fachada, hook con TanStack Query, pantalla
  de inicio con rejilla de tarjetas y pantalla de detalle con secciones, palomeo y
  completados plegables. Entrada por el botón ○✓ del encabezado del calendario.
  El inicio pinta cada grupo como bloque propio en vez de meter encabezados en las celdas:
  en dos columnas un encabezado ocupa una celda y sale al lado de una tarjeta, y
  `SectionList` no resuelve esto porque no admite varias columnas.
  `services/supabase/lists.ts` existe con el contrato completo pero cada método falla con
  un mensaje que la UI muestra: mejor un error legible que datos vacíos que se leerían como
  "no tienes listas". Se conecta de verdad con T195. (RF-L1, RF-L5–RF-L10) Dep: T194
- [x] T199 Alta y gestión de listas: formulario modal con nombre, color de la paleta de
  personas (21) e icono del catálogo, más menú de acciones por tarjeta —editar, fijar,
  duplicar, archivar, eliminar— y vista de archivadas con restaurar. Crear abre la lista
  recién hecha en vez de volver al inicio: quien crea una lista tiene algo que apuntar en
  ella ahora mismo. Eliminar nombra cuántos elementos se pierden y ofrece archivar como
  salida intermedia.
  El botón de acciones va **fuera** de la tarjeta y posicionado encima, no anidado: con
  mouse no existe la pulsación larga, así que sin él el menú era inalcanzable en web; pero
  un Pressable dentro de otro genera un `<button>` dentro de un `<button>`, que es HTML
  inválido, rompe la hidratación y saca al interno del recorrido con teclado. Como
  hermanos se ve igual y los dos funcionan.
  Las dos pantallas de Lists llevan botón de atrás propio: sin él la única salida en web
  era el botón del navegador, que en la app instalada ni siquiera existe. `ModalHeader`
  gana la variante `back` —flecha en vez de X— porque en una pantalla apilada, y no modal,
  cerrar con X sugiere descartar algo. (RF-L2, RF-L3) Dep: T198
- [x] T200 Captura de ítems. `ItemComposer` es una fila "+ …" en reposo —para no llenar la
  pantalla de campos vacíos— que al tocarla se vuelve input y **al confirmar no se cierra ni
  pierde el foco**: las listas se llenan en ráfaga y volver a tocar el botón entre uno y
  otro convertiría una captura de diez segundos en una de un minuto. Hay un compositor por
  sección, así que lo que escribes cae donde estás mirando y no al final de la lista.
  Además: hoja de edición con título, nota y cambio de sección, eliminar con confirmación
  que distingue palomear de eliminar —uno conserva, el otro no—, y crear secciones.
  En web se suprime el anillo de foco del navegador, que se encimaba sobre el borde de
  acento; no se pierde el indicador, porque ese borde **es** el indicador.
  (RF-L5, RF-L7, RF-L8, RF-L9) Dep: T198
- [x] T201 La franja de pendientes del día: arriba de la rejilla de horas, plegable, cada
  ítem con la casilla, el icono y el color de su lista, y una flecha que abre esa lista.
  **Nunca dentro de las horas**, ni siquiera si el ítem tiene hora — colocarlo ahí lo haría
  leerse como una cita, y "arreglar la puerta el sábado" no significa "el sábado a las 10".
  Sin pendientes no se dibuja nada: una franja vacía le robaría alto a la rejilla todos los
  días para no decir nada. Solo en la vista diaria, que es donde cabe sin comerse la
  rejilla y donde el día concreto da sentido a "esto toca hoy". (RF-L11–RF-L13) Dep: T200

- [x] T204 Celdas del mes que solo muestran puntos. Cuando en una celda cabe **un** chip y
  hay dos o más actividades, `visible = activities.slice(0, slots - 1)` se queda en cero y
  la celda pinta solo la fila de "+N": ninguna actividad legible. Se ve en ventanas bajas y
  en teléfono; en pantallas altas no aparece porque caben más chips.
  Arreglo propuesto: calcular en dos pasos. Primero cuántos chips caben; si hay desborde,
  recalcular reservando el alto de la fila de puntos —que es más baja que un chip— y
  garantizar **al menos un chip** siempre que quepa uno. Así la celda muestra lo que cabe y
  los puntos con el "+N" debajo, que es lo que se espera al mirar un mes lleno. (RF-C1)
  Dep: T190a
  **Hecho (5 oct 2026):** `cellLayout` en `month-view.tsx`. La fila "+N" baja a 14 px (`micro`), lo
  que deja sitio a un chip más; si ni así cabe, el "+N" sube a la fila del número (y la rejilla
  alinea los números a la derecha para dejarle esquina). De paso, con menos de 10 px libres —un
  teléfono acostado— ya no desaparecía todo: los puntos se pintan desde 6 px.

- [x] T205 Vencidos y reprogramar, al estilo de Todoist. Los pendientes con fecha pasada y
  sin palomear se agrupan arriba de los de hoy, en el acento de aviso —que el token `today`
  ya existía justo para esto— con su fecha original y una acción para moverlos todos a hoy.
  Una lista que esconde lo que no hiciste deja de ser confiable, y es cuando se deja de
  apuntar ahí. Solo aparecen si el día abierto es hoy: lo vencido se mide contra hoy, no
  contra el día que se está leyendo. Se agregan `listOverdue` y `rescheduleItems` al
  contrato. (RF-L18) Dep: T201
- [x] T206 Filtro "Solo pendientes de listas" en el calendario. Esconde las actividades y
  deja lo que hay que hacer. No entra en `applyFilters` porque no es de su familia: los
  filtros de dimensión y tema acotan qué actividades se ven, y este decide si se ven
  actividades. (RF-C18) Dep: T201

- [x] T207 Alta de listas al estilo Google Keep, en vez de un formulario. "+" crea con
  valores por omisión y entra directo a la lista: el nombre es un campo en el sitio, ya
  enfocado y preseleccionado, y debajo el campo para listar. Color e icono pasan a una
  paleta en la barra inferior, como extra. Se elimina `list/new.tsx` y la fila "Editar" del
  menú de la tarjeta, que ya no tienen a dónde llevar.
  El motivo lo dijo Areli mejor que la spec: «de aquí a que elijo el color y todo ya se me
  olvidó que iba a anotar». Una lista vive de ser rápida.
  Contrapartida resuelta: una lista intacta —nombre por omisión, sin elementos ni
  secciones— se borra sola al salir, para que arrepentirse no deje basura en el inicio.
  (RF-L2) Dep: T199

- [x] T208 Listas que se repiten (RF-L19). `recurrence_rule` y `recurrence_start` en `lists`,
  reutilizando `lib/recurrence.ts`: se le agrega `occursOn`, que contesta "¿hoy toca?" sobre
  días sueltos, en vez de escribir una segunda expansión de RRULE que acabaría divergiendo.
  Hace falta `recurrence_start` porque sin ancla "cada lunes" no sabe cuál fue el primero.
  La hoja ofrece cinco opciones y no un constructor de reglas: las rutinas reales caen casi
  siempre en una de ellas, y elegir frecuencia, intervalo y días sería más configuración de
  la que nadie quiere para "lavarme los dientes". Dep: T195
- [x] T209 Historial de vueltas (RF-L20). `list_runs` con la fecha y los conteos, y
  `list_run_items` con **solo lo palomeado de las vueltas abiertas**: hace falta porque
  durante la gracia conviven dos vueltas y con un único `completed_at` por elemento no se
  pueden distinguir. Al cerrar, sus filas se resumen en los conteos y se descartan — el
  historial guarda cuántos de cuántos, no cuáles.
  En una rutina los elementos **no bajan a completados**: se quedan en su sitio, marcados.
  Una rutina se recorre entera cada vez, y ver desaparecer lo hecho deja la pantalla vacía
  justo cuando uno quiere comprobar que no se saltó nada.
  La regla del cierre vive en `lib/list-runs.ts` y la usan los dos backends: que el demo y
  Supabase la calcularan por su cuenta es la clase de diferencia que no se nota hasta que
  los números no cuadran.
  **Periodo de gracia**: una vuelta no se cierra al empezar la siguiente, sigue editable
  hasta las 15:00 del día siguiente. La gente palomea tarde —lo de ayer se anota hoy en la
  mañana— y cerrar a medianoche registraría como incumplido algo que sí se hizo. Las dos
  vueltas conviven sin mezclarse: palomear en la de ayer suma a ayer, y la lista avisa
  arriba ("Ayer: 3 de 7") si la anterior sigue abierta. Dep: T208
- [x] T210 Resúmenes (RF-L21). "Cómo te ha ido": cuántas veces la hiciste completa, cuántas
  vueltas hay registradas, el promedio de cosas por vuelta y el detalle de cada una como
  "3 de 3".
  **Sin porcentaje de incumplimiento, sin racha, sin nada que se pueda romper.** Un número
  que se rompe convierte un mal día en una pérdida, y ese es el momento en que la gente
  abandona la rutina y de paso la app que se la recuerda. Las vueltas completas llevan un
  punto; las demás no se señalan, porque no hay nada que señalar.
  La regla vive en `resumirVueltas` y está escrita ahí: esa función existe tanto para
  calcular como para dejar fijada la decisión. Dep: T209
- [x] T210b Semilla de demo con una rutina de catorce vueltas cerradas, para poder ver el
  resumen lleno sin esperar días. Dep: T210
- [x] T211 Etiquetas de listas (RF-L22). Tablas `list_tags` y `list_tag_links`, sugerencias
  en el cliente, hoja para poner y quitar desde la lista, y fila de filtro en el inicio.
  **Sin etiquetas del sistema**: las sugerencias no son filas, y elegir una crea una
  etiqueta propia con ese nombre. La alternativa —filas globales con `is_system`, como los
  temas— obligaría a una tabla de personalizaciones por usuario solo para poder renombrar
  "Escuela" a "Uni"; los temas lo justifican porque el producto define su dimensión y su
  color, una etiqueta es solo una palabra.
  Etiquetar es de quien mira: en una lista compartida cada quien la agrupa como le sirve, y
  la RLS del vínculo exige que la etiqueta sea tuya. Las etiquetas viajan con la lista
  (`tag_ids`) para poder filtrar el inicio sin una consulta por tarjeta. Dep: T195

- [x] T212 Fechas en los elementos (RF-L11). Día y hora opcional desde la hoja de edición,
  y la fecha visible en el propio renglón sin abrir nada —en el acento de aviso si ya pasó,
  y solo mientras siga pendiente: una vez hecho su fecha ya no reclama nada—.
  La hora solo aparece con un día puesto: sin día sería un "cuándo" sin cuándo. Y quitar la
  fecha quita también la hora, por lo mismo.
  Los selectores esconden la hoja del elemento mientras están abiertos: dos `Modal` de React
  Native a la vez ya dieron problemas en este repo (T146). Dep: T200
- [x] T215 Recordatorios de elementos de lista. `due_time` guardaba la hora pero nadie
  programaba nada, y la etiqueta del selector decía "Hora del recordatorio": la interfaz
  prometía algo que no ocurría.
  Entran por el mismo camino que los de actividades y no por uno propio, porque
  `syncNotifications` cancela todas las notificaciones antes de reprogramar y dos fuentes
  llamándola por separado se borrarían entre sí. Para eso las dos se normalizan a
  `ScheduledReminder`, que es "cuándo suena y qué dice" sin importar de dónde salió.
  Solo avisa lo que tiene hora: una fecha sin hora significa "ese día, cuando pueda", y
  ponerle las 9 por nuestra cuenta sería una alarma que nadie pidió. (RF-L11, RF-C10)
  Dep: T212
- [x] T213 Buscar listas y elementos, completados incluidos (RF-L4). Campo en el inicio;
  desde dos letras, con rebote de 250 ms para no consultar por tecla y conservando el
  resultado anterior mientras llega el nuevo, para que no parpadee a vacío.
  Listas y elementos se muestran **por separado**: buscar "leche" puede dar una lista que se
  llama así y un elemento dentro de otra, y son dos respuestas distintas a la misma palabra.
  Lo palomeado aparece tachado en vez de esconderse — media búsqueda dentro de una lista es
  justo para recordar si algo ya se compró. En Supabase se escapan `%` y `_` del patrón:
  sin eso, buscar "50%" traería cualquier cosa. Dep: T195
- [x] T214 Reordenar con subir/bajar, en la hoja del elemento y en el menú de la lista. Se
  ordena dentro del propio grupo: subir no saca un elemento de su sección ni una lista de
  "Fijadas", y los extremos salen deshabilitados en vez de no hacer nada. El arrastre de
  verdad va aparte, cuando lo demás esté bien. (RF-L3, RF-L7) Dep: T200
- [x] T216 El backend demo devolvía **las mismas referencias** que guardaba, así que quien
  tuviera un elemento en la mano veía cambiar sus campos por debajo en cuanto alguien
  escribía. Lo destapó el intercambio de orden: al leer el `sort_order` del primero para
  dárselo al segundo, ese campo ya había sido mutado por la escritura anterior y los dos
  terminaban igual — el reordenar "no hacía nada". Supabase devuelve filas sueltas por
  construcción; el demo tiene que imitarlo o deja de servir para probar. Ahora copia cada
  fila al salir, y el intercambio además lee los dos órdenes antes de escribir ninguno, que
  es correcto con cualquier backend. Dep: T214

- [x] T217 Tocar un elemento abre su edición; palomear queda solo en el círculo, con su
  propia área táctil. Con renglones de 44 px pegados, palomear en cualquier parte es un
  dedazo esperando a pasar. Desaparece el lápiz: la fila entera ya abre. (RF-L13c) Dep: T212
- [x] T218 Los pendientes con fecha se pintan en **mes y agenda** como bloques del
  calendario, con el círculo de palomita en lugar de la hora y en el color de su lista. Ahí
  no hay rejilla de horas, así que no hay nada que malinterpretar. En las vistas de horas
  siguen sin pintarse: viven en la franja de arriba. De paso, "Solo pendientes de listas"
  deja de dejar la pantalla vacía en mes y agenda, que era el hueco que quedó al crearlo.
  (RF-L13b, RF-C18) Dep: T212

### Fase 2 de Lists — compartir
- [x] T219 Migración `list_shares` con los tres permisos y las políticas que distinguen
  **mirar** de **escribir**: `can_view_list`, `can_edit_list` y `can_manage_list`, las tres
  `security definer` para cortar la recursión de RLS entre `lists` y `list_shares` —la misma
  que ya costó una migración correctiva con `activities`—. Que las políticas de la migración
  anterior ya preguntaran por `can_edit_list()` en vez de consultar `lists` a mano es lo que
  permitió que hoy solo cambiara la función. `lists` se parte en tres políticas porque sus
  verbos dejaron de ir juntos: la ve quien pueda verla, la renombra quien administre, y solo
  su dueño la borra. (RF-L14, RF-L17) Dep: T195
- [x] T220 Compartir en la app: hoja con los contactos aceptados y, junto a cada uno, **Ver**
  y **Editar** como dos botones en su propia fila —es la pregunta que de verdad se hace al
  compartir, y con dos opciones se contesta sin abrir nada—. Una ✕ retira el acceso sin
  tocar el contenido. En el inicio aparece el grupo "Compartidas conmigo", aparte de las
  propias: no son tuyas y conviene que se note. El esquema admite `manage` pero la interfaz
  no lo ofrece, así que solo el dueño renombra y decide con quién se comparte. (RF-L14,
  RF-L15, RF-L17) Dep: T219
- [x] T220b Quien ya tiene acceso sube al principio, bajo "Compartiendo con", y el resto
  queda abajo para agregar: mezclarlos obliga a recorrer toda la agenda para responder la
  pregunta que uno trae al abrir esto —¿quién está viendo mi lista?—. El permiso elegido se
  rellena en `ink`, el bloque de máximo contraste del sistema, y no en el color de la lista,
  que ya identifica a la lista en toda la pantalla y competiría. Buscador a partir de seis
  contactos, y solo filtra a quien falta por agregar: lo ya compartido se queda siempre a la
  vista. Dep: T220
- [x] T221 Las implementaciones dejan de usar `this`. La fachada reexporta los métodos
  **desprendidos** del objeto (`export const shareList = listsApi.share`), así que dentro de
  una implementación `this` llega `undefined`. Lo destapó compartir, que no marcaba el
  permiso; pero el mismo fallo estaba en `duplicate` de Supabase, que habría reventado en
  cuanto alguien tocara "Duplicar" con el backend real. Lo compartido entre métodos pasa a
  funciones sueltas. Dep: T220
- [x] T222 Tiempo real en listas compartidas (RF-L16). Las cuatro tablas entran en la lista
  vigilada y `['lists']` en la invalidación centralizada: al palomear alguien un elemento
  cambian el detalle, la cuenta de pendientes de su tarjeta, la franja del día y los
  vencidos, así que invalidar solo el detalle dejaría el resto mintiendo. `list_shares`
  entra porque retirar el acceso también debe reflejarse al instante en el inicio de quien
  lo pierde.
  **Hallazgo:** ninguna migración agregaba tablas a la publicación `supabase_realtime`, así
  que eso se había habilitado desde el panel y no estaba en el repositorio. Un proyecto
  recreado desde las migraciones se levantaría sin tiempo real y **sin ningún error que lo
  delatara**. La migración nueva agrega las de listas y, de paso, las que ya se vigilaban,
  comprobando cada una porque en el proyecto en uso varias ya están. Dep: T220

- [x] T223 Recordatorio propio del elemento, separado de la hora (RF-L11b). Hasta ahora la
  hora hacía de dos cosas: decía *cuándo es* y *cuándo avisar*. Son preguntas distintas y con
  una sola columna la segunda no tenía dónde vivir. Nueva columna
  `reminder_offset_minutes` —minutos antes del vencimiento, igual que en `reminders` para
  actividades, para que la app tenga un solo concepto de "cuánto antes"—, y presets que
  llegan hasta una semana: a una cita se llega y diez minutos bastan; un pendiente hay que
  hacerlo. Sin hora propia el aviso se ancla a las 9:00 y la hoja lo dice. Dep: T215
- [x] T224 En la franja del calendario, tocar el texto abre la lista y palomear queda en el
  círculo, igual que dentro de la lista. Ahí importa todavía más: la franja vive pegada a la
  rejilla y se toca de pasada. (RF-L13c) Dep: T217

- [x] T225 Arrastrar elementos para reordenarlos (RF-L7). Hecho a mano sobre
  `gesture-handler` y `reanimated` en vez de con una librería de arrastre: las que hay están
  pensadas para nativo y se comportan mal en web, y aquí la web no es un extra, es donde se
  prueba. Las dos que ya usa la app funcionan en las tres plataformas.
  Las alturas se **miden** en vez de asumirse iguales: una fila con nota y fecha mide más que
  una con solo título, y calcular el destino con una altura fija dejaría el elemento uno o
  dos lugares lejos de donde se soltó. El arrastre arranca con pulsación mantenida para que
  tocar siga abriendo la edición, que es lo que uno hace casi siempre.
  El orden nuevo es el punto medio entre los vecinos del destino: mover algo escribe **una**
  fila, que es justo para lo que `sort_order` es `numeric`. Subir/bajar se queda: sigue
  siendo la vía accesible y la que funciona con teclado. Dep: T214
- [x] T226 Arrastrar las tarjetas del inicio (RF-L3). Es otro problema que el de una lista:
  el destino no es una posición en una columna sino **una celda**, así que cuenta también el
  desplazamiento horizontal. El horizontal se resuelve con el ancho de columna, que es
  uniforme; el vertical con las alturas reales de cada fila, que no lo son —una tarjeta con
  nombre de dos renglones estira su fila entera—. "Compartidas conmigo" no se reordena: el
  orden vive en la lista y es de su dueño, así que moverla cambiaría el inicio de otra
  persona.
- [x] T227 El toque llegaba pegado al arrastre: soltar una tarjeta la movía **y** la abría.
  Y estaba también en el arrastre de elementos (T225), donde mi prueba miraba el orden y no
  se enteró de que además se abría la hoja detrás.
  Se probó con el `Pressable` de gesture-handler esperando que el gesto padre lo cancelara y
  **no ocurre**: por omisión el hijo tiene prioridad sobre el gesto de un ancestro. La
  alternativa era encadenar referencias entre el gesto y cada elemento tocable, lo que
  obligaría a que cada pantalla conociera la maquinaria del arrastre. Queda una guarda de
  dos funciones que las pantallas consultan en una línea y que funciona igual en las tres
  plataformas. De paso desaparece la pulsación larga del menú de la tarjeta, que ahora es el
  gesto de arrastrar; el botón ⋯ ya lo abría. Dep: T226

- [x] T228 Arrastrar elementos **entre secciones** (RF-L7, RF-L8). Antes cada sección tenía
  su propia superficie arrastrable, y por eso un elemento no podía salir de la suya: soltarlo
  fuera no llegaba a ninguna parte. Ahora encabezados, elementos y campos de captura se
  aplanan en **una sola** superficie, donde los dos primeros ocupan su lugar y se miden pero
  no se arrastran. La sección de destino se deduce del encabezado que quede por encima de
  donde se soltó, y el orden es el punto medio entre los elementos **de esa misma sección**
  que queden antes y después. Mover algo de Frutas a Lácteos pasa a ser una sola acción y no
  un cambio de orden seguido de uno de sección. Dep: T225

- [x] T229 Crear una lista, escribir su nombre y salir de inmediato la borraba **con el
  nombre dentro**. La limpieza de listas intactas leía la copia en caché, y entre que el
  campo guarda y el servidor responde no da tiempo: para la caché la lista seguía
  llamándose "Sin título", así que cumplía la condición de intacta. Desde fuera se veía como
  que el botón "+" no hacía nada.
  Ahora la pantalla lleva una bandera local que se marca al escribir el nombre, agregar un
  elemento o crear una sección: una bandera no puede llegar tarde, una consulta sí.
  Además, crear dejaba de fallar en silencio: sin `onError` un fallo del backend era
  indistinguible de un botón muerto. Dep: T207

- [x] T230 Reparar las políticas de las tablas de listas. La migración de compartir borra
  las políticas de `lists` para reemplazarlas; si no llega a terminar, `lists` queda con RLS
  activo y **sin política de inserción**: se leen las listas pero no se puede crear ninguna,
  y el fallo llega a la app como "no tienes permiso". El script deja el estado final correcto
  venga de donde venga —borra cada política por nombre y la recrea— y correrlo dos veces no
  hace daño.
  **Lección de proceso:** una migración que empieza borrando políticas no es idempotente y
  deja la tabla inservible si falla a media ejecución. Las que vengan deben crear lo nuevo
  antes de quitar lo viejo, o ir envueltas en una transacción explícita. Dep: T219
  **Verificado en producción (5 oct 2026, solo lectura):** `20261001180000_reparar_politicas_listas.sql` está
  aplicada; las 8 tablas `list*` tienen RLS y `lists` tiene sus cuatro políticas (`lists_select_v2` de T231,
  `lists_insert_own`, `lists_update_manager`, `lists_delete_owner`).

- [x] T231 `lists_select` no podía ver la fila recién insertada, así que **crear una lista
  siempre fallaba** con el backend real. Al insertar con RETURNING, Postgres aplica la
  política de lectura a la fila que devuelve; la política preguntaba `can_view_list(id)`, una
  función `stable` que vuelve a consultar `lists`, y una función `stable` trabaja con la foto
  anterior a la sentencia: no ve lo que esa misma sentencia acaba de insertar.
  `activities` nunca lo tuvo porque compara `owner_id = auth.uid()` sobre la propia fila.
  **Por qué costó tanto:** 42501 es el mismo código para una sesión caducada, una operación
  ajena y esto, y la app lo traducía todo a "no tienes permiso". Se persiguieron tres
  hipótesis falsas antes de comparar las dos políticas.
  Lo que sí ayudó, y debió ser lo primero: reproducir la petición contra el proyecto real con
  la clave pública, que estaba disponible desde el inicio. Dep: T219

### Pendientes sueltos
- [x] T196 Elegir idioma de la interfaz: **español o inglés**. Hoy los textos están
  incrustados en los componentes, así que esto es sobre todo el trabajo de extraerlos.
  Afecta también los formatos de fecha (`date-fns` locale) y la redacción es-MX que fija
  `kavi-design` §4. Dep: —
  **Spec 12 (aprobada el 5 oct 2026):** idioma del teléfono por omisión, inglés de EE. UU., aviso legal en
  inglés como referencia. Se hace en tres fases:
  - [x] T196a Base (`src/i18n/`, preferencia "Idioma" en Perfil, fechas con locale) y pantallas de
    acceso, calendario, compartido, listas, perfil, navegación y "Antes de empezar". (RF-I1–I5, I7, I8)
    **Hecho (5 oct 2026):** diccionarios propios tipados en vez de i18next (spec 12 §Técnico). Además de lo
    planeado: ajustes del gimnasio y datos de salud de Perfil, panel de administración, `/eliminar-cuenta` y
    los mensajes de error de los servicios. Los mensajes en español que manda la base (código 22023) y la
    función de correo se traducen en el cliente. Quedan para T196b/c: Fitness, notificaciones, `/privacidad`,
    `/consentimiento` y el correo al adulto.
  - [x] T196b Fitness completo: logger, progreso, glosario, catálogo de ejercicios y músculos, humor del gym.
    **Hecho (5 oct 2026):** diccionarios `catalog` (músculos, equipo, patrones, grupos), `training` (tipos de
    serie, intensificadores, agrupaciones, protocolos, equipo de apoyo, etiquetas) y `glossary` (46 términos);
    nombres del catálogo con `name_en` (`lib/gym/display-names.ts`). El nombre que guarda una sesión se
    traduce solo si sigue siendo el del catálogo: los de v1 o los cambiados se ven como se escribieron
    (RF-I4). El humor en inglés vive en `constants/gymrat.ts` con "king/queen". La disponibilidad de datos
    de salud pasó a ser una clave (`reason`) para que el texto cambie con el idioma.
  - [x] T196c Aviso de privacidad (referencia), páginas públicas, correo al adulto y textos de notificaciones.
    (RF-I6)
    **Hecho (5 oct 2026):** `/privacidad` en inglés con aviso de "traducción de referencia" y botón a la versión
    en español; `/consentimiento` traducida. Las dos aceptan `?lang=es|en`. El correo al adulto sale en el idioma
    de la app del menor y trae un botón para leerlo en el otro, que abre `/consentimiento` en ese idioma
    (decisión del 5 oct 2026, RF-I6 actualizado en la spec 12). Notificaciones de recordatorios, pendientes de
    listas, solicitudes e invitaciones en el idioma de la app; los avisos ya programados se rehacen al cambiarlo.
- [x] T197 Nobi coral, el vigesimoprimero. Imágenes en sus dos variantes reescaladas a
  512 px como el resto (llegaban a 1254, que son ~1.3 MB por archivo al bundle), entrada en
  `constants/nobi.ts` entre el rojo y el rojo oscuro —donde cae su matiz en la rueda— y su
  color en `people-colors.ts`, **al final de la lista**: ese orden es el del reparto
  automático y se deriva en cada render, así que meterlo en medio le habría cambiado el
  color a contactos que ya tenían el suyo.
  El hex del PNG es `#F58466`, pero da 2.24:1 sobre el fondo claro y la paleta exige 3:1
  porque aquí el color significa quién es cada persona (kavi-design §5). Se usa `#DA6C50`,
  el color más parecido que cumple las tres reglas: queda a 9.0 de distancia perceptual del
  original —bajo el 13 en que dos colores se confunden, o sea el mismo coral a la vista— y
  contrasta 3.01:1 sobre papel y 5.52:1 sobre tinta. Es lo que ya se hacía con "blanco" y
  "negro", que son grises con matiz por la misma razón. Dep: —

- [x] T202 Revisar los 21 colores de la paleta de personas con criterio de diseño, no solo
  de cumplimiento. Hoy se eligieron para pasar contraste y distancia mínima, y el resultado
  es que varios se parecen demasiado entre sí y otros no representan el color que el Nobi
  tiene en mente —el color es la personalidad de cada quien, y "morado claro" y "lila" no se
  distinguen al verlos juntos—. Va con licencia para **cambiar lo que dice `kavi-design`**
  si hace falta: el umbral de 13 de distancia perceptual es el mínimo para no confundirse,
  no una meta de diseño, y subirlo obligaría a repartir mejor los matices. Conviene hacerlo
  de una sola vez y contra los 21 PNG a la vista, no color por color. Dep: T197

- [x] T203 La barra de personas del calendario, pensada para muchos contactos. Hoy ya es un
  carrusel horizontal, pero muestra **todos** los que comparten calendario: con veinte o más
  hay que deslizar a ciegas hasta dar con quien buscas. Pasa a mostrar los **frecuentes o
  recientes** (~20 como tope) y al final del carrusel un botón de tres puntos que abre la
  lista completa **de la A a la Z**, con una lupa arriba para buscar por nombre o usuario.
  Falta decidir qué cuenta como "frecuente": lo más honesto sin inventar telemetría es
  ordenar por la última vez que superpusiste su calendario, que ya es un dato que la app
  tiene a la mano. El buscador puede reutilizar `search_profiles`, que ya resuelve correo y
  `@usuario` (RF-S1). (RF-S7, RF-S8, RF-S15) Dep: —
  **Hecho (5 oct 2026, RF-S15b):** "frecuente" = la última vez que superpusiste a esa persona, guardada en el
  dispositivo (`overlayRecientes` en `preferences-store`, tope de 100). La barra muestra 20 (`lib/people-bar.ts`):
  recientes primero, los demás de la A a la Z, y quien está superpuesto siempre se ve. "···" abre la lista
  completa con buscador **local** por nombre o @usuario sin acentos; no hace falta `search_profiles`, porque solo
  se busca entre los contactos que ya comparten calendario. La hoja queda abierta para elegir a varios.

- [x] T232 Fecha de la lista completa (RF-L23). Columna `lists.due_date` (`date`, flotante),
  botón de calendario en la barra de la lista y una línea bajo el título con la fecha, en el
  acento de aviso si ya pasó y con una X para quitarla. En la rejilla del inicio se añade al
  final del subtítulo. No toca las fechas de los elementos. Dep: T200
- [x] T232b Días de la semana libres en la hoja de repetición: además de los presets, siete
  chips (L M M J V S D) que arman `FREQ=WEEKLY;BYDAY=…`, para "lunes, miércoles y jueves".
  Sustituye al preset "Una vez por semana", que era el mismo con un solo día. Dep: T208

- [x] T233 Hoy (RF-L24). Pantalla `(app)/today` con lo que vence hoy y lo atrasado en dos
  grupos separados, más las listas cuya fecha completa ya llegó, y un "Pasar todo a hoy"
  que reprograma lo vencido de una vez. No hace falta backend nuevo: son las mismas dos
  consultas que ya alimentan la franja del día. Dep: T212, T232
- [x] T234 Algún día (RF-L25). Misma pantalla, segunda pestaña: los pendientes **sin fecha**
  agrupados por lista, cada uno con un botón que les pone día ahí mismo. Quedan fuera los
  de las rutinas, que no esperan a que nadie los agende. Método nuevo `listUndated` en los
  dos backends. Entradas a las dos vistas arriba del inicio de Listas. Dep: T233

- [x] T235 Inicio y fin de una rutina (RF-L19b). En la hoja de repetición, con la regla
  puesta: "Empieza" y "Termina en una fecha", igual que en las actividades. Se conservan al
  cambiar de frecuencia, y elegir una opción ya no cierra la hoja salvo "No se repite". Sin
  cambios en la base: `recurrence_start` ya existía y el fin va en el `UNTIL` de la regla.
  Dep: T208
- [x] T236 Rutinas en el calendario (RF-L26). Una pieza por rutina y día con su avance:
  fila en la franja del día, chip ○✓ en mes y agenda. Los días se calculan con la regla
  (`rutinasEnRango`) y el avance sale de `listRunsByDateRange`, una sola consulta de solo
  lectura. Tocar un chip de lista en la agenda ahora abre su lista en vez del aviso de "no
  se edita desde aquí". Dep: T208, T235
- [x] T237 Panel de listas a la izquierda en la vista diaria de web (RF-L27). Con ventana
  de 900 px o más, la franja pasa a un panel lateral con lo del día arriba y un acceso
  rápido a todas las listas abajo; la rejilla toma el resto. La franja y el panel comparten
  los mismos renglones (`DayItemsList`). Dep: T236

## Fase G — Fitness v2 (spec 07 v2)
Plan y decisiones en `docs/gym/AUDITORIA.md`. Cada fase cierra con typecheck, lint y prueba manual en la app; las pruebas automáticas que falten se apuntan en `reports/pruebas-pendientes.md` (decisión D8).

- [x] T238 Auditoría del módulo y spec 07 v2. La constitución no se toca (decisión D1); la
  tensión con P2/P8 queda reconocida en la spec. Dep: —
- [x] T239 Migración `gym_v2` (RF-F11 – RF-F16, RF-F58): catálogo `exercises`,
  `user_exercise_prefs`, `exercise_groups`, `workout_sets`, `set_segments`,
  `workout_streak_events`, más columnas nuevas en `workouts` y `workout_exercises`. Solo
  agrega; el texto de v1 queda intacto. `owner_id` denormalizado con trigger de herencia,
  así toda política es `owner_id = auth.uid()` y no se repite la trampa del `RETURNING` de
  Lists. Verificada contra Postgres real (PGlite) con todas las migraciones desde cero: corre
  dos veces, rellena dueños, RLS entre dos usuarias y upsert sin duplicar. De paso, `grants.sql`
  ya no rompe un `db reset` desde cero. Dep: T238
- [x] T240 Tipos de dominio, contrato y los dos backends: series con segmentos (`saveSets`
  por upsert), borrado suave que suelta la actividad, restaurar ejercicio, lista y nombres
  sin traer todo el historial, y la conversión de v1 (`listLegacyExercises`,
  `markLegacyConverted`). Corrige tres bugs de v1: duplicar perdía el nombre de la sesión; la
  duración del encabezado no se actualizaba; el autocompletado ordenaba distinto en demo y en
  Supabase. Dep: T239
- [x] T241 `lib/gym/`: unidades, RPE↔RIR, e1RM (Epley/Brzycki), volumen por tipo de
  ejercicio, detección de PRs contra el historial sin la serie misma, UUID en el cliente sin
  dependencias, y el parser del texto de v1 (convierte lo inequívoco, no adivina lo ambiguo).
  Con pruebas. Dep: —
- [x] T242 Catálogo de 530 ejercicios (el Apéndice A completo, con nombre en inglés, alias y
  músculos por familia; equipo, lateralidad y tipo de registro inferidos del nombre con
  excepciones a mano). Una sola fuente, `constants/exercise-catalog.ts`, alimenta al demo y a
  la migración de siembra que genera `pnpm db:seed-exercises`; una prueba falla si se
  desincronizan, y los ids salen del slug, así que son los mismos en demo y producción.
  Búsqueda sin acentos y por alias/slang que solo empareja al inicio de palabra, con recientes y
  favoritos primero; selector virtualizado con filtros por músculo, equipo, patrón y tipo;
  personalizados al vuelo y archivables; favoritos. Ya se usa desde la pantalla actual de
  entrenamiento (botón junto al nombre). `matchCatalog` deja listo el ligado de nombres de v1
  (RF-F63), que corre en G3 junto con la conversión. **El detalle del ejercicio (RF-F26) pasa
  a G3**: sin series registradas no tiene historial que mostrar. (G2, RF-F20 – RF-F25) Dep: T240
- [x] T243 Logger en vivo (G3, RF-F17 – RF-F19, RF-F26 – RF-F38, RF-F63). La pantalla de
  sesión se reescribe: fila `# · Anterior · kg · Reps · RIR · ✓`; series que nacen prellenadas
  (repetir es solo ✓) y "Anterior" que copia de un toque; teclado propio con ± y modo contador;
  columnas según lo que mide el ejercicio (peso, peso corporal, I/D en unilaterales, tiempo,
  distancia); + drop, + mini-serie, parciales y tipo de serie en el menú de la fila; deslizar
  para borrar o duplicar en nativo. **Sin esperar al servidor**: cada serie va primero a una
  cola en el dispositivo y se envía por detrás, con reintento y recuperación tras un cierre.
  Descanso guardado como hora de fin, ±15 s, con notificación local que ya no se borra al
  sincronizar los recordatorios. PRs en vivo contra el historial y contra las series previas
  de la sesión; vibración en Android. Discos, rampa de calentamiento y 1RM. Peso corporal del
  día. Terminar/Descartar con resumen. Las sesiones nuevas nacen "en curso" y Fitness ofrece
  retomarlas. La conversión de v1 corre al abrir Fitness o una sesión y liga los nombres al
  catálogo. Detalle del ejercicio con mejor serie, peso máximo y gráficas de e1RM y volumen.
  Ajustes de gimnasio en Perfil (unidad, RIR/RPE, fórmula, descanso, % del drop).
  "+ Ejercicio" pasa por el selector, así que ya no quedan ejercicios vacíos (bug 3 de v1).
  **Pendiente**: reordenar con arrastre (por ahora Subir/Bajar en los menús) y el borrador de
  RF-F9 en el formulario de actividad, que sigue con texto libre (la conversión lo convierte
  después). Dep: T242
- [x] T244 Edición de sesiones pasadas (G4, RF-F39 – RF-F42). La misma pantalla del logger:
  deshacer y rehacer (las acciones de varias series, como unir o el calentamiento, son un solo
  paso); separar un drop en series; unir una serie con la siguiente como drop o rest-pause;
  mover una serie a otro ejercicio de la sesión; hora y duración editables en sesiones
  terminadas (cambiar la hora mueve la sesión entera y conserva la duración). Tocar una
  sesión terminada la marca "editado" una vez, y se ve en el encabezado y en el historial.
  Los PRs se recalculan solos porque se derivan de los datos. La duración de una sesión de
  v2 es de inicio a fin; la suma por ejercicio queda solo para las de v1. Agrupar y
  desagrupar ejercicios llega con las agrupaciones (G5). Dep: T243
- [x] T245 Intensificadores, agrupaciones, protocolos y modificadores (G5, RF-F43 – RF-F48).
  Hoja de los 24 intensificadores con buscador, descripción y "cómo se hace"; elegir uno
  transforma la serie (21s → tres tramos de 7, myo-reps → activación + mini-series, BFR →
  30-15-15-15…) y son componibles. Detalles de la serie: fallo, ROM, lado, tempo, lastre,
  asistencia, cadenas, déficit, bandas, pines, equipo y spotter, con avisos suaves que no
  bloquean. Agrupaciones (superserie, circuito y las otras siete) con etiquetas A1/A2: en vivo
  no se descansa entre ejercicios del grupo y el descanso corre al terminar la ronda. Los 14
  protocolos generan las series con objetivos; EMOM, Tabata, AMRAP por tiempo y densidad
  traen timer de intervalos (vibra al cambiar de fase en Android). Detalle de cómo se
  registra cada uno en `docs/gym/intensificadores.md`. Pendiente: elegir la variante de un
  drop mecánico desde el tramo, y un aviso sonoro en el timer (pediría una librería de
  audio, decisión D5). Dep: T243
- [x] T246 Notas en todos los niveles y nota fija por ejercicio (G6, RF-F49 – RF-F53). Dep: T243
- [x] T247 Modo Gymrat: Modo serio, trato elegible, PRs, logros, Racha de Hierro en pausa,
  resumen y volumen por músculo (G7, RF-F54 – RF-F60). Dep: T243
- [x] T248 Calidad, accesibilidad, rendimiento y docs del módulo (G8). Incluye agregar `expo-haptics`
  (háptico en iOS) y `expo-audio` (aviso sonoro de los timers): son gratuitas y oficiales de Expo,
  pero piden recompilar la app nativa, así que van juntas al final para recompilar una sola vez
  (decisión D5, revisada el 4 oct). Dep: T242 – T247

### Pendientes del upgrade de fitness
- [x] T250 Arrastrar para reordenar series y ejercicios en el logger (RF-F33). Hoy: "Subir" y
  "Bajar" en los menús. Dep: T243
- [x] T251 El borrador del formulario de actividad usa el componente del logger (RF-F9), no el
  editor de texto de v1. Dep: T243
- [x] T252 Drop mecánico: elegir la variante del ejercicio en el tramo (`variant_exercise_id`).
  Dep: T245
- [x] T253 Glosario contextual de fitness: fuente única de términos, explicación al tocar un término
  y pantalla Glosario con búsqueda (RF-F64). Dep: T248
- [x] T254 Marcar las estimaciones con "≈" y "estimado" en todo el módulo (RF-F65). Dep: T248

### Fitness con datos de salud (spec 11)
- [x] T255 Spec 11 y enmienda a la constitución (P5, P8). Dep: —
- [x] T256 Contrato `HealthApi` con implementaciones web (no disponible), demo (datos de ejemplo) y la base
  móvil "no disponible" mientras no haya adaptador (RF-H1, RF-H4). Dep: T255
- [x] T257 Fitness con dos partes, Ejercicio y Actividad; Actividad con estados web, sin plataforma, sin
  permisos y con datos; procedencia en cada valor (RF-H2 – RF-H5, RF-H7). Dep: T256
- [x] T258 Relación entre sesiones externas y de KAVI (RF-H6): función pura y su uso en Actividad y en el
  historial. Dep: T256
- [x] T259 "Datos de salud" en Perfil: estado y desconectar (RF-H8). Dep: T256
- [x] T260 Aviso de privacidad de KAVI, publicado y enlazado desde Perfil (S7). Lo revisa y aprueba Areli.
  Publicado en `/privacidad` (versión `v1-2026-10-05`, texto en `src/constants/privacy.ts`) con T264.
  Borrador en `docs/legal/aviso-de-privacidad.md`, con los datos que faltan marcados [PENDIENTE].
- [x] T261 Adaptador de Health Connect en Android: dependencias, permisos en contexto, totales y sesiones;
  recompilar y probar en un teléfono. Dep: T257, T260
  **Hecho (5 oct 2026):** `platform.android.ts`, plugin y permisos de lectura en `app.json`, `minSdk` 26.
  Probado en el emulador (Android 16, demo + `EXPO_PUBLIC_HEALTH_SOURCE=platform`): diálogo nativo con los
  cuatro permisos; permiso parcial (sin calorías) → pasos y distancia leídos, calorías "Sin permiso";
  Perfil dice qué está conectado; Desconectar retira los permisos (el diálogo vuelve a "0 of 4") y Actividad
  regresa a "Conecta tu actividad"; negar no rompe nada. **Falta:** ver números reales (el emulador no trae
  datos y `cmd healthconnect` no deja registros legibles por otra app) y la **declaración de Health Connect
  en Play Console** antes de publicar en Google Play (hasta 7 días + 5–7 hábiles, spec 11 §5).
- [x] T261b Los pasos se quedaban viejos en el APK (Samsung Health): Actividad relee Health Connect al volver a la
  app, al cambiar de día y cada 5 minutos a la vista; también relee los permisos. (spec 11 §3) Dep: T261
- [x] T261c Ayuda de Health Connect en Actividad: sale sola si KAVI puede leer pasos y no llegó ninguno en la
  semana, con lo que falta y "Abrir Health Connect"; si llegan, fila "¿No ves tus pasos?". (RF-H9) Dep: T261b
- [ ] T262 Adaptador de HealthKit en iOS, cuando exista la cuenta de Apple Developer. Dep: T261
- [x] T263 **Eliminar cuenta** desde la app y con un enlace web (RF-A12, aprobada el 5 oct 2026): migración
  `delete_my_account`, contrato en los dos backends, hoja en Perfil y página pública `/eliminar-cuenta`.
- [x] T264 **Edad y consentimiento** (RF-A13, aprobada el 5 oct 2026): "Antes de empezar" con fecha de nacimiento
  y aceptación expresa del aviso; menores de 16 no; de 16 a 17, aprobación de madre, padre o tutor **por correo**
  (Vercel + Gmail; el token lo genera solo el servidor). Incluye publicar el aviso en `/privacidad` (T260).
- [x] T265 **Duplicar y borrar series en web con botones visibles** (RF-F33, pedido el 5 oct 2026). En web no se
  puede deslizar una serie y las dos acciones solo estaban en el menú que abre el número, que no se descubre.
  Web ancho (≥ 600 px): botones de copiar y borrar al final de cada serie. Web angosto: un "⋮" que abre el menú
  de la serie (ahí están Duplicar y Borrar serie); dos botones de 44 px sacaban de la fila el número. Borrar
  conserva "Deshacer". En el teléfono no cambia: deslizar y el menú del número.

### Feedback del 5 oct 2026 (spec 07, §10 y §10b)
- [x] T266 Ajustes de Fitness en Fitness: ⚙ en el encabezado abre "Ajustes de Fitness" (unidad, esfuerzo,
  fórmula, descanso, drop, sonido, Modo serio, cómo te hablo y datos de salud) y se quitan de Perfil. La ruta
  que cita el aviso de privacidad cambia (errata, sin subir versión). (RF-F67, RF-H8) Dep: —
  **Hecho (5 oct 2026):** pantalla `/(app)/fitness-settings` en tres grupos (Registro, Humor y trato, Actividad);
  `FitnessSettings` pasó de Perfil a `components/fitness/fitness-settings.tsx`.
- [x] T267 Bento en la pestaña Ejercicio: empezar, racha, esta semana, músculos de la semana, logros y
  glosario; historial debajo; 2 columnas en celular, 4 en ancho y lado a lado desde 1024 px. (RF-F66) Dep: T266
  **Hecho (5 oct 2026):** `components/fitness/fitness-bento.tsx` y `lib/gym/week.ts` (sesiones, volumen y grupos de
  la semana, calculados del historial). Historial y notas en una sola lista para que el buscador no pierda el
  foco. La racha en pausa va arriba del mosaico a todo lo ancho.

### Feedback del 7 oct 2026 (spec 10)
- [x] T268 Listas fluidas: agregar, palomear, editar, borrar y reordenar se ven en el acto
  (caché optimista; un solo viaje al servidor al agregar —id y orden del cliente, dueño de la
  sesión local—). Tocar el texto lo edita en el sitio; mantener presionado sin mover abre los
  detalles; mantener y arrastrar reordena. (RF-L5, RF-L7, RF-L13c) Dep: —
  **Hecho (7 oct 2026):** `useListMutations` escribe en la caché antes del servidor (agregar, palomear, editar,
  borrar, subir/bajar, soltar y la vuelta de una rutina), deshace si falla y recarga una sola vez al terminar el
  último cambio. `addItem` manda id y orden del cliente; `dueñoActual` lee `getSession` (local) en vez de
  `getUser` (red). Renglón editable en el sitio; `DraggableRows` con `onHold` (350 ms, háptico al despegar); en
  web, botón ⋯ para los detalles. Probado en el demo (web a 390 px y Android en el emulador): agregar ~40 ms,
  palomear ~100 ms; el foco se queda en el campo con la ✓ del teclado.

### Feedback del 9 oct 2026 (spec 06, 10 y 12)
- [x] T269 Pastillas del calendario sin el marco claro de "poco contraste": se queda solo en puntos y muestras
  sin texto. (RF-S15) Dep: —
- [x] T270 Selección múltiple en el inicio de Listas: mantener presionada una tarjeta la selecciona; tocar
  agrega o quita; barra con fijar, etiquetar, color, archivar y eliminar para todas. (RF-L28) Dep: —
- [x] T271 Fluidez: que una pestaña en segundo plano no se repinte sin necesidad mientras se usa otra (el
  calendario se repintaba entero al agregar en una lista) y agregar elementos sin trabas en el teléfono.
  (NFR-1, RF-L5) Dep: T268

### Feedback del 11 oct 2026 (spec 07)
- [x] T303 Protocolos en dos pasos y diez nuevos: elegir por objetivo (Fuerza, Hipertrofia, Resistencia, Por
  tiempo) con vista previa; ver las series que se crean y ajustar con − / + series, reps, minutos, rondas,
  trabajo/descanso, % de bajada, semana de 5/3/1 y el peso base; los valores se guardan en `protocol_config` y
  los usa el timer. Nuevos: 5 × 5, 5/3/1, pirámide doble, rampa al máximo, serie top + back-offs, E2MOM, Death
  by…, 100 reps, escalera descendente e intervalos a tu medida. (RF-F46) Dep: —

### Bugs reportados
- [x] T358 **Post-it en el teléfono: no se podía escribir; el teclado intentaba salir y se cerraba** (19 oct 2026).
  Causa: al abrirse el teclado la ventana del lector se encoge y el motor rearmaba las páginas del PDF
  (`reacomodarPdf`), lo que volvía a pintar el post-it y le quitaba el foco. Arreglo: mientras se escribe no se
  rearma (se hace al terminar, `acomodarAlTamano` y `escribiendo()`), y en iOS el WebView deja mostrar el teclado
  sin toque directo (`keyboardDisplayRequiresUserAction={false}`). Reproducido y verificado en el demo encogiendo la
  ventana; falta probarlo en el teléfono. (RF-BH14) Dep: T289
- [x] T359 Tienda de stickers: tocar un sticker de un pack lo muestra en grande con su nombre, anterior/siguiente y
  cerrar. (RF-BH13b, pedido de Areli del 19 oct 2026) Dep: T338
- [x] T332 **Acomodar arrastrando: solo se movió un libro y los demás se abrían al agarrarlos** (13 oct 2026).
  Causa probable (web): las portadas son `<img>` y el navegador inicia su propio arrastre de imagen (o, en
  Safari del iPhone, el menú de "Guardar imagen"), que cancela el gesto; al soltar, el toque abría el libro.
  Arreglo: las imágenes de la web no se arrastran ni abren ese menú (`global.css` y `dragstart` cancelado en el
  layout raíz). En el demo el arrastre con mouse ya funcionaba; falta confirmarlo en el aparato donde pasó.
  (RF-BL7) Dep: T280
- [x] T272 **La ocurrencia borrada volvía tras algunos inicios de sesión** (9 oct 2026, serie del 1 al 9 de
  octubre, se borró solo el 9). Causa: el APK del 23 sep es anterior a T249 y no conoce los días excluidos; al
  iniciar sesión regeneraba la serie y recreaba el 9. Arreglo en la base: trigger `activities_skip_excluded`
  omite cualquier ocurrencia en un día excluido de su madre, según la zona guardada en `recurrence_tz`; la app
  la escribe al crear una serie y al excluir un día, y la completa en series viejas al regenerar. Probado con
  PGlite (9 casos, incluido el borde de zona horaria) y aplicado en producción. (RF-C8) Dep: T249
- [x] T249 **Una ocurrencia borrada de una serie vuelve a aparecer al recargar.** Reporte (4
  oct 2026): actividad de lunes a viernes con fecha de fin; se borró solo un viernes y al
  refrescar regresó. Causa probable: borrar "solo esta" elimina la fila, pero no queda registro
  de que esa fecha se excluyó, y `extendRecurrenceHorizon` —que corre cada vez que se abre el
  calendario— rematerializa las fechas que faltan después de la última ocurrencia existente
  (`materialize` solo salta las que ya tienen fila). Si la borrada era la última de una serie
  con fin, queda como hueco y se recrea. Arreglo: guardar las fechas excluidas en la madre
  (equivalente a `EXDATE`) y que `materialize` las respete en los dos backends; confirmar con
  una prueba que reproduzca el caso exacto antes de tocar nada. (RF-C8) Dep: —
- [x] T249a **Una serie con fecha de fin se cortaba a 90 días.** Reporte del 28 dic 2026: dos series hasta el 14 de mayo se veían solo hasta el 27 de marzo. RF-C8 dice que el horizonte de 90 días es para las series sin fin; ahora con fecha de fin se generan hasta esa fecha (tope de un año, que avanza solo), y al abrir el calendario se completan las que ya existían. (RF-C8)
- [x] T378 **Club de lectura en vivo: pasar el mando no lo pasaba, salir no se veía sin recargar, pasar hojas
  rápido le quitaba el mando a quien dirigía y la barra tapaba la página** (prueba con dos cuentas, 30 nov 2026).
  - **Causas:** al pasar el mando, mi "ya no dirijo" llegaba antes de que la otra persona lo tomara, y como
    nadie lo decía, el mando volvía a quien llevaba más tiempo (yo), que lo reclamaba. Además, al cargar los
    nombres del club el lector volvía a entrar al canal; `supabase.channel(tema)` devolvía el canal que se
    estaba cerrando y quedaba muerto, así que lo que hacía esa persona ya no llegaba. Quien dirigía cambiaba su
    presencia en cada hoja, y Realtime la cortaba al pasar muchas seguidas. El aviso de "está leyendo en vivo"
    pedía el canal de avisos que la misma persona ya escuchaba, y no salía.
  - **Arreglo:** el mando lleva un turno y quien lo pasa dice a quién (`cede`): gana el turno más alto, y
    mientras la otra persona lo toma ya es suyo. Entrar espera a que se cierre el canal anterior y el nombre no
    vuelve a entrar. La posición va como mucho cada 250 ms y la presencia cada 1.5 s. El aviso usa el canal
    abierto. La barra pasa a ser una pastilla arriba a la derecha que abre una hoja con las opciones.
  - Pruebas: `lib/library/__tests__/club-live.test.ts`, `hooks/__tests__/use-club-live.test.tsx`,
    `services/supabase/__tests__/club-live.test.ts` y el lector. Visto en el demo (375 px y 1280 px).
  (RF-BC10 – RF-BC14) Dep: T309
- [x] T379 **Biblioteca en el navegador del teléfono: no se podía desplazar con el dedo sobre un libro** (30 nov
  2026). Causa: gesture-handler le pone `touch-action: none` a lo arrastrable, y en web eso le quita el scroll a
  la página. Arreglo: `touch-action: pan-y` en la rejilla, las filas y el librero, y mientras de verdad se
  arrastra (tras la pulsación larga) se cancela el desplazamiento (`bloquearScrollWeb`). Vale también para el
  inicio y el detalle de Listas. Prueba: `components/lists/__tests__/scroll-web.test.ts`. (RF-BL7) Dep: T332
- [x] T382 **Portada del Journal: la foto que se sube a una polaroid no aparecía, el hueco se quedaba gris** (30 nov
  2026, navegador del teléfono). Causa: el lienzo pedía la dirección de R2 de la foto en cuanto entraba al documento y
  la usaba antes que la vista previa; con datos móviles llegaba antes de que terminara la subida, la imagen no
  cargaba y no se volvía a intentar. Arreglo: lo recién puesto se ve con su vista previa (como en el lector) y una
  foto que no cargó se reintenta en el motor (1.5, 3, 6 y 12 s). Prueba en `canvas/__tests__/canvas.test.tsx`.
  (13h RF-CC14) Dep: T343
- [x] T383 **Tira de película en la portada del Journal: al estirarla solo se separaban y encogían los tres cuadros**
  (30 nov 2026). Ahora los cuadros tienen tamaño fijo y caben más al alargarla (hasta 12), acostada si es más ancha
  que alta; las fotos de los cuadros ocultos se conservan. `cuadrosDePelicula` en `lib/library/canvas.ts` con las
  mismas medidas en el motor (`medidasDePelicula`), al exportar y en las miniaturas. Visto en el demo (estirada a 5
  cuadros y acostada). (13h RF-CC14) Dep: T343
- [x] T385 **Journal: el subrayado de un cuadro de texto se quedaba en su lugar al mover la caja** (2 dic 2026). Lo que se
  subraya escribiendo en un cuadro de texto o un post-it se guardaba en la página, aparte de la caja. Ahora va con la
  pieza (`locator.anchor`: su id y sus renglones en fracciones del ancho de la pieza) y se pinta dentro de ella: se
  mueve, gira y se estira con ella, y si se quita la pieza, se va su subrayado. Vale en cualquier PDF y en el Journal.
  Los subrayados hechos antes siguen en la página (no traen ancla): hay que quitarlos y volver a hacerlos. Visto en el
  demo; prueba en `lib/library/__tests__/annotations.test.ts`. (13c RF-BH7) Dep: T287, T289
- [x] T396 **Separadores: la pestaña se veía lejos del texto, cortada en el libro real y la del canto bajo la barra**
  (3 dic 2026, captura de Areli). En scroll y páginas de lado (EPUB) la pestaña salía de la orilla de la ventana, lejos
  de la columna de texto; en el libro real la hoja recorta lo que sale de ella y quedaba media pestaña dentro de la
  página, tapando el texto y con la palabra cortada (en un EPUB en libro real ni se pintaba); y la pestaña del canto del
  principio del libro se metía bajo la barra de arriba. Arreglo: la caja de la pestaña rodea la columna de texto de su
  renglón con 20 px de margen (`columnaDe`, sin salirse del área); en el libro real va entera por dentro, pegada a la
  orilla, con las esquinas redondas hacia adentro, y el EPUB la pinta en la hoja donde cae su renglón; el canto deja
  media pestaña de margen arriba y abajo. Visto en el demo con un EPUB a 1950 y 390 px. (RF-BH15) Dep: T290
- [x] T397 **Separadores en PDF: la pestaña seguía cortada y las del canto se encimaban** (3 dic 2026, segunda captura
  de Areli, un PDF en páginas de lado). T396 se vio solo con un EPUB: en el PDF, desde el recorte (T326) cada página va
  en un marco que recorta lo que sale, y la pestaña quedaba a la mitad. Y en el canto, dos separadores cercanos (p. 5 y
  p. 7 de 348) caían en el mismo lugar y se veían como uno. Arreglo: el recorte lo hace la página misma (`clip-path`
  en `acomodarEnMarco`) y las pestañas van en una capa del marco, así salen enteras del borde de lo que se ve; si la
  página llena el ancho (teléfono), van enteras por dentro. En el canto, `repartirEnCanto` deja 32 px entre centros y
  reparte hacia abajo (o hacia arriba al final del libro). Visto en el demo con un PDF a 1280 y 390 px en las tres
  formas de leer; prueba en `bookmark-rail.test.tsx`. (RF-BH15) Dep: T396, T326
- [x] T407 **El zoom del PDF no era fluido y al alejar se trababa** (21 dic 2026, Areli). Tres causas: mientras se
  pellizcaba solo crecía la página bajo los dedos (al alejar, se encogía sola con huecos); al soltar se borraban todas
  las páginas y se volvían a pintar desde cero (pantallazo en blanco, y al alejar más páginas de golpe); y acercada, cada
  página se dibujaba hasta en ~30 millones de pixeles. Arreglo en el motor: la vista previa escala toda la pista con
  `scale` (un cambio por cuadro, origen bajo los dedos también en páginas de lado); al soltar, las páginas toman su
  tamaño nuevo con el dibujo anterior estirado y se repintan nítidas por detrás (`repintarAlNuevoZoom`), soltando las
  que dejan de verse; y un tope de 8 millones de pixeles por página (`MAX_PIXELES_POR_PAGINA`). Visto en el demo con
  Ctrl + rueda en scroll y páginas de lado y con un pellizco de dos dedos simulado (390 px, pantalla 3×): sin páginas en
  blanco. En el teléfono llega con el próximo APK. (13c RF-BH1) Dep: T288
- [x] T409 **Aviso de seguridad de Gradle en el build de EAS** (GHSA-586q-8676-p43g, 21 dic 2026, Areli): el `android/`
  que genera Expo trae Gradle 9.3.1. El build no usa `kotlin-dsl` (lo único en riesgo según el aviso), pero el plugin
  `plugins/with-gradle-version.js` lo sube a 9.9.4 (misma versión mayor, AGP 8.12) con su `distributionSha256Sum`.
  Probado con `expo prebuild`; se confirma compilando el siguiente APK.
  **28 dic 2026:** el APK falló con 9.9.4 (su Kotlin 2.4 rompe los plugins de Gradle de React Native 0.86 y Expo, que
  compilan con Kotlin 2.1). Se cambia a **8.14.9**, la otra versión con el arreglo; probado en local con JDK 17.
- [x] T398 **Recuperar la contraseña no funcionaba** (20 dic 2026, reporte de Areli desde la web). El correo traía un
  enlace a `/reset-password`, una página que la app no tiene, y Supabase tenía como sitio `http://localhost:3000` sin
  direcciones permitidas: el enlace terminaba en localhost. Arreglo: la recuperación va con código de 6 dígitos como el
  alta (`verifyRecoveryCode`, `verifyOtp` tipo `recovery`), en dos pasos en `forgot-password` (correo → código y
  contraseña nueva), con el guard detenido hasta fijarla (`setSignUpPending`) y la sesión cerrada si se sale antes.
  Plantilla `supabase/templates/recovery.html` con el código; en Supabase, sitio `https://kavi-proyecto-is.vercel.app`
  y direcciones permitidas de la web, `kavi://` y localhost:8081. Pruebas en `forgot-password.test.tsx` y en los
  servicios Supabase y demo. (RF-A7) Dep: T031
- [x] T398b **El correo con el código no tenía dónde escribirse** (20 dic 2026, Areli). Quien pedía el código desde
  una versión anterior (la app del teléfono sin actualizar, o la web abierta antes de publicar) veía "te llegará el
  enlace" y luego un correo con un código sin campo dónde ponerlo. Arreglo: el correo trae además el botón "Cambiar mi
  contraseña", que abre `/forgot-password?email=…&code=…` en la web con el correo y el código ya puestos
  (`datosDelCorreo`); solo falta escribir la contraseña nueva. Plantilla subida a Supabase. (RF-A7) Dep: T398
- [x] T398c **Recuperar la contraseña en tres pantallas, como en el mercado** (20 dic 2026, pedido de Areli): correo →
  código → contraseña nueva. `CodeInput` (seis cuadritos sobre un solo campo: pegar y el autollenado del teclado
  funcionan) que verifica solo al completarse; reenviar con cuenta regresiva de 60 s (`useCountdown`,
  `RESEND_SECONDS`), "Usar otro correo" y "Cancelar" en el último paso (cierra la sesión). El botón del correo verifica
  solo al abrir. El paso del código del alta usa los mismos cuadritos y la misma cuenta regresiva. (RF-A7, RF-A8) Dep: T398b

## Fase L — KAVI Library (spec 13, aprobada el 12 oct 2026)
Se diseña y desarrolla **aparte**: el módulo vive oculto (fuera de Más y de la barra) hasta la etapa L7.
Decisiones B1–B9 aprobadas el 12 oct 2026 (T274); ver la tabla de la spec 13 §9.

### L0 · Spec y cimientos
- [x] T273 Spec 13 en seis partes: general (`13-library.md`), librería (13a), formatos y formas de leer (13b),
  herramientas sobre la página (13c), fichas (13d) y creaciones por capas (13e). Borrador del 9 oct 2026.
  Dep: —
- [x] T274 Aprobar las decisiones B1–B9 con Areli; con B1, enmienda a la constitución (P8, y las excepciones de
  P5: Apple Pencil, horizontal obligatoria, diccionario) y alcance en la spec 01. Dep: T273
  **Hecho (12 oct 2026):** B1 oculto hasta L7 · B2 Supabase con 50 MB por archivo y 500 MB por persona · B3 todo
  lo de oficina se convierte a PDF · B4 diccionario mixto gratis · B5 mantener presionado · B6 horizontal
  obligatoria · B7 voz del sistema (voz propia, al largo plazo) · B8 Biblioteca / Library · B9 Moderno/luxury y
  Cottagecore con dragones.
- [x] T275 Datos: migración con `library_items`, `library_shelves`, `library_shelf_items`, `library_annotations`,
  `library_card_templates`, `library_cards`, `library_pages`, `library_fonts` (todas con RLS por dueño) y bucket
  privado de Storage con sus políticas; contrato `LibraryApi` en Supabase y en demo. (spec 13 §6) Dep: T274
  **Hecho (12 oct 2026):** migración probada con PGlite (22 casos: aislamiento entre personas, tope, 50 MB,
  cascada) y aplicada en producción; `LibraryApi` en `services/supabase/library.ts` y `services/demo/library.ts`;
  eliminar la cuenta borra antes los archivos de la biblioteca.
- [x] T276 Módulo oculto: ruta de laboratorio `/(app)/library` con aviso "En desarrollo", espacio usado y
  estado vacío; se entra desde Perfil → En desarrollo, fuera de Más, de la barra y de `constants/modules`
  hasta L7. (spec 13 §4) Dep: T274

### L1 · Núcleo: librería y leer PDF/EPUB
- [x] T277 Librería con vistas de portadas y lista; vista recordada. (RF-BL1, RF-BL3, RF-BL4) Dep: T275, T276
  **Hecho (12 oct 2026):** rejilla de portadas 2:3 (2 columnas en teléfono, hasta 6 en web) con portada generada
  en un color de los Nobi cuando no hay imagen; lista con portada chica y avance ("p. 120 de 340", "%",
  "Terminado"); la vista se guarda en las preferencias del dispositivo. Abrir una pieza llega con T279.
- [x] T278 Importar PDF y EPUB: metadatos, portada (o generada), color dominante, rechazo con candado.
  (RF-BL11 – RF-BL14) Dep: T275
  **Hecho (12 oct 2026):** el + elige el archivo (`expo-document-picker`) y una hoja deja corregir título,
  autores y géneros; EPUB con `fflate` (OPF, portada, DRM), PDF con `pdf-lib` y la prueba de contraseña vacía
  del estándar (`@noble`), color dominante con `expo-image-manipulator`. Se guarda la fila primero (tope en la
  base) y luego los archivos; si la subida falla, se borra la pieza. Metro resuelve `tslib` a su versión ES
  (con la de `pdf-lib` la app no cargaba). Módulos nativos nuevos: el APK se recompila (Expo Go ya los trae).
- [x] T313 Archivos de Library en Cloudflare R2 (enmienda a B2): función de Vercel `api/library-files` que revisa
  la sesión y la pieza y firma direcciones temporales para subir (tamaño fijado), leer y borrar; `LibraryApi`
  de Supabase sube y baja directo con ellas; CSP de la web con el dominio de R2; quitar el bucket `library` de
  Supabase cuando esté vacío. Lo de Areli: cuenta de Cloudflare, bucket, token y CORS de R2 y variables en
  Vercel. (spec 13 §5, §9 B2) Dep: T278
  **Código listo (12 oct 2026):** `api/library-files.ts` (subir, leer, borrar pieza, fuente o cuenta; tamaño
  firmado; errores con código traducido en la app), `LibraryApi` de Supabase y las fuentes sobre R2, CSP con
  `*.r2.cloudflarestorage.com`; firma comparada con botocore. Falta para marcarla: que Areli cree el bucket y
  las variables, y probar de punta a punta en producción (subir, leer, borrar).
  **Probada en producción por Areli (20 oct 2026):** subir, ver la portada, leer y borrar, todo bien.
- [x] T279 Motor de lectura web (pdf.js y foliate-js) en WebView y en web; lectura en scroll; avance y barra de
  página; buscar dentro; al abrir un PDF por primera vez, su primera página se guarda como portada (con su
  color dominante) en lugar de la generada (RF-BL12). (RF-BR1, RF-BR2, RF-BR4, RF-BR6, RF-BR9, RF-BR10)
  Dep: T278, T313
  **Hecho (13 oct 2026):** motor en `public/reader/` (pdf.js *legacy* + foliate-js, copiados en `postinstall`),
  iframe en web y WebView en el teléfono, protocolo de mensajes con pruebas; lector `/(app)/book/[id]` con
  avance guardado al detenerse, barra para saltar, búsqueda sin acentos y errores claros; tocar un libro lo
  abre; portadas de PDF dibujadas por un motor invisible (también las de libros ya subidos). Seguridad de la
  web: CSP propia de `/reader/` y COEP `credentialless` para las portadas de R2. Probado en el navegador con
  PDF y EPUB; falta probarlo en un teléfono (WebView).
- [x] T280 Libreros propios, orden, filtros (incluido color) y buscador. (RF-BL5 – RF-BL10, RF-BL18) Dep: T277
  **Hecho (13 oct 2026):** libreros como pestañas con color e icono; crear, editar, eliminar (los libros se
  quedan) y reordenar en "Administrar libreros"; "Agregar a librero" desde el menú de cada libro y desde la
  selección, y "Quitar de este librero". Buscador sin acentos; orden recordado; filtros de fecha, género,
  autor y color de portada con chips. A pedido de Areli, **los libros se acomodan arrastrando también en
  "Todos"**: `sort_order` en `library_items` (migración aplicada en producción), "Como los acomodé" como orden
  de omisión. En web, la imagen de portada ya no se arrastra sola (cancelaba el gesto). Pendiente: con cientos
  de libros, la rejilla que se arrastra no es virtualizada (NFR-3); se revisa si la librería crece tanto.
- [x] T281 Menú de cada pieza y selección múltiple. (RF-BL15 – RF-BL17) Dep: T280
  **Hecho (13 oct 2026, antes que T280 por decisión de Areli):** botón ⋯ en cada pieza con Abrir, Editar datos
  (título, autores, categoría con sugerencias, géneros), Seleccionar y Eliminar (confirma y avisa qué se borra);
  mantener presionado selecciona con palomitas, y con varias se cambia la categoría o se eliminan; "Atrás" de
  Android sale de la selección. Lo que depende de otras tareas se agrega con ellas: agregar o mover a librero
  (T280), ver su ficha (L4) y cambiar portada (T314).
- [x] T314 Cambiar portada: desde el menú de la pieza, subir de galería, cámara o archivo; en web, arrastrar y
  soltar o pegar con ⌘V / Ctrl+V; en teléfono, pegar una imagen copiada; vista previa 2:3 con su color; "Volver
  a la original". (RF-BL23, 13 oct 2026) Dep: T281, T279
  **Hecho (13 oct 2026):** portada propia aparte de la del archivo (migración aplicada en producción y probada con
  PGlite), imagen reducida a 1200 px y en JPEG, función de R2 que la acepta; probado en el navegador elegir
  archivo, arrastrar, pegar y volver a la original. Módulos nativos nuevos (`expo-image-picker`,
  `expo-clipboard`): el APK se recompila; Expo Go ya los trae.
- [x] T315 Sagas: datos (`library_series`, saga y número en la pieza, con RLS), asignarlas al editar o a varios a
  la vez, proponerlas desde el EPUB, ajuste "Apiladas / Sueltas" recordado, orden y filtro por saga, ofrecer el
  siguiente al terminar. (RF-BL24 – RF-BL26) Dep: T280, T281
  **Hecho (13 oct 2026):** migración probada con PGlite (6 casos) y aplicada en producción; saga y número al
  importar (propuestos desde EPUB 3 o Calibre), al editar y en la selección ("Poner en saga", numerados en el
  orden en que se eligieron); sueltas con "Saga #n" o apiladas en pilas que se abren en orden de número; orden y
  filtro por saga; el lector ofrece el siguiente al llegar al 100 %.
- [x] T316 Libros enlazados: `library_links` con RLS, enlazar con tipo (precuela, secuela, spin-off, mismo
  universo, relacionado) y verlos desde los dos lados en "Detalles"; libro ↔ cuaderno o diario cuando existan
  las creaciones. (RF-BL27) Dep: T315 (la parte de creaciones, T297)
  **Hecho (13 oct 2026), salvo libro ↔ cuaderno (espera a T297; el tipo `notes` ya existe en la base):**
  migración probada con PGlite (7 casos) y aplicada en producción; "Detalles" en el menú de cada libro con sus
  datos, "Leer" y los libros enlazados leídos desde los dos lados; enlazar en dos pasos con búsqueda; quitar
  un enlace; una pareja enlazada no se vuelve a ofrecer.
- [x] T328 Alto de los lomos: ajuste "Variado / Todos iguales" en "Ordenar y filtrar"; los tomos de una saga
  siempre miden lo mismo; con imagen de lomo, el ancho sale de la imagen a ese alto (ya no el alto del
  grosor). (RF-BL2b, enmienda a RF-BL2 y RF-BL20; pedido de Areli del 13 oct 2026) Dep: T282, T311, T315
  **Hecho (13 oct 2026):** `altoDeLomo`/`anchoDeLomo`/`medidaDeLomo` en `lib/library/spines.ts`; la
  proporción de cada imagen la avisa el lomo al cargar (`store/spine-ratios-store.ts`) y el librero reparte
  las repisas con ese ancho. Preferencia `librarySpineHeights` en el dispositivo.
- [x] T331 Acomodar lomos aparte de las portadas (arrastrar en el librero) y acomodos guardados con nombre,
  por vista y por lugar. (RF-BL7b, enmienda del 13 oct 2026, pedido de Areli) Dep: T280, T282
  **Hecho (14 oct 2026):** migración `20261014100000_library_layouts.sql` (probada con PGlite: 15 casos),
  `DraggableShelf` con `destinoEnRepisas`, `spine_order` en el orden manual (`ordenManualDe`), sección
  "Acomodos guardados" en Ordenar y filtrar; Supabase y demo.
- [x] T310 Más datos del libro (editorial, lugar, edición, capítulos, sinopsis): columnas nuevas, "Más datos" al
  importar y al editar, y lo que proponga el OPF. (RF-BL19, de KAVI Reader) Dep: T278, T281
  **Hecho (13 oct 2026):** cinco columnas opcionales con topes (migración probada con PGlite); sección plegable
  "Más datos" al importar y al editar; el EPUB propone editorial y sinopsis (sin HTML); Detalles las muestra.
- [x] T312 Encabezado de la librería con el wordmark KAVI Library y saludo con el nombre. (RF-BL22, de KAVI
  Reader) Dep: T277
  **Hecho (13 oct 2026):** `Wordmark` acepta el nombre de un módulo en la fuente del eslogan; encabezado con
  regresar, "KAVI Library" (título para el lector de pantalla) y "Qué gusto verte de nuevo, <primer nombre>".

### L2 · Formas de leer
- [x] T311 Portada, lomo y contraportada con imagen y color propios, y cuentagotas para elegir cada color.
  (RF-BL20, RF-BL21, de KAVI Reader) Dep: T278, T281
- [x] T282 Vista de librero con lomos sobre repisas (con la imagen del lomo si la hay). (RF-BL2) Dep: T277, T311
- [x] T283 Páginas de lado y cambio de forma de leer sin perder la posición. (RF-BR7, RF-BR8) Dep: T279
- [x] T284 Libro real a pantalla completa con la hoja que se dobla en 3D (como FlipHTML5): en vertical una
  página, en horizontal dos (la portada sola a la derecha, luego en pares); arrastrar la esquina con
  StPageFlip dentro del motor (antes Skia + Reanimated; cambiado el 13 oct, ver 13b §4), para PDF y EPUB; sin
  animación con movimiento reducido. En web, la `Permissions-Policy` de `vercel.json` tiene que
  permitir `fullscreen=(self)` (hoy lo bloquea). (RF-BR5, B6 enmendada el 13 oct) Dep: T283
- [x] T284b Pasar de página sin botones: 20 % de cada borde, centro para mostrar u ocultar los controles,
  deslizar; en web, *trackpad* hacia los lados (una página por gesto), flechas, Re Pág / Av Pág y espacio;
  seleccionar texto nunca pasa de página. (RF-BR7b) Dep: T283 — Hecha junto con T283 y T284 (motor
  `public/reader/engine.js`); falta probar el deslizar con el dedo en un teléfono.
- [x] T285 Sin conexión: archivo guardado en el dispositivo y cola local de anotaciones; empaquetar el motor de
  lectura dentro de la app (hoy el teléfono lo carga de la web). (RF-BR3) Dep: T279
- [x] T318 Tiempo de lectura: cronómetro que suma por libro (pausa en segundo plano o tras 5 min sin tocar
  nada), sesiones guardadas (`library_reading_sessions` con RLS) y resumen por libro y de la biblioteca:
  sesiones, tiempo total, promedio, días y horas. (RF-BR11 – RF-BR13, idea de Areli del 13 oct 2026) Dep: T279
  **Hecho (14 oct 2026):** migración probada con PGlite (9 casos) y aplicada; `lib/library/reading-time.ts`
  (cronómetro y resumen), `hooks/use-reading-sessions.ts` (sesión con guardado cada minuto por la cola),
  señal `activity` del motor, nota en la barra del lector, resumen en Detalles y hoja "Tiempo de lectura".

### L2b · Más para leer (spec 13g, aprobada el 2 dic 2026)
- [x] T319 Kindle sin candado (MOBI, AZW3), FB2 y CBZ con foliate; DRM rechazado con su motivo. (RF-BX1, RF-BX2) Dep: T278
  **Hecho (2 dic 2026):** `lib/library/import/{kindle,fb2,comic}.ts`, `lib/library/formats.ts`, migración
  `20261202100000_library_more_formats.sql` (PGlite: 9 casos). Visto en el demo: un MOBI, un FB2 y un CBZ armados
  para la prueba se importan con su ficha y portada y se leen.
- [x] T320 TXT como libro que se reacomoda: EPUB mínimo en el dispositivo, capítulos por títulos, UTF-8 o
  Latin-1. (RF-BX3) Dep: T278
  **Hecho (2 dic 2026):** `lib/library/import/txt.ts` (`pareceTexto`, `esUtf8`, `capitulosDeTexto`, `epubDeTexto`): se
  guarda como EPUB y la hoja de importar dice "TXT". Títulos: "Capítulo/Chapter/Parte/Libro" con número, romano u
  ordinal, Prólogo/Epílogo/Introducción, o un número o romano solo; sin títulos, partes de ~60 mil caracteres.
  Visto en el demo.
- [x] T321 Interlineado, márgenes y alineación en EPUB y texto. (RF-BX4) Dep: T288
  **Hecho (2 dic 2026):** en "Lectura", para los libros que se reacomodan: interlineado (Original, Junto, Holgado,
  Amplio), márgenes (Chicos, Normales, Grandes, Muy grandes; el `gap` de foliate) y alineación (Original, Izquierda,
  Justificada, con guiones). Se recuerdan con la letra (`readerText`). Visto en el demo (390 px y 1280 px).
- [x] T322 Brillo dentro del lector y filtro de luz cálida programable. (RF-BX5, RF-BX6) Dep: T288b
  **Hecho (2 dic 2026):** `lib/library/reader-light.ts` y "Brillo" y "Luz cálida" en la hoja Lectura. El brillo es un
  velo oscuro sobre la página en web y teléfono (el brillo de la pantalla del teléfono pide `expo-brightness` y una app
  nueva: pendiente para la próxima compilación). La luz cálida es un ámbar multiplicado sobre la página (Suave, Media,
  Fuerte): apagada, siempre, de noche (del atardecer al amanecer con la hora del sol de la zona horaria, sin pedir la
  ubicación) u horario propio (puede cruzar la medianoche); se revisa cada minuto. Visto en el demo (390 px).
- [x] T323 Índice (TOC del EPUB, esquema del PDF) con el capítulo actual marcado. (RF-BX7) Dep: T279
  **Hecho (2 dic 2026):** el motor manda `toc` al abrir (EPUB: `book.toc`; PDF: `getOutline` con la página de cada
  entrada) y el capítulo en cada `position` de EPUB; `goTo` acepta `href`. Panel "Índice" en la barra de arriba
  (`reader-toc-sheet.tsx`), con niveles, el de ahora marcado y "Este libro no trae índice". Visto en el demo con el TXT.
- [x] T324 Cuánto falta del capítulo y estimado del libro. (RF-BX8) Dep: T323, T318
  **Hecho (2 dic 2026):** `lib/library/reading-remaining.ts`; un segundo renglón bajo la barra: "Faltan 3 págs. del
  capítulo" (PDF, por el índice) o "Faltan 2 min del capítulo" (foliate, por el texto que queda) y "unos 3 h del
  libro" con tu ritmo (desde 10 min leídos y 3 % avanzado) o, en EPUB, el estimado de foliate. Visto en el demo (390 px).
- [x] T325 Exportar subrayados y notas como Markdown o texto. (RF-BX9) Dep: T286, T287
  **Hecho (2 dic 2026):** `lib/library/export-notes.ts` (orden del libro, por capítulo con el índice —en EPUB por la
  sección del CFI—, página o porcentaje, estilo y la nota del subrayado; también post-its, cuadros de texto y notas) y
  `shareTextFile` en `lib/share.ts` (archivo temporal y hoja del sistema en el teléfono; en web, la hoja del navegador o
  se descarga). "Exportar subrayados y notas" en el panel de anotaciones. Visto en el demo (archivo `.md` descargado).
- [x] T326 PDF: recortar márgenes (automático o a mano, pares e impares) y partir dobles páginas escaneadas.
  (RF-BX10, RF-BX11) Dep: T279
  **Hecho (2 dic 2026):** cada página del PDF va en un marco (`.marco-pagina`) que deja ver lo que queda; la página se
  dibuja entera adentro, así lo anotado sigue en la página física (`data-pagina`) aunque se cambie la vista. Recorte
  automático en el motor (`recorteAutomatico`: lo que no es blanco en hasta 12 páginas, aparte impares y pares) o a
  mano con pasos de 2 % por lado (igual o distinto en pares e impares); partir dobles páginas duplica la cuenta
  (`pdf.mapa`, primero la izquierda) y quita el libro real. Por libro, en el dispositivo (`pdfViews`). Visto en el demo
  con un PDF de dobles páginas (scroll y de lado, 390 px).
  **Distinto de la spec / pendiente:** "a mano" es con pasos por lado en vez de arrastrar un recuadro; en el libro real
  se ve la página entera (sin recorte); partidas, la búsqueda lleva a la mitad izquierda de la hoja y la marca de "Aquí
  va Ana" usa la página que ve cada quien.
- [x] T327 PDF con texto que se reacomoda (saca el texto y lo muestra como EPUB). (RF-BX12) Dep: T279, T288
  **Hecho (2 dic 2026):** `public/reader/reflow.js`: el texto de cada página (pdf.js) en párrafos (por el hueco entre
  renglones, uniendo palabras partidas con guion), con la letra, tamaño, interlineado, márgenes, alineación y tema del
  lector; una sección por página, así la barra, el índice y la búsqueda siguen por página. "Texto que se reacomoda" en
  Lectura solo si el PDF trae texto (`pdfText`; un escaneo lo dice). Reacomodado no se anota, no hay recorte ni
  dobles partidas. Visto en el demo (390 px).

### L3 · Herramientas sobre la página
- [x] T286 Capa de anotaciones con posición estable, panel de anotaciones, capas y bloqueo, deshacer.
  (RF-BH16 – RF-BH18) Dep: T279
  **Hecho (13 oct 2026):** capa del motor en `public/reader/annotations.js` (PDF: página y esquina 0–1 en una
  capa dentro de cada página; EPUB: CFI del renglón + x, reacomodado en cada cuadro; libro real: se ve, no se
  toca); mensajes `annotations`, `tool`, `select` ↔ `place`, `select`, `move`, `edit`. Cola sin conexión con
  `annotation` y `annotationRemove` (`lib/library/offline/outbox.ts`), copia de las anotaciones por libro en el
  dispositivo, `hooks/use-annotations.ts` con deshacer y rehacer. Barra abajo del lector (post-it, deshacer,
  rehacer; con algo elegido: escribir, al frente, atrás, bloquear, quitar) y panel con filtros por tipo y color.
  Por decisión de Areli (13 oct) se adelantó el **post-it básico** de T290: pegar, mover, escribir y color.
  Sin migración: `library_annotations` ya existía (T275). Falta probar el arrastre con el dedo en el teléfono.
- [x] T287 Subrayar con colores y estilos, definir, copiar. (RF-BH7 – RF-BH9) Dep: T286
  **Hecho (13 oct 2026):** el motor avisa `selection` (PDF: renglones en 0–1; EPUB: CFI de rango) y pinta los
  subrayados (PDF en `.capa-subrayados`; EPUB con la capa de foliate; libro real en su hoja). Barra de lo
  seleccionado (`selection-bar.tsx`), hoja del subrayado con nota (`highlight-sheet.tsx`), Definir
  (`services/dictionary.ts`, Free Dictionary API con tope de 8 s y enlace a la RAE) y Copiar (`expo-clipboard`,
  respeta el permiso de copiar del PDF). Pendiente: diccionario del sistema en iPhone (módulo nativo).
- [x] T288 Zoom, tamaño y tipo de letra incluidos. (RF-BH1 – RF-BH3) Dep: T279
  **Hecho (13 oct 2026):** `public/reader/zoom.js` (pellizco y Ctrl/⌘ + rueda) y `public/reader/text.js`
  (letras en `data:`); PDF se repinta al zoom (hasta 400 %), libro real acercado con capa para moverlo,
  EPUB cambia el tamaño de letra. Letras OFL de Fontsource copiadas por `vendor-reader.mjs` y metidas en el
  motor empaquetado (≈ 450 KB). Preferencia `readerText` (tamaño y letra) en el dispositivo; pastilla
  "Ajustar a la página". Falta probar el pellizco real en el teléfono.
- [x] T288b Tema del lector: claro, oscuro (fondo negro, letra blanca), sepia y propio, con aviso de poco
  contraste; en PDF, filtro de dos tonos. Adelantada el 13 oct a pedido de Areli. (RF-BH5) Dep: T279
- [x] T289 Cuadros de texto e imágenes. (RF-BH10, RF-BH12) Dep: T286
  **Hecho (14 oct 2026):** el motor pinta post-it, cuadro de texto e imagen con un solo constructor; se escribe
  directo (contenteditable) en post-its y cuadros; imágenes con giro, subidas a R2 por la función de archivos
  (`anotaciones/<id>.jpg`) y vistas con su dirección firmada. Con pedidos de Areli del mismo día al post-it
  (T329): 8 asas en "L" y rayitas, la nota ya no se mueve al estirarla, color desde la barra.
- [x] T329 Post-it: cambiar su tamaño jalando esquinas y orillas (puede quedar rectangular) y el color de la
  portada del libro como opción. (RF-BH14, enmienda del 13 oct 2026, pedido de Areli) Dep: T286
  **Hecho (13 oct 2026):** asas en `public/reader/annotations.js` (esquinas visibles, orillas en su franja),
  `ar` en la posición (PDF y EPUB, también en el libro real) y el color de la portada en `postit-sheet.tsx`.
- [x] T330 Libro real: seleccionar texto para subrayar, definir y copiar, y tocar un subrayado para cambiarlo.
  (RF-BH7 – RF-BH9 en RF-BR5, pedido de Areli del 13 oct 2026) Dep: T287, T284
  **Hecho (13 oct 2026):** `.hoja-pdf` con capa de texto de pdf.js en cada hoja del PDF; en EPUB, `seleccion()`
  de `book.js` traduce la selección de la sombra (`getComposedRanges` o `shadowRoot.getSelection`) a CFI; con
  mouse, el arrastre fuera de las esquinas no le llega al hojeador. Falta probar con el dedo en el teléfono.
- [x] T290 Stickers con charola de quitados, post-its que se doblan, separadores en el borde elegido.
  (RF-BH13 – RF-BH15) Dep: T286
  **Hecho (19 oct 2026):** post-it que se ladea (±15°) y se dobla (esquina de 40 px que se abre al tocarla); stickers
  e imágenes que giran y crecen con dos dedos (`dosDedos`, un solo `move` con `rot`); separadores con pestaña en el
  borde elegido (`pestana` en `annotations.js`, `bookmark-sheet.tsx`) y el canto con todos (`bookmark-rail.tsx`).
  El post-it con trazo pasa a T291 (lápiz); el sticker de imagen propia es T335.
- [x] T360 Separadores con mouse: al pasar encima, la palabra y la página en el canto y la palabra completa en la
  pestaña de la página. (RF-BH15, pedido de Areli del 20 oct 2026) Dep: T290
  **Hecho (20 oct 2026):** `bookmark-rail.tsx` (etiqueta con `onHoverIn`) y `title` en `pestana` de `annotations.js`.
- [x] T334 Stickers de los Nobi rosa con charola de "Quitados": pegar, mover, crecer sin deformarse, girar,
  quitar a la charola, volver a pegar con su tamaño y giro, y tirar. (RF-BH13, pedido de Areli del 14 oct
  2026) Dep: T289
  **Hecho (14 oct 2026):** catálogo `src/constants/stickers.ts` (26 caras, nombres en es/en), imágenes en
  `public/reader/stickers/nobi-pink/` (también dentro de `assets/reader/engine.html`, `KAVI_STICKERS`), tipo
  `sticker` en `public/reader/annotations.js` (asas en las esquinas, proporción fija, giro; la caja sin giro al
  soltar), `sticker-sheet.tsx` y la herramienta en la barra. Ajustes del mismo día: sin contorno al elegir
  (solo asas), 8 asas en el sticker (lados estiran), flecha de girar, en EPUB se queda donde se suelta (`dy`) y
  Supr/Retroceso quitan lo elegido.
- [x] T335 Stickers propios: desde una imagen (galería, cámara o archivo), con margen blanco opcional alrededor
  de la silueta y su grosor ajustable; se guardan en la colección de la persona y se pegan como los incluidos.
  (RF-BH13, pedido de Areli del 14 oct 2026) Dep: T334
  **Hecho (19 oct 2026):** `prepararSticker` (PNG 512), `contorno` en el motor (recorta y pone el margen siguiendo la
  silueta), `create-sticker-sheet.tsx`, "Hechos por mí" en la hoja de stickers, `use-user-stickers.ts`, copias en
  `lib/library/offline/user-stickers.ts`, la función de archivos acepta `<uid>/stickers/<id>.png` y la migración
  `20261019100000_library_user_stickers.sql` (aplicada; RLS probada con PGlite).
- [x] T337 Tienda de stickers, datos y archivos: migración `sticker_packs` + `user_sticker_packs` con RLS, bucket
  público `stickers`, script que optimiza los packs (400 px, 256 colores), arma su muestra y su fila del
  catálogo, y los sube con el CLI. Primer Rebote en 24 colores. (RF-BH13b) Dep: T334
  **Hecho (14 oct 2026):** `20261014120000_sticker_packs.sql` (tablas, RLS, bucket) y
  `20261014130000_sticker_packs_primer_rebote.sql` (24 packs) aplicadas; RLS probada con PGlite (12 casos).
  `scripts/stickers/preparar-packs.mjs` prepara cada temporada; 648 archivos subidos y verificados uno por uno.
- [x] T338 Tienda de stickers en la app: servicios (Supabase y demo), hoja con Mis stickers · Tienda · Quitados,
  descargar y quitar packs, copias en el teléfono para leer sin red y el motor pintando stickers de la nube.
  (RF-BH13b) Dep: T337
  **Hecho (14 oct 2026):** `use-sticker-packs.ts`, `lib/library/sticker-packs.ts`, copias en
  `lib/library/offline/sticker-packs.ts` (borradas al eliminar la cuenta), `sticker-sheet.tsx` con tarjetas,
  detalle del pack y Descargar/Quitar. El lector recibe `src` (copia como `data:` en el teléfono, la nube en la
  web) y la CSP del lector permite Supabase Storage. Falta probar la descarga sin red en el teléfono.
- [x] T340 Letra grande sin cambiar el número de páginas: la cuenta es la del original y una página real puede
  ocupar varias pantallas ("p. 12 · 2/3"); EPUB por `page-list` o páginas fijas por texto, PDF con texto
  reacomodado. (RF-BH2, pedido de Areli del 14 oct 2026) Dep: T288, T327
  **Hecho (14 oct 2026):** tamaño hasta 300 %; en PDF el tamaño es el acercamiento (hoja Lectura) y en páginas de lado
  se lee por pantallas con "p. 12 · 2/3" (`pasarPantalla`, `avisarPantalla` en `engine.js`); EPUB en libro real dice
  la página de foliate. El texto reacomodado de PDF (T327) queda para agrandar más allá del ancho.
- [x] T339 Idiomas que la persona lee, en el perfil; Definir elige RAE para el español si lo lee aunque la app
  esté en inglés (WordReference solo para quien no). (RF-BH8, pedido de Areli del 14 oct 2026) Dep: T287
  **Hecho (19 oct 2026):** `readingLanguages` en `store/preferences-store.ts` (guardado y validado: solo `es`/`en`);
  Perfil → "Idiomas en que lees" con dos chips, el de la app siempre marcado; `enlaceExterno(palabra, idiomas,
  espanola)` e `idiomasQueLee` en `services/dictionary.ts`, y la hoja de Definir los usa. Una palabra en inglés va
  a Merriam-Webster si se lee inglés aunque la app esté en español.
- [x] T336 Post-it: la letra fija que se reduce si no cabe (como PowerPoint) y su tamaño elegible (50 – 300 %).
  (RF-BH14, pedido de Areli del 14 oct 2026) Dep: T329
  **Hecho (14 oct 2026):** `ajustarLetra` con un `ResizeObserver` en `public/reader/annotations.js` (busca la letra
  más grande que cabe), `size` del post-it en `pegado-style-sheet.tsx` y en lo que se manda al motor. En EPUB,
  escribir al pegar espera a que el post-it se vea.
- [x] T333 Borrar el archivo de una imagen quitada una hora después, si no se deshizo. (RF-BH12, pedido de
  Areli del 14 oct 2026) Dep: T289
  **Hecho (14 oct 2026):** acción `deleteFile` en `api/library-files.ts` (solo `<uid>/<pieza>/anotaciones/<id>.jpg`
  de una pieza propia), `removeAnnotationImage` en los servicios, entrada `imageCleanup` con `due` en la cola
  (guardar otra vez la anotación la cancela) y `use-library-sync` la procesa al vencer.
- [x] T291 Lápiz y dedo con Skia; presión del Apple Pencil; modo "solo lápiz". (RF-BH11) Dep: T286
  **Hecho (19 oct 2026), en el motor y no con Skia (decisión de Areli; spec 13c enmendada):**
  - Motor: `public/reader/ink.js` (dibujar, pintar, borrar, presión e inclinación, solo lápiz). Los dibujos
    se pintan en `annotations.js` como cajas: PDF, EPUB y libro real.
  - App: protocolo `pen`/`penUndo`/`ink`/`inkChange`/`undo`; `lib/library/ink.ts` (preferencia y revisión de
    trazos); `readerPen` en el store.
  - Interfaz: `components/library/pen-toolbar.tsx` y `pen-sheet.tsx`. En la barra de pegar va "Dibujar", y
    sus herramientas se deslizan si no caben en 375 px.
  - Visto en el demo (web 1280 y 375 px): dibujar, marcador, borrar, deshacer, presión con eventos de lápiz,
    solo lápiz con el mouse (no dibuja) y un dibujo en EPUB que sigue a su texto al desplazar.
- [x] T291b Post-it con trazo: dibujar dentro de un post-it y que el dibujo viaje con él (moverlo, girarlo,
  doblarlo). (RF-BH14) Dep: T291
  **Hecho (19 oct 2026):**
  - Motor: `ink.js` manda a un post-it lo que empieza sobre él (`postitEn`, `marcoDePostit`: sin su giro y en
    anchos de él) con `inkChange`. `annotations.js` le pone su lienzo y el borrador lo alcanza.
  - App: `inkChange` cambia los trazos de un post-it (vacío lo deja sin dibujo) y le manda sus trazos al motor.
  - Visto en el demo: X en un post-it ladeado 15°, moverlo, y borrarla sin quitar el post-it.
- [x] T317 Fragmentos (antes "Recortes", renombrado el 14 oct 2026) de texto ("Guardar fragmento" al seleccionar) y de
  imagen (rectángulo sobre la página), `library_clips` con RLS e imágenes en R2, sección "Mis fragmentos" con
  filtros y nota; pegar en recortes (13h).
  (RF-BH19 – RF-BH21, 13 oct 2026) Dep: T286 (pegar en creaciones, T297)
  **Hecho (19 oct 2026):**
  - Base de datos: migración `20261019120000_library_clips.sql`. RLS probada en PGlite: solo lo propio, de un
    libro propio, solo la nota cambia, y al borrar el libro quedan su título y `item_id` nulo.
  - Archivos: `api/library-files.ts` acepta `<uid>/clips/<id>.jpg`.
  - Servicios en Supabase y demo; hooks en `hooks/use-clips.ts`.
  - Motor: `public/reader/clip.js`. PDF: vuelve a dibujar el pedazo. EPUB: recorta la imagen bajo el rectángulo.
  - Lector: botón en la selección y herramienta "Fragmento de imagen". La ruta acepta `?ir=` para abrir en un lugar.
  - Pantalla `app/(app)/fragments.tsx`, con `ClipSheet` y las reglas de `lib/library/clips.ts`.
  - Pegar en recortes queda en T349 (RF-CC24).

### L4 · Fichas de calificación
- [x] T293 Plantillas de ficha incluidas y editor de campos y aspecto. (RF-BF1 – RF-BF3, RF-BF5) Dep: T275
  **Hecho (19 oct 2026), ficha aparte del lienzo (decisión de Areli):**
  - Reglas en `lib/library/cards.ts`; hooks en `hooks/use-cards.ts` (siembra de las incluidas y "solo a las
    nuevas") y `use-sticker-elegible.ts`.
  - Interfaz: `components/library/card-view.tsx` (la tarjeta) y `card-field-sheet.tsx`; pantallas
    `app/(app)/card-templates.tsx` y `card-template/[id].tsx`. En la librería, una fila de accesos (Mis
    fragmentos, Fichas) que se ve aunque no haya libros.
  - Migración `20261020100000_library_card_templates_archived.sql`.
  - `StickerSheet` sirve fuera del lector (sin charola ni crear). En las pruebas de hooks, las mutaciones ya
    no dejan un temporizador vivo (`gcTime: 0` en `query-wrapper`).
- [x] T294 Fichas pegadas en la pieza y ofrecer llenarla al terminar. (RF-BF4, RF-BF6, RF-BF7) Dep: T293, T279
  **Hecho (19 oct 2026):**
  - Pantallas `app/(app)/card/[itemId].tsx` (llenar) y `book-cards/[id].tsx` (fichas del libro).
  - Componentes `card-chooser-sheet.tsx` y `card-peek.tsx`; "Fichas" en el menú del libro.
  - Reglas `valorDe`, `valoresParaGuardar`, `valoresOcultos` y `plantillasParaAgregar` en `lib/library/cards.ts`.
  - En el lector, la ficha asoma al empezar o al terminar y, si el libro no tiene ninguna, se ofrece al llegar al 100 %.
- [x] T295 Mis reseñas: todas las fichas, orden, filtros y totales. (RF-BF8 – RF-BF10) Dep: T294
  **Hecho (19 oct 2026):** reglas en `lib/library/reviews.ts`; pantalla `app/(app)/reviews.tsx` (totales, filtros
  por escala, opción o año, orden y portada); en la librería, "Mis reseñas" en lugar de "Fichas" (los diseños,
  desde su encabezado).

### Modo daltonismo (spec 05 RF-T7 – RF-T11, aprobada el 22 oct 2026)
- [x] T357 Interruptor "Colores para daltonismo" en Presentación; paleta de Paul Tol por dimensión en calendario,
  filtros, leyendas y Fitness; éxito en azul y estados con icono; inicial en bloques de otras personas.
  (RF-T7 – RF-T11, NFR de accesibilidad) Dep: —
  **Hecho (22 oct 2026):** `colorblind` en `preferences-store` y en el contexto del tema (`useColorblind`,
  `ColorblindColors`); `dimensionColor`, `lib/color-vision.ts` (`withSafeColor`, `themeColor`, `initialOf`) y
  `textOn` en `lib/color.ts`; `PersonInitial` en los bloques, la agenda y los chips del mes; el interruptor en
  Perfil → Presentación. Éxito en `#004488` / `#77AADD` por contraste (ver spec 05, RF-T9).

### Daltonismo por tipo e intensidad (spec 05 RF-T12 – RF-T18, aprobada el 2 dic 2026: en la cuenta, todo, texturas opcionales)
- [x] T386 Simulación de visión (Machado 2009: protán, deután y tritán con intensidad; monocromía) y elección de la paleta
  de 7 dimensiones que mejor se separa para un tipo e intensidad. (RF-T13, RF-T16) Dep: T357
  **Hecho (2 dic 2026):** `lib/color-vision-matrices.ts` (las 33 matrices de Machado de `colour-science`, BSD) y
  `lib/color-vision-sim.ts`: `simular` (RGB lineal, interpolando entre pasos; monocromía por luminancia), distancia en
  OKLab con peso de claridad, `elegirPaleta` (de 41 colores de Paul Tol y Okabe-Ito, cambia un color a la vez mientras
  crezca la menor distancia simulada; luego reparte por tono de siempre) y `paresMasParecidos` para la prueba rápida.
- [x] T387 Tipo e intensidad en Perfil → Presentación, con la explicación de cada uno y vista previa. (RF-T12, RF-T13)
  Dep: T386
  **Hecho (2 dic 2026):** tabla privada `user_color_vision` (migración `20261202110000`, RLS solo del dueño: el perfil
  lo ven los contactos y esto no; PGlite 7 casos); `ColorVisionApi` en Supabase y demo; `useColorVision` (cae al
  interruptor del dispositivo mientras carga o si nunca se guardó) y `useSaveColorVision` (al instante, y deja el
  encendido en el dispositivo); `VisionThemeProvider` calcula la paleta (`paletaDe`) y la reparte por contexto
  (`useDimensionPalette`); calendario, temas, filtros y la actividad pintan con ella. Pantalla "Colores para daltonismo"
  (`/(app)/color-vision`) con el tipo explicado, la intensidad y la vista previa; "Ajustar mis colores" en Presentación.
  Visto en el demo (390 px).
- [x] T388 Prueba rápida "¿Los distingues?" que separa los pares parecidos. (RF-T14) Dep: T386
  **Hecho (2 dic 2026):** `color-vision-test.tsx`: los 6 pares más parecidos para la visión de la persona, sin nombre
  ni icono; "Se ven iguales" los guarda en `parecidos` (la paleta se vuelve a elegir y los separa), "Se distinguen" pasa
  al siguiente. Visto en el demo: el par morado–café de deután fuerte cambió al marcarlo.
- [x] T389 Ajuste a mano por dimensión, separar por claridad y restablecer. (RF-T15, RF-T16) Dep: T387
  **Hecho (2 dic 2026):** "Separar por claridad" (Normal, Más, Mucho); "Elegir cada color" con una hoja por dimensión
  (`dimension-color-sheet.tsx`) que ordena los colores seguros por cuánto se distinguen de las otras seis con la visión de
  la persona (`porDistincion`), más HEX y "Usar el de mi tipo"; "Restablecer mis colores". La pantalla calcula su paleta
  del ajuste que edita. Visto en el demo (390 px).
- [x] T390 Texturas opcionales en los bloques y lo mismo en personas y estados. (RF-T17, RF-T18) Dep: T387
  **Hecho (2 dic 2026):** `dimension-texture.tsx`: un patrón por dimensión (rayas, puntos, cuadros, cruces…) detrás del
  texto en los bloques de semana/día y en los del mes, y en la vista previa; interruptor "Texturas en los bloques",
  apagado por omisión. Los colores de personas en "Disponibilidad" se eligen para el tipo de la persona
  (`elegirColores`, a partir de los cinco de siempre). Estados: medidos con la simulación, éxito contra peligro y aviso
  se distinguen en protán, deután y tritán; en monocromía no, y ahí cuentan su icono o texto (RF-T9). Visto en el demo
  (390 px).

### Días festivos (spec 04 RF-C22, pedido de Areli del 21 dic 2026)
- [x] T408 Días festivos de México (prendidos) y de EE. UU. (opción en Perfil) como capa del calendario, con las fechas
  movibles calculadas (Pascua, n-ésimo día de la semana) y sin repetir los compartidos. (RF-C22)
  **Hecho (21 dic 2026):** `lib/holidays.ts` (Pascua de Meeus, `enesimo`, `festivosEntre`), capa
  `holidaysToActivities` en `components/calendar/derived.ts` (prefijo `holiday-`, icono `flag`), preferencias
  `holidaysMx`/`holidaysUs` y dos interruptores en Perfil → Qué se ve en el calendario. Fechas probadas contra 2025–2030.
  Visto en el demo: diciembre con los de México y noviembre con los dos países.

### Atajos del calendario (spec 04 RF-C19 – RF-C21, propuesta del 14 oct 2026; aprobada por Areli el 21 dic 2026)
- [ ] T353 Fila de atajos personalizable arriba del calendario: agregar, quitar, reordenar y ocultar; Seguir leyendo,
  Entrenar, Una lista, Nueva actividad fija y Tiempo leído hoy. (RF-C19, RF-C20) Dep: T318
- [ ] T354 Accesos del ícono (iOS y Android) con `expo-quick-actions`: Seguir leyendo, Nueva actividad, Entrenar.
  Requiere recompilar. (RF-C21) Dep: T353
- [x] T355 Widgets de la pantalla de inicio en Android: Hoy, Seguir leyendo y Una lista (palomear desde el widget).
  (RF-C21) Dep: T353
  **Hecho (21 dic 2026), sin probar en un teléfono todavía (va en el siguiente APK):** `react-native-android-widget`
  0.26.1 (lockfile con pnpm 10.28), entrada nueva `index.ts` que registra los widgets antes de Expo Router
  (`widgets/register.android.ts`; en web e iOS no se carga), widgets en `widgets/kavi-widgets.tsx`, foto en
  `lib/widgets/` y `useWidgetSync` (solo Android) en el área con sesión. La web exportada no lleva la librería.
  Se adelantó a T353 por pedido de Areli.
- [ ] T356 Widget de la pantalla de inicio en iOS con `expo-widgets`. Bloqueado por la cuenta de Apple Developer.
  (RF-C21) Dep: T353

### Personalizar a Nobi (spec 03 RF-A11 y RF-A15, pedido de Areli del 21 dic 2026)
- [x] T410 Nobi por capas y su hub: la plantilla de Areli (4 capas de cuerpo al 50 %, 6 de ojos y boca) pintada con
  55 paletas con nombre (ojos y boca derivados de Wave en OKLCH: ojos 45 %, boca 80 % con piso 0.40), guardada como
  `nobi2:<cuerpo>.<ojos>.<boca>` sin fondo (#303030 / blanco según quien mira). Pantalla "Personalizar a Nobi" en
  `/(app)/nobi`: boutique con gelatinas que flotan, columnas, nichos con bolsas y pedestal; Cuerpo, Ojos y Boca por
  nombre, Sombreros y Fondo en "Pronto", Aleatorio, Volver a como estaba y Guardar. Perfil → Tu Nobi abre el hub y
  ofrece "Usar mis iniciales"; los 25 Nobis de antes se siguen viendo y el hub abre con su paleta más parecida.
  Sin migración (`avatar_url` es texto libre). Diseños y generador en `assets/nobi/plantilla/`. (RF-A11, RF-A15)
- [x] T411 "Personalizar a Nobi" en tablet y teléfono: en vertical se apila (Nobi arriba, panel abajo) aunque la
  pantalla mida más de 760 px; al lado del panel la sala va completa a lo ancho (en la tablet acostada el Nobi ya no
  corta el pedestal); el panel lateral deja lugar a sus tres columnas; las opciones apiladas llenan el panel; y la
  escena se mide con `onLayout` (en Chrome del iPad quedaba una franja vacía abajo). (RF-A15; reporte de Areli del
  21 dic 2026) Dep: T410

### Disfraces de Nobi (spec 03 RF-A12, propuesta del 22 oct 2026; falta aprobarla)
- [x] T411a La boutique de Nobi de día o de noche: selector Claro / Oscuro junto a "Volver" que se recuerda en el
  dispositivo; sin elegir, sigue el tema de la app. (spec 03 RF-A15) Dep: T411
- [x] T361 Nobi por capas: lo cubre T410 (plantilla SVG con capas y fondo del esquema pintado aparte). (RF-A11, RF-A12)
- [ ] T362 Disfraces: capas delante/detrás incluidas, `profiles.avatar_costume` con RLS (migración), Supabase y
  demo, fila de disfraces en Perfil con vista en vivo, y el avatar disfrazado en contactos, compartidos y club.
  Primer disfraz: arbolito de Navidad, dibujado por Areli. (RF-A12) Dep: T361

### LK · Lienzo creativo: Recortes y Journal (specs 13h y 13i, aprobadas el 14 oct 2026)
Reemplazan L5 (13e). Un recorte es una página 1 : √2 del visor de PDF (decisión 3 de Areli).
- [x] T341 Specs 13h y 13i: propuesta, decisiones de Areli (Fragmentos, reemplazo de 13e, página del visor de PDF,
  emboss y deboss, texturas del muestrario, varios Journals, plantillas en dos idiomas) y aprobación. (14 oct 2026)
- [x] T351 C1 · Lienzo base: el recorte como página 1 : √2 en el motor del lector (vertical/horizontal, sin reacomodo),
  elementos con asas, giro, capas, agrupar, deshacer y cola sin red; módulos texto, imagen, forma y sticker.
  (RF-CC4 – RF-CC10) Dep: T334
  **Hecho (21 oct 2026):**
  - Motor: `blank.js` y `openCanvas` (página en blanco A5), forma (`shape`), elegir varios y grupos (`moves`).
  - `library_canvases` con RLS (migración `20261020170000`, probada en PGlite), adelantada de T342; Supabase y demo,
    cola sin red (`canvas`/`canvasRemove`).
  - `lib/library/canvas.ts` (documento y operaciones), `useCanvasEditor` (deshacer, rehacer y guardado solo) y la
    pantalla `canvas/[id]`; entrada provisional "Nuevo recorte" en el menú ⋯ del libro.
- [x] T342 C2 · Recortes: Mi libreta en el libro, lista con miniaturas, lienzo en blanco, + Agregar, selector de
  color (HEX, recientes, mis colores), opacidad/borde/sombra, exportar imagen; borrar un recorte y el archivo de sus
  imágenes (`library_canvases` ya existe desde T351).
  (RF-CC1, RF-CC11 – RF-CC13, RF-CC19, RF-CC23, RF-CC25) Dep: T351
  **Hecho (21 oct 2026):** `notebook/[id]` (Mi libreta) con `CanvasPreview`; `ColorPickerSheet` (HSV, HEX,
  recientes en `preferences-store`, Mis colores en `library_saved_colors`, migración `20261021100000`);
  `CanvasStyleSheet`; fondo (`canvasBackground`) y exportar (`export` → `exported`, `public/reader/export.js`);
  borrar recorte y limpieza de sus imágenes (`imageCleanup` con `canvasId`).
- [x] T343a C3 · Polaroids (7 variantes), quote, rating y libro. (RF-CC14, RF-CC22) Dep: T342
  **Hecho (21 oct 2026):** `public/reader/modules.js` (pintar), `export.js` (exportar), `canvas-preview.tsx`
  (miniatura), `canvas-module-sheets.tsx` (hojas) y `book-list.tsx` (la lista de libros, compartida con T302).
- [x] T343b C3 · Primer pack de assets en grises recolorables (papeles, notas, cintas, doodles), incluido en la app
  para usarse sin red. (RF-CC13, RF-CC15 – RF-CC17) Dep: T343a
  **Hecho (21 oct 2026):** el arte lo genera Claude (decisión de Areli): `scripts/library/assets-lienzo.mjs` →
  `public/reader/lienzo/basicos/*.png` (24, 1,4 MB); catálogo `constants/canvas-assets.ts`; tipo `asset` en el
  motor (`pintarAsset`), la exportación, la miniatura y `asset-sheet.tsx`.
- [x] T368 Todas las plantillas que faltaban (RF-CC21) y las más comunes de los journals lectores (17), y plantillas
  personalizables: papel, tinta y acento al usarlas y "Colores de la página" en el editor. (13h; pedido de Areli del 22
  oct 2026) Dep: T349b
  **Hecho (22 oct 2026):** `constants/canvas-templates-more.ts` y `canvas-template-kit.ts`, `conColores`/`coloresDe`,
  `PageColorRows`, paso de personalizar en `NewCanvasSheet` y botón en el editor.
- [x] T381 Alinear el texto en las portadas del Journal como en Word: a la izquierda, centrado, a la derecha y
  justificado, en cada texto del lienzo de la portada (y del lomo y la contraportada). (13h, 13i; pedido de Areli del
  30 nov 2026, aprobado el 2 dic) Dep: T375
  **Hecho (2 dic 2026):** `style.align` en `canvas.ts`; en Estilo, cuatro botones con los íconos de Word; el motor,
  la exportación (`escribirAlineado`, justifica estirando los espacios menos en el último renglón) y las miniaturas.
  Vale para todo texto del lienzo (recortes y páginas también). Visto en el demo (390 px y 1280 px).
- [x] T377 "Yo como lector" con estilo KAVI (Zine, Bloques y Noche, con los colores de las dimensiones) y las letras
  de la marca en el lienzo (KAVI y Fina). (13h; Areli eligió los tres estilos el 26 oct 2026) Dep: T376
  **Hecho (26 oct 2026):** `kit`, `ESTILO_DE_LECTOR`, `medidaDeTitulo` y `vertical` (encoge lo de abajo) en
  `constants/canvas-templates-reader.ts`; `@fontsource/moirai-one` y `poiret-one` (`brand-400`, `slogan-400`).
- [x] T376 "Yo como lector" como las de Pinterest: paleta suave, papeles encimados con cintas, mancha de fondo, título
  manuscrito y doodles; las seis del Journal vestidas igual. (13h; pedido de Areli del 26 oct 2026) Dep: T374, T375
  **Hecho (26 oct 2026):** `PALETAS_DE_LECTOR`, `piezasCon`, `tituloManuscrito` y `vestir` en
  `constants/canvas-templates-reader.ts`; `LIBRO_POR_ELEGIR` para los libros sin elegir.
- [x] T375 Letra de los textos del lienzo: Normal, Serifa o Manuscrita (13h; para las plantillas estilo Pinterest,
  pedido de Areli del 26 oct 2026) Dep: T351
  **Hecho (26 oct 2026):** `style.font` en `canvas.ts`, `public/reader/canvas-fonts.js` (las declara en el motor y las
  espera al exportar), miniaturas y la opción en `CanvasStyleSheet`.
- [x] T374 "Yo como lector": las 18 páginas sobre quien lee también en recortes (las 6 del Journal y 13 nuevas, con
  research), en su propia fila. (13h RF-CC21; pedido de Areli del 26 oct 2026) Dep: T368
  **Hecho (26 oct 2026):** `constants/canvas-templates-reader.ts` (`plantillasDeLector`, libros por elegir), la fila
  en `NewCanvasSheet` y los textos en los dos idiomas.
- [x] T343c C3 · Más packs de assets por la tienda en la nube, como los stickers (T337): `sticker_packs` con su tipo,
  descargar y ver sin red. (RF-CC17) Dep: T343b, T337
  **Hecho (22 oct 2026):** `kind` en `sticker_packs` (migraciones `20261022110000` y las de versión), tienda en
  `AssetSheet`, piezas de la tienda en el motor, la exportación y las miniaturas, y el pack **Papelería** (17 piezas)
  subido al bucket y verificado.
- [x] T369 Doodles redibujados: los 8 básicos y los 7 de Papelería con pluma de presión (entra y sale afilada, grosor
  variable, curvas suaves), a partir de los doodles de bullet journal más comunes. (RF-CC15, RF-CC17) Dep: T343c
  **Hecho (22 oct 2026):** `pluma`, `suave`, `esquinas` y `hojita` en `scripts/library/assets-lienzo.mjs` (se quitó
  `aMano`); mismas proporciones; básicos en `public/reader/lienzo/basicos/` y Papelería v4 (migración `20261022130000`).
- [x] T344 C4 · Plantillas de Recortes (Book Review, Character Collage, Favorite Quotes, Reading Experience, DNF
  Graveyard), Guardar como plantilla y Mis plantillas. (RF-CC18 – RF-CC21) Dep: T343
  **Hecho (21 oct 2026):** `constants/canvas-templates.ts` (las 5 de KAVI), `lib/library/canvas-templates.ts` (usar y
  guardar), `library_canvas_templates` con RLS (migración `20261021110000`, probada en PGlite), Supabase y demo,
  `new-canvas-sheet.tsx` (en blanco, KAVI y Mis plantillas) y "Guardar como plantilla" en el recorte.
- [x] T352 Texturas de los 6 materiales: limpiar el muestrario de Areli, pasarlas a grises y hacerlas repetibles
  sin costuras; probarlas en un A5 completo. (RF-JC8) Dep: —
  **Hecho (14 oct 2026):** `scripts/journal/texturas.cjs` (gris con luz pareja, media 0.5, y síntesis por parches
  sobre un toro) deja `assets/library/materials/<material>.png` (528 px, 576 la madera; ~980 KB las seis). Se
  mezclan con `soft-light` sobre el color elegido; probadas en A5 con 6 colores. El muestrario es de baja
  resolución (franjas de ~880 × 97 px): si Areli genera cada material a 2048 px, se vuelven a correr.
- [x] T345 J1 · Journal como objeto (varios por persona): A5, 4 encuadernaciones, 6 materiales recolorables, lomo por páginas, cantos y
  contraportada; en el librero y en libro real. (RF-JC1 – RF-JC9) Dep: T351, T352
  **Hecho (21 oct 2026):** columna `library_items.journal` (jsonb, migración `20261021120000`, probada en PGlite),
  `lib/library/journal.ts` (portada válida, páginas de 20 en 20, lomo como un libro), `JournalCover` (portada, lomo y
  contraportada), `journal/edit` (crear y editar por pasos) y `journal/[id]` (girar el objeto); en la librería,
  "Nuevo Journal" y el Journal en cuadrícula y librero; Supabase y demo. Libro real pasa a T347 (aún no hay páginas).
  Ajuste de Areli (22 oct): en la cuadrícula se ve como los demás libros (misma portada 2:3, sin canto) y su autora
  es la dueña (nombre visible o usuario), guardada al crear y mostrada en los que ya existían.
- [x] T346 J2 · Decorar la portada, lomo y contraportada con el lienzo; tratamiento impreso. Incluye verlas en libro
  real al hojear (tapas y espiral en el borde, 13i §8). (RF-JC10, RF-JC11) Dep: T345, T347
  **Hecho (22 oct 2026):** tapas como lienzos `context: 'cover'` con `face` (migración `20261022100000`, PGlite),
  "Decorar …" en el Journal, el editor con la forma de la cara y el material de fondo (motor: `aspect` y fondo
  `{ color, material }`), lo decorado en librería, librero, Journal y Editar Journal, y hojear con portada y
  contraportada. Impreso = como se pintan hoy las piezas. Pendiente: el espiral o el hilo en el borde al hojear.
- [x] T347 C5 · Páginas del Journal y Get to Know the Reader. (RF-CC2, RF-CC22) Dep: T344, T345
  **Hecho (22 oct 2026, adelantada a T346 a pedido de Areli):** cada página es un lienzo con contexto `journal` (sin
  migración); el Journal las muestra en miniatura con "N de M páginas", Nueva página (en blanco, Conoce a quien lee o
  Mis plantillas de su forma; se apaga cuando está lleno), borrar, y Hojear en libro real (`journal/flip`, bloqueado,
  color por página). `useFuentesDeLienzos` junta imágenes, stickers y libros de varias páginas (también Mi libreta).
  Los datos de Library en plantillas (año lector, estadísticas) siguen en C6 (T349).
- [x] T348 J3 · Tratamientos hundido, relieve y recortado. (RF-JC11, RF-JC12) Dep: T346
  **Hecho (22 oct 2026):** "Acabado" en lo elegido de una tapa (texto, forma, papel o doodle), `style.treatment`,
  `colorDeTratamiento` (translúcido para conservar textura y tono del material; recortado del color de las hojas) y
  filtros SVG de sombra interior en el motor, uno por pieza. Sin migración.
- [x] T349 C6 · Módulos y plantillas avanzados, Journal con datos de Library, fragmentos pegados. (RF-CC14, RF-CC22,
  RF-CC24) Dep: T347, T317
  **Hecho (22 oct 2026), primera parte:** pegar fragmentos (texto → cita con página; imagen → copiada al recorte),
  módulo `stat` (libros terminados, páginas, horas; del año o de siempre; en vivo, `journal-stats.ts`), plantilla
  del Journal "Mi año lector" y módulo `swatch` (muestra de color). Sin migración.
- [x] T363 Texto en las tapas del Journal: girar, sentido (horizontal, vertical ↓/↑, apilado) y tamaño de letra hasta
  800 %. (13i RF-JC10; pedido de Areli del 22 oct 2026) Dep: T346
  **Hecho (22 oct 2026):** `style.direction` y `conSentido` (voltea la caja), asa de giro y "Girar 90°" para texto en
  el lienzo, tamaño en Estilo, letra medida con `max(1cqw, 0.7071cqh)` en el lienzo; en el lomo nace vertical ↑.
- [x] T364 El Journal se lee como un libro: en el lector (portada → páginas → contraportada) con las formas de leer,
  zoom, separadores, tiempo y anotar encima; "Páginas" en miniatura como otra forma de leer; editar aparte (en el
  lector y en su ⋯). (13i; pedido de Areli del 22 oct 2026) Dep: T347, T346
  **Hecho (22 oct 2026):** `openCanvas` con `canvas: false` y `position`, capa `baseLayer` del motor (debajo de lo
  anotado, sin tocarse), `JournalPagesGrid`, "Editar Journal" en `ItemSheet` y en el lector; se quitó `journal/flip`.
- [x] T365 Borrar plantillas propias con un botón a la vista; colores con nombre en el selector: básicos, Office y
  "De tus portadas" (nombre o título al pasar el cursor). (13h RF-CC12, RF-CC20; pedido de Areli del 22 oct 2026)
  **Hecho (22 oct 2026):** `constants/color-palettes.ts` (básicos, Office, `coloresDePortadas`), `PaletaConNombres`
  en el selector y el botón de borrar en `NewCanvasSheet`.
- [x] T366 Ajustes del lienzo: cada asa mueve solo su borde (texto de 0.05 a 20 en un lienzo) y hundido/relieve toman
  el color elegido. (13i; pedido de Areli del 22 oct 2026) Dep: T363, T348
  **Hecho (22 oct 2026):** `limitesDe` en el motor (texto del lienzo como lo del lienzo), `localizadorPegado` acepta
  0.05 – 20, `colorDeTratamiento(t, papel, color)`; el acabado conserva el color de la pieza y "Original" (en Color)
  lo quita; la sección de Office se llama "Colores".
- [x] T367 Guardas del Journal: el interior de las tapas, con su material y color, al leerlo como libro. (13i; pedido
  de Areli del 22 oct 2026) Dep: T364
  **Hecho (22 oct 2026):** `endpaper` en la portada (pergamino crema por omisión), paso "Guardas" en Editar Journal,
  `paraHojear` con guardas y hoja en blanco si las páginas son impares (`primeraPagina` para "Páginas").
- [x] T370 Guardas como papel pegado por dentro de la tapa: la tapa por dentro con su material y, encima, el papel de
  la guarda más chico, que deja ver el borde y llega al lomo. (13i; pedido de Areli del 26 oct 2026) Dep: T367
  **Hecho (26 oct 2026):** `GuardaPegada` y `BORDE_DE_GUARDA` en `lib/library/journal.ts`, `inner` en el fondo de la
  hoja (`FondoDePagina`, `fondoValido` y `guardaPegada` en el motor), `InteriorDeTapa` en `journal-cover.tsx` y la
  vista previa en el paso Guardas.
- [x] T371 El espiral o el hilo en el borde al hojear el Journal (lo pendiente de T346; criterio 13i §8). Dep: T370
  **Hecho (26 oct 2026):** mensaje `binding` (`reader-protocol.ts`), `pintarEncuadernacion` en el motor (vueltas de
  espiral en SVG y puntadas; en libro real, la costura en el doblez) y el lector lo manda con el color del Journal.
- [x] T372 Pestaña Interior en la pantalla del Journal: la tapa por dentro con su guarda y "Cambiar guardas", que abre
  Editar Journal en el paso 4. (13i; pedido de Areli del 26 oct 2026) Dep: T370
  **Hecho (26 oct 2026):** `InteriorDeTapa` en `journal/[id].tsx` y `seccion=guardas` en `journal/edit.tsx`.
- [x] T373 Una pieza que no se puede dibujar no deja la hoja en blanco: el motor la salta y dibuja las demás.
  (spec 13 §5; pedido de Areli del 26 oct 2026) Dep: T364
  **Hecho (26 oct 2026):** `conRespaldo` en `public/reader/safe.js` y `deEncima` lo usa (hueco invisible y aviso en la
  consola).
- [x] T349b C6 · Más módulos (mood, canción, fecha/lugar, timeline, checklist…) y plantillas (Moodboard, Reading
  Stats, Reading Awards, Reading Eras, Character Analysis…). (RF-CC14, RF-CC21) Dep: T349
  **Hecho (22 oct 2026):** módulos `checklist`, `mood`, `song`, `date`, `timeline` (modelo, motor, exportación,
  miniatura, `canvas-more-sheets.tsx`) y plantillas Moodboard, Análisis de personaje, Mis números del año y Premios
  lectores. Reading Eras quedó fuera (Areli eligió las cuatro de la lista).
- [ ] T350 J4 · Primera colección de motivos Fantasy / Dragon en la tienda. (RF-JC10) Dep: T346

### LK2 · Menú del editor renovado (spec 13h §15, RF-CC26 – RF-CC34; aprobada el 2 dic 2026)
- [x] T391 Panel "Agregar" por categorías con Recientes y Buscar; Polaroid y Forma con sus variantes dibujadas (Relleno o
  Contorno); tocar pone la pieza al centro; barra de abajo con nombres. (RF-CC26 – RF-CC28, RF-CC31) Dep: T344
  **Hecho (2 dic 2026):** `canvas-add-panel.tsx` (fijo a la izquierda en la web ≥ 1024 px, en la hoja de "+ Agregar" en
  el teléfono) con Básicos, Decoración, Lectura y Más; Recientes (seis, en el dispositivo: `recentCanvasPieces`) y Buscar
  sin acentos (`lib/library/canvas-add.ts`). Polaroid y Forma abren su página con cada variante dibujada; la forma nace
  del color elegido (neutros, recientes o "Más colores") y con relleno o en contorno (`style.outline`, también en Estilo,
  al exportar y en las miniaturas). Tocar pide al motor `placeAt` y la pieza cae al centro de la página a la vista,
  elegida, con "Puesta al centro · arrástrala para moverla"; si el motor no responde (una app sin el motor nuevo), queda
  el "toca donde quieras" de siempre. Barra de abajo con el nombre bajo cada icono (`canvas-tool-button.tsx`). Visto en
  el demo a 1280 y 390 px.
- [x] T392 Paneles a los lados en la web ancha (agregar a la izquierda, editar a la derecha, sin tapar la página) y
  Capas con Subir y Bajar (panel en la web, hoja en el teléfono). (RF-CC32, RF-CC33) Dep: T391
  **Hecho (3 dic 2026):** `SheetDock` en `components/ui/sheet.tsx`: dentro de él una hoja se dibuja ahí mismo, sin fondo
  oscuro. En la web ancha las hojas para agregar (stickers, papeles, cita nueva, libro, fragmento, dato, módulos, color
  de la forma) van en el panel izquierdo y las de editar (Estilo, color, cita, calificación, pie, nombre…) en uno
  derecho de 340 px, con los cambios a la vista; con algo elegido y nada abierto, ese panel muestra Capas. Debajo de
  1400 px y con el panel derecho abierto, Agregar se encoge a una columna de iconos (con "+" para abrirlo). Capas
  (`canvas-layers.tsx`): de arriba abajo, con su nombre, candado si está bloqueada, Subir y Bajar un lugar con su grupo
  (`unaCapa`); en el teléfono, desde "Capas" en la barra. Visto en el demo a 1280, 1600 y 390 px.
- [x] T393 Cita: "De" con los libros de la página u otra persona, página opcional y aspecto Normal, Tarjeta o Polaroid.
  (RF-CC34) Dep: T392
  **Hecho (3 dic 2026):** la hoja de la cita ofrece en "De" los libros de la página (y el del recorte): tocar uno llena
  quién la dice con "Autor, Título"; "Otra persona…" deja escribirlo. Capítulo y página (`content.page`) en un renglón;
  aspecto Normal, Tarjeta (crema por omisión; "Color de la tarjeta" en Estilo, `style.fill`) o Polaroid (marco con cinta;
  la caja crece para el marco). El motor recibe quién, capítulo y página ya juntos (`firmaDeCita`); un fragmento de
  texto se pega con su página en ese campo. Igual en el lienzo, al exportar y en las miniaturas. Visto en el demo.
- [x] T394 Guías de alineación con imán al mover y al arrastrar; arrastrar del panel a la página en la web, con su
  silueta, y Esc para cancelar. (RF-CC29, RF-CC30) Dep: T391
  **Hecho (3 dic 2026):** `public/reader/guides.js` (sin DOM, con pruebas): la orilla o el centro se pega a 6 px del
  centro o las orillas de la página o de otra pieza, y da las guías. En el lienzo, al mover una pieza (o un grupo) salen
  las guías en tinta con filo claro y se pega. En la web ancha, las piezas que no piden nada antes (texto, calificación,
  muestra, variantes de polaroid y de forma, papeles) se arrastran del panel: la etiqueta sigue al puntero y sobre la
  página el motor dibuja su silueta del tamaño con que se pegará, con sus guías (`dragOver`); al soltar se pega ahí
  (`placeAt` con punto); fuera de la página o con Esc, nada. Visto en el demo a 1600 px.
- [x] T395 Barra flotante junto a lo elegido en la web ancha, que sigue a la pieza. (RF-CC31) Dep: T392
  **Hecho (3 dic 2026):** el motor avisa dónde se ve lo elegido (`bounds`, una vez por cuadro: al elegir, soltar,
  repintar, desplazar, acercar o cambiar el tamaño de la ventana; mientras se arrastra, `null`). En la web ancha, encima
  de la pieza (arriba de su asa de girar; si no cabe, abajo) va una barra con su acción propia (Foto, Escribir, Editar,
  Calificar, Abrir, Cambiar, Nombre o Estilo), Duplicar, Adelante, Atrás y Quitar; no sale con varios elegidos, con lo
  bloqueado ni con una herramienta puesta. Visto en el demo a 1600 px.

  **Cierre de LK2 (3 dic 2026):** los seis mockups de Areli quedaron así: panel Agregar (1), variantes con arrastre y
  guías (2), columna de iconos, Capas y barra flotante (3), Formas con relleno o contorno (4), la cita con "De" y su
  aspecto en el panel derecho (5) y Estilo a la derecha con la barra de abajo con nombres (6). Adaptado: selección y guías
  en tinta (no azul ni rosa), sin "rueda para girar" (se gira con su asa) y, en el teléfono, todo en hojas.

### L5 · Creaciones y plantillas por capas — reemplazada por LK (14 oct 2026)
- [-] T296 Sistema de plantillas por capas: formato JSON + SVG, render, cambios guardados como diferencias.
  (RF-BP7, spec 13e §5) Dep: T275
- [-] T297 Cuadernos, diarios y álbumes con sus páginas. (RF-BP1 – RF-BP3) Dep: T296
- [-] T298 Estilo Moderno/luxury completo en los colores de los Nobi: portada de ciudad con edificios por ciudad,
  cielo y nubes intercambiables; páginas, plantillas y stickers. (RF-BP4 – RF-BP6) Dep: T296
- [-] T298b Estilo Cottagecore con dragones completo en los colores de los Nobi: bosque, flores, cabaña y
  dragones bebé por capas; páginas, plantillas y stickers. (RF-BP4 – RF-BP6) Dep: T296
- [-] T299 Trackers interactivos y acomodos de fotos. (RF-BP8, RF-BP9) Dep: T297

### L6 · Formatos de oficina y fuentes propias
- [ ] T300 Word/Pages, PowerPoint/Keynote y Excel/Numbers se convierten a PDF al importarlos y se leen y anotan
  como PDF (decisión B3): servicio de conversión (LibreOffice/Gotenberg) y dónde alojarlo. (spec 13b §1) Dep: T279
- [ ] T301 Fuentes propias con aviso de licencias. (RF-BH4) Dep: T288

### LC · Club de lectura (spec 13f)
- [x] T304 Spec 13f y decisiones C1–C6 con Areli; enmienda a la spec 13 (§3.4, §6, §7, §8) y a la 01. Dep: T274
  **Hecho (12 oct 2026):** C1 a su ritmo y en vivo · C2 anotaciones compartidas por omisión y editables por
  todos · C3 sin llamada (no es simple; al largo plazo) · C4 copia propia para cada miembro, que se la queda ·
  C5 hasta 12 · C6 después de L3.
- [x] T305 Datos: `library_clubs`, `library_club_members`, `club_id` y `author_id` en `library_annotations`,
  RLS con `library_club_member()` y `are_connected`, lectura del original para miembros en Storage; en
  Supabase y demo. (spec 13f §5) Dep: T275
  **Hecho (20 oct 2026):**
  - Migración `20261020110000_library_clubs.sql`, con `updated_by` y la desconexión en la base (RF-BC8).
    RLS probada en PGlite: 33 casos.
  - Servicios en Supabase y demo: listar, crear, invitar, retirar invitación, salir, quitar, cerrar, nombre y
    avance. Errores del club traducidos.
  - Copiar el original para quien acepta pasa a T306 (es en R2, no en Storage).
- [x] T306 Crear club desde el menú de la pieza, invitar contactos (tope 12), aceptar con copia propia y aviso
  de espacio, salir, quitar y cerrar sin borrar copias. (RF-BC1 – RF-BC5) Dep: T305, T281
  **Hecho (20 oct 2026):**
  - Migración `20261020120000_library_club_source.sql`: `library_club_source` y Realtime de las tablas del club.
  - `api/library-files.ts` `clubCopy`: copia dentro de R2 el original y su portada.
  - Servicios `getClubBook` y `acceptClubInvite` (con deshacer si falla); hooks en `hooks/use-clubs.ts`.
  - Interfaz: `create-club-sheet.tsx`, `club-contact-picker.tsx`, `club-invitations.tsx` (en Compartido, con el
    número de la pestaña), la pantalla `app/(app)/club/[id].tsx` y la marca de club en la portada.
  - Demo con invitación de muestra y contactos que aceptan solos.
- [x] T307 Anotaciones del club: compartidas por omisión, "Solo para mí", editables por todos con autor y
  color, capa ocultable; al desconectarse se quedan en la copia. (RF-BC6 – RF-BC8) Dep: T306, T286
  **Hecho (20 oct 2026):**
  - Migración `20261020130000_library_club_annotations_realtime.sql`; `subscribeClub` en Realtime.
  - Reglas de autoría en `lib/library/club-annotations.ts`.
  - Lector: compartir por omisión, "Solo para mí", la capa ocultable, la marca de autor (`marcaDeAutor` en el
    motor) y la autoría en la barra, la hoja y el panel.
  - `api/library-files.ts` deja leer las imágenes y stickers de otros vía la RLS.
  - Al desconectarse se quedan en la copia: lo hace la base desde T305.
- [x] T308 Avance de cada quien en el club y en la barra del lector. (RF-BC9) Dep: T306, T279
  **Hecho (20 oct 2026):**
  - `library_club_progress` en la base; RLS probada en PGlite.
  - `listClubProgress` en Supabase y demo; `useClubProgress` se vuelve a pedir cada minuto.
  - Las iniciales en la barra (`ReaderProgress` con `marcas`) y el avance en la pantalla del club.
- [x] T309 Sesión en vivo con Realtime (presence y broadcast): seguir, soltarse, pasar el mando, señalar.
  (RF-BC10 – RF-BC14) Dep: T306, T283
  **Hecho (20 oct 2026):**
  - Canales privados `club-vivo:<club>` y `club-avisos:<club>`; solo los miembros leen y escriben
    (migración `20261020150000`, RLS probada en PGlite).
  - `ClubLiveApi` en Supabase y demo; `useClubLive` calcula quién dirige igual en todos y sigue por CFI o página.
  - Motor: `flash` destella lo señalado. Lector: "Leer en vivo", `ClubLiveBar`, "Señalar" en la selección.
  - Aviso con "Entrar" en toda la app (`useClubLiveNotices`).

- [x] T380 "Aquí va Ana" como en Canva: marco del color del miembro en la página donde va, etiqueta con su ícono y
  nombre (en vivo si tiene el libro abierto, si no donde se quedó) y "Alcanzaste a Ana" la primera vez, fuera de
  la sesión en vivo. (RF-BC9b, aprobada el 30 nov 2026) Dep: T308, T378
  **Hecho (30 nov 2026):**
  - Motor: `public/reader/presence.js` (mensaje `presence`, avisa `presenceSeen`); `cajasDe` sale de la capa de
    anotaciones para el EPUB. Se vuelve a marcar al moverse y al terminar de pintar una página.
  - App: `lib/library/club-presence.ts` (`presenciaEnPagina`, `avisoAlAlcanzar`); quien deja ver su avance pone su
    lugar en su presencia (`mostrarAvance` en `useClubLive`). Visto en el demo (375 px y 1280 px).

- [x] T384 Quien crea el club también lee en una copia: su libro original se queda intacto y lo del club (stickers,
  notas, cambios de los demás) va en la copia. (RF-BC1b, enmienda pedida por Areli el 30 nov 2026) Dep: T306
  **Hecho (30 nov 2026):**
  - Migración `20261130120000_library_club_host_copy.sql`: el anfitrión queda como miembro aceptado sin copia y su
    libro ya no entra al club. Probada en PGlite (todas las migraciones desde cero y 12 casos con RLS).
  - `createClub` hace la copia con lo mismo que aceptar (`copiaDelClub`: pieza nueva, `clubCopy` en R2 y su fila);
    si falla, borra el club. Igual en el demo. La hoja de "Leer en club" lo explica.

### L7 · Conectar a la app
- [x] T302 Library visible en Más y elegible para la barra; una actividad de Lectura se liga a una pieza y la
  abre donde iba. (spec 13 §4) Dep: L1 – L5, LC
  **Hecho (20 oct 2026):**
  - Módulo `library` en `constants/modules` (ruta propia, como Listas); botón en la barra superior web; sin la fila
    de Perfil ni el aviso de "En desarrollo".
  - `activities.library_item_id` (migración `20261020160000`): solo un libro del dueño (trigger, probado en PGlite) y
    `on delete set null`; las repeticiones lo heredan. Igual en el demo.
  - Campo **Libro** con el tema Lectura (`book-field.tsx`) y "Seguir leyendo" en la ficha de la actividad.

### Extras (cuando haya tiempo; decisión de Areli del 19 oct 2026)
- [ ] T292 Escuchar en voz alta con la frase resaltada. (RF-BH6) Dep: T279

### Largo plazo (cuando KAVI se lance al público)
Distribución en iOS y cuenta de Apple Developer · notificaciones push con la app cerrada ·
funciones con IA (categorización, lenguaje natural libre, sugerencias) · código de barras ·
imágenes en listas (gratis en dinero, caro en horas) · sincronización offline real · **voz propia para escuchar
los libros de KAVI Library**: una API de lectura en voz alta con la voz de Areli (grabarla y entrenarla), en
lugar de la voz del sistema (decisión B7, 12 oct 2026) · **llamada de voz del club de lectura** (WebRTC con un
servidor de audio como LiveKit o Daily; spec 13f §6, decisión C3).

### LR · Lectura inmersiva en teléfono y tableta (spec 13b, RF-BR7c; pedido de Areli del 21 dic 2026)
- [x] T402 Inmersiva por omisión en la app y en web táctil (`esLecturaInmersiva`), botón redondo del lector y panel
  flotante que reúne la barra de arriba, la página con la barra de avance y las herramientas (los mismos componentes);
  la página usa todo el alto. La web de escritorio no cambia. (RF-BR7c) Dep: T283, T286
- [x] T403 Fijar: `readerControlsPinned` en las preferencias del dispositivo (por omisión suelto), chincheta rellena,
  fijado la página se acomoda arriba del panel. (RF-BR7c) Dep: T402
- [x] T404 Cierre solo a los 4.5 s sin tocar el panel, pausado mientras se arrastra, busca, elige, anota o hay una
  hoja abierta; tocar el botón o el centro lo cierra; animación de 220 ms con movimiento reducido. (RF-BR7c) Dep: T403
  **Hecho (21 dic 2026, las tres juntas):** `useLecturaInmersiva` (la app siempre; la web solo si es táctil),
  `ReaderFab` y el panel en `book/[id].tsx` con la misma barra de arriba, `ReaderProgress` y las herramientas (la barra
  de abajo se partió en `herramientasAbajo` y `avanceAbajo`, sin duplicar nada). En pantallas bajas y anchas (teléfono
  acostado) el panel va en dos filas. El scroll del PDF deja al final el alto del panel fijo (`--reserva-abajo`).
  Visto en el demo emulando un teléfono (390×844), una tableta (820×1180) y un teléfono acostado (844×390); la web de
  escritorio (1280×800) igual que antes. Pruebas en `reader.test.tsx` (lectura inmersiva).
- [x] T405 "Pantalla completa" en el panel de la lectura inmersiva en la web (`usePantallaCompletaDelNavegador`), solo
  donde el navegador lo deja. (RF-BR7d) Dep: T402
  **Hecho (21 dic 2026):** botón junto a Fijar (Maximize/Minimize), sigue `fullscreenchange`; en el panel el título
  pasó a su propia línea porque ya no cabía junto a los botones. Visto en Chrome emulando un teléfono táctil.
  En la web de escritorio el botón va también en la barra de arriba del lector (Areli no lo encontraba en Chrome).
  En el iPad a pantalla completa se veían franjas blancas arriba y abajo (el fondo del navegador): `html`/`body` llevan
  ahora el fondo de la app. Y para salir sin deslizar: con el panel abierto, arriba, la pastilla "Salir de pantalla
  completa".
- [x] T406 KAVI instalable desde la web: manifest, iconos 192/512 y 180 para iPhone, etiquetas en `+html.tsx`, sin
  romper la CSP. (spec 08, NFR-20)
  **Hecho (21 dic 2026):** `public/manifest.webmanifest`, `public/icons/` (del icono de la app) y `src/app/+html.tsx`
  (además `lang="es"`). El único script en línea sigue siendo el de Expo Router (mismo hash de la CSP). Chrome la da
  por instalable sin errores (`Page.getInstallabilityErrors` sobre la web exportada).

## Fase T — Fitness Together y rutas con GPS (specs 14 y 15, aprobadas el 27 dic 2026)
Del documento de Areli "KAVI Fitness — Product Concept & Development Brief". Primero lo básico de Together; el
diario visual, el álbum de stickers, los demás juegos y los grupos van en specs posteriores (spec 14 §12).

### T0 · Specs
- [x] T412 Specs 14 (Fitness Together) y 15 (GPS) con las decisiones de Areli: lo básico primero, retos de 2,
  Bingo, Medidor compartido y Misión del día, pasos con pregunta aparte (P-1), GPS solo en Android y mapas de
  Google (G-1). Enmiendas: P5 (grabar rutas solo en Android), P8 (Together y GPS en V2), spec 01 (push solo para
  Together), spec 11 (excepción acotada de pasos) y backlog.

### T1 · Retos de dos
- [x] T413 Datos de retos: migración con `challenges`, `challenge_participants`, `challenge_pauses`,
  `challenge_checkins` y `checkin_reactions`, todas con RLS (solo participantes; el check-in lo escribe su
  dueño; índice único reto + entreno), pruebas en PGlite; contratos en `services/together`, Supabase y demo.
  (spec 14 §8) Dep: T412
- [x] T414 Cálculos puros en `lib/together/`: avance por semana en la zona de cada quien, porcentaje de la meta,
  VS por porcentaje, racha juntos por semanas con pausa, gracia mensual y mejor racha; con pruebas.
  (RF-TG6, RF-TG13 – RF-TG16) Dep: T413
- [x] T415 Together en Fitness: retos activos y terminados, "Nuevo reto" en 4 pasos (tipo → pal → meta →
  fechas), invitación con sus reglas (aceptar o rechazar), detalle con el avance de los dos, pausar, salir y
  terminar sin borrar nada. (RF-TG1 – RF-TG8) Dep: T414
- [x] T416 Lo que cuenta: un entreno completado crea su check-in en los retos donde aplica (una vez por reto),
  "Me moví" a mano, corregir hasta el día siguiente, y el pal ve solo el resumen. (RF-TG9 – RF-TG13) Dep: T415

### T2 · Juegos
- [x] T417 Medidor compartido (modo Juntos) con el aporte de cada quien en su color, y VS con el aviso de cómo se
  compara. (RF-TG6, RF-TG20) Dep: T416
- [x] T418 Lista de actividades seguras (`constants/together-activities.ts`, es/en) y Misión del día, con un
  cambio al día. (RF-TG21, RF-TG22) Dep: T416
- [x] T419 Bingo: `bingo_boards` y `bingo_squares` con RLS, tablero 3×3 a 5×5 propio o compartido, casillas al
  azar editables antes de empezar, marcar con un check-in, línea, diagonal, esquinas o tablero lleno.
  (RF-TG17 – RF-TG19) Dep: T418

### T3 · Ánimo y avisos
- [x] T420 Avisos dentro de la app: `notifications` (sin inserción desde el cliente) y `together_settings` con
  RLS, triggers `security definer` en la base que crean los avisos verificando reto y silencios (las horas de
  silencio las usa el push de T422), lista "Avisos" en Together con número en Fitness, y Ajustes → Together.
  (RF-TG25, RF-TG27, RF-TG28) Dep: T415
- [x] T421 Reacciones y empujoncitos (máximo 3 al día, también en el servidor), con su aviso.
  (RF-TG23, RF-TG24) Dep: T420
- [x] T422 Push en Android: `push_tokens` con RLS, registrar el token del dispositivo, enviar por el servicio de
  push de Expo desde una Edge Function de Supabase que llama la base con `pg_net` (P-2), sin sonar en horas de
  silencio. Necesita proyecto de Firebase (gratis, sin tarjeta)
  y APK nuevo. iOS cuando exista la cuenta de Apple Developer. (RF-TG26) Dep: T421
- [x] T423 Avisos que dependen de la hora con `pg_cron` en Supabase (P-2): quedan 3 días, racha juntos cada semana
  con hitos (semanas y días juntos) y reto terminado al pasar su fecha, en la zona de cada quien; sin avisos de
  culpa. (RF-TG29) Dep: T420
- [x] T423a La semana en círculos, Racha · Total · Mejor (con días juntos), "Día 22 de 60" con atajos de duración al
  crear, "Hoy ya te moviste" con deshacer, registros de cada quien y la semana en barras. (RF-TG32 – RF-TG37)
  Dep: T417
- [ ] T423b Resultados al terminar un reto, tus rachas con cada pal arriba de Together y "Actividad de tus pals" con
  reacciones. (RF-TG38, RF-TG39) Dep: T423a, T421
- [ ] T424 Filtro "Retos" en el calendario: mis check-ins y los de mis pals en su color, inicio y fin de cada
  reto. (RF-TG31) Dep: T416

### T4 · Rutas con GPS (Android)
- [ ] T425 Cálculos puros en `lib/gps/`: distancia (haversine), filtro de precisión y saltos, pausas, ritmo y
  velocidad, polilínea codificada; con pruebas. (RF-G4, RF-G6)
- [ ] T426 Datos: `gps_routes` con RLS solo del dueño, Supabase y demo (con una ruta de ejemplo para web).
  (spec 15 §5) Dep: T425
- [ ] T427 Grabar en Android: `expo-location` con tarea y servicio en primer plano, permiso en contexto, pantalla
  de grabación (pausar, seguir, terminar), cola local que sobrevive al cierre. APK nuevo. (RF-G1 – RF-G5, RF-G12)
  Dep: T426
- [ ] T428 Guardar la ruta: sesión en el historial, actividad en el calendario, check-in en retos y resumen con la
  línea de la ruta sin mapa de fondo; borrar solo el mapa. (RF-G6 – RF-G8, RF-G10, RF-G11) Dep: T427, T416
- [ ] T429 Google Maps: proyecto de Google Cloud con facturación (**Areli pone la tarjeta aquí**), presupuesto
  con alertas y topes, llaves restringidas (Android por paquete y SHA-1; web por dominio) en variables de entorno;
  `react-native-maps` en Android y la API de JavaScript en web, sin map ID; mapa en el resumen y el detalle.
  (RF-G6, RF-G9, G-1) Dep: T428

### T5 · Después de lo básico
- [x] T430a Tus totales de Health Connect en tu cuenta y en la web: el teléfono guarda el total diario de pasos,
  distancia y calorías activas (7 días) al abrir, al volver y al ver Actividad; la web los muestra; la tarjeta de
  conexión dice lo que se guarda; desconectar los borra. (spec 11 RF-H10, S8) Dep: T261c
- [x] T430b Entrenos de otras apps cuentan solos en Together como check-in (tipo y minutos), sin contar doble con
  un entreno de KAVI. (spec 14 RF-TG9a, P-3; spec 11 RF-H11) Dep: T430a, T416
- [ ] T430 Retos de pasos y distancia: cuenta solo el total del día de Health Connect, sin pregunta aparte.
  (spec 14 RF-TG7, P-3) Dep: T430b

## Backlog futuro (NO implementar — P8)
Módulos de otras dimensiones (nutrición; KAVI Library ya tiene spec: Fase L) · push remoto fuera de Fitness Together · export/import calendarios · offline completo · plantillas de rutina.
