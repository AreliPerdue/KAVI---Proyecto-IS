# Constitution — KAVI

Principios permanentes del proyecto. Toda spec, plan y tarea debe cumplirlos. Si un cambio los contradice, se rechaza o se renegocia explícitamente.

## P1. El calendario es la estrella
El calendario es el centro de la app y el punto de entrada a todo: crear/editar actividades, clasificarlas, compartirlas, coordinar horarios y acceder a módulos especializados (fitness). Ninguna funcionalidad debe requerir salir del flujo del calendario para tareas cotidianas.

## P2. Simplicidad primero
Campos abiertos y sencillos antes que formularios rígidos. Cada pantalla debe poder usarse sin tutorial. Si una feature puede resolverse con menos pasos, se hace con menos pasos. Nada de configuraciones avanzadas en V1.

## P3. Las 7 dimensiones estructuran, no estorban
Física, emocional, social, intelectual, espiritual, financiera y ocupacional. Clasificar una actividad debe tomar un toque (temas predefinidos con dimensión, color e icono ya asignados). La clasificación nunca es obligatoria para guardar una actividad.

## P4. Privacidad por diseño
- RLS activo en todas las tablas desde su creación; el cliente jamás confía en filtros de UI para seguridad.
- Lo compartido es opt-in, granular y revocable. Por defecto, nada se comparte.
- Un usuario solo ve de otros lo que le fue explícitamente compartido.

## P5. Multiplataforma real
Toda funcionalidad de V1 debe operar en iOS, Android y web con experiencia equivalente. Se prefieren soluciones compatibles con las tres plataformas sobre soluciones óptimas en una sola. Excepción documentada: notificaciones push en web pueden degradarse a recordatorios in-app. Excepción documentada (enmienda del 4 oct 2026, spec 11): la lectura de datos de salud existe solo en iOS y Android, porque la web no tiene acceso a ellos; en web, Fitness muestra el Gym Tracker completo y un aviso de que la actividad del teléfono se ve en la app. Excepciones documentadas (enmienda del 12 oct 2026, spec 13): en KAVI Library, la presión e inclinación del lápiz existen solo con Apple Pencil (en web se dibuja sin presión); y el diccionario usa la fuente que cada plataforma ofrece (el del sistema donde exista, un enlace a la RAE donde no). Excepción documentada (enmienda del 27 dic 2026, spec 15): grabar una ruta con GPS existe solo en Android mientras no haya cuenta de Apple Developer, y nunca en web; ver una ruta ya grabada funciona en las tres plataformas.

## P6. Arquitectura modular alrededor de la actividad
La **actividad** es la entidad central. Los módulos especializados (fitness en V1; lectura, nutrición, etc. en el futuro) se conectan a actividades, nunca al revés. Agregar un módulo futuro no debe requerir modificar el calendario.

## P7. Incremental y verificable
Se construye por fases (tasks.md). Cada fase termina con un incremento funcional probado. No se inicia una fase sin cerrar los hitos de la anterior. Entrega final: **26 de septiembre de 2026**.

## P8. Alcance V1 cerrado
V1 = auth + calendario + temas/dimensiones + compartido con reminders compartidos + mini gym tracker + compatibilidad multiplataforma. Todo lo demás (nutrición, métricas avanzadas, chat, etc.) se documenta como futuro y **no se implementa**, salvo lo que una enmienda traiga explícitamente al alcance.

**Enmienda (27 dic 2026, specs 14 y 15).** Se agregan al alcance V2 **Fitness Together** (retos de dos personas, rachas juntos, Bingo, Medidor compartido, Misión del día, reacciones, empujoncitos y avisos entre pals, con notificaciones push enviadas desde el servidor) y las **rutas con GPS** de Fitness. Siguen P1 y P6: lo que cuenta en un reto sale de los entrenos y actividades del calendario, y el calendario sigue siendo uno solo. Los reminders del calendario siguen siendo notificaciones locales.

**Enmienda (13 oct 2026, spec 13).** Se retira la excepción de P5 que fijaba el *libro real* en horizontal en el teléfono: ahora funciona en vertical (una página) y en horizontal (dos), en las tres plataformas.

**Enmienda (12 oct 2026, spec 13).** Se agrega al alcance V2 **KAVI Library** (antes "KAVI Reader"), el módulo de la dimensión intelectual: leer, anotar y crear (decisión B1). Se desarrolla **oculto** —fuera de Más y de la barra— y solo se muestra al cerrar la etapa L7 de `tasks.md`, cuando esté pulido. Sigue P6: se conecta a las actividades de Lectura, nunca al revés. Nutrición y los demás módulos siguen fuera.

**Enmienda (4 oct 2026, spec 11).** Se agrega al alcance V2: *Fitness amplio*, la lectura, con permiso explícito, de datos de actividad desde la plataforma de salud del dispositivo (Health Connect en Android y HealthKit en iOS). Solo lectura; sin escritura hacia esas plataformas ni métricas de recuperación en esta versión.

## P9. Rendimiento perceptible
Vistas principales del calendario cargan y muestran actividades en ≤ 3 segundos en condiciones normales. Estados de carga y error visibles siempre.

## P10. Español como idioma base
UI, textos, mensajes de error y documentación en español. El código (identificadores) en inglés.
