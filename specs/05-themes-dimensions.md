# Spec 05 — Temas predefinidos y dimensiones del bienestar (F3)

## Objetivo
Clasificar actividades en un toque mediante temas predefinidos, cada uno ligado a una de las 7 dimensiones, con color e icono ya asignados (P3).

## Las 7 dimensiones (fijas)
| Dimensión | Color base | Icono |
|---|---|---|
| Física | #4CAF50 | dumbbell |
| Emocional | #E91E63 | heart |
| Social | #FF9800 | users |
| Intelectual | #2196F3 | book-open |
| Espiritual | #9C27B0 | sparkles |
| Financiera | #009688 | wallet |
| Ocupacional | #607D8B | briefcase |

## Temas predefinidos (seed `is_system=true`)
| Tema | Dimensión | Icono |
|---|---|---|
| Gimnasio | física | dumbbell |
| Caminata/Correr | física | footprints |
| Deporte | física | trophy |
| Cita médica | física | stethoscope |
| Descanso | emocional | moon |
| Journaling/Terapia | emocional | notebook-pen |
| Familia | social | house-heart |
| Amigos | social | users |
| Cita/Pareja | social | heart |
| Estudio | intelectual | graduation-cap |
| Lectura | intelectual | book-open |
| Curso/Clase | intelectual | school |
| Meditación | espiritual | flower-2 |
| Iglesia/Práctica | espiritual | church |
| Finanzas/Pagos | financiera | wallet |
| Presupuesto | financiera | calculator |
| Trabajo | ocupacional | briefcase |
| Junta/Reunión | ocupacional | video |
| Proyecto personal | ocupacional | rocket |

(Los nombres de icono son de `lucide-react-native`; ajustar al set final en implementación.)

## Requerimientos funcionales
- RF-T1. Picker de temas en el formulario de actividad: grid agrupado por dimensión, con búsqueda simple; seleccionar asigna dimensión, color e icono.
- RF-T2. El usuario puede crear temas propios: nombre + dimensión + color (paleta fija de 12) + icono (set curado ~30). CRUD solo de los suyos.
- RF-T3. **Los temas del sistema se pueden personalizar, pero no borrar.** Cada persona
  puede cambiarles el nombre, la dimensión, el color y el icono. Eliminarlos no: son el
  catálogo de partida y quedarse sin él dejaría la app sin forma de clasificar.

  La personalización es **de quien la hace y solo la ve esa persona**. La fila del tema
  del sistema es una sola y la comparten todas las cuentas, así que editarla en sitio le
  cambiaría el tema a todo el mundo: lo que se guarda es una fila aparte por persona y
  tema (`theme_overrides`), y la lista se compone al leer. Los campos que no se tocan
  heredan del tema original.

  **Restablecer los temas del sistema** borra esas personalizaciones y los devuelve a
  como vienen. No alcanza a los temas propios —viven en otra tabla— ni reescribe las
  actividades ya creadas, que conservan el color y el icono que se les copió (RF-T6).
  Pide confirmación, porque deshace trabajo y no se puede deshacer a su vez (NFR-12).

  **Criterio.** *Dado* que cambio el nombre del tema «Gimnasio» a «Gym», *cuando* otra
  persona abre sus temas, *entonces* sigue viendo «Gimnasio»; *y cuando* restablezco los
  temas del sistema, *entonces* el mío vuelve a «Gimnasio» y mis temas propios siguen
  intactos.
- RF-T4. Actividad sin tema es válida (P3): usa color neutro y sin dimensión, y puede clasificarse después.
- RF-T5. Los filtros del calendario usan dimensión y tema (ver RF-C11).
- RF-T6. Si se elimina un tema propio, sus actividades conservan color/icono copiados y quedan sin tema (FK `on delete set null` + copia de estilo al guardar).

### Modo daltonismo — propuesto el 19 oct 2026, aprobado e implementado el 22 oct 2026 (T357)
Pedido de Areli: que toda la app tenga colores amigables para personas con daltonismo.

- RF-T7. **Interruptor "Colores para daltonismo"** en Perfil → Presentación, junto a claro/oscuro. Es del
  dispositivo y aplica en toda la app (iOS, Android y web). Apagado por omisión.
- RF-T8. **Las 7 dimensiones con una paleta segura para los tres tipos de daltonismo** (rojo-verde y azul-amarillo):
  la "bright" de Paul Tol, que conserva el tono de cada dimensión:

  | Dimensión | Normal | Daltonismo |
  |---|---|---|
  | Física | `#4CAF50` | `#228833` verde |
  | Emocional | `#E91E63` | `#EE6677` rojo rosado |
  | Social | `#FF9800` | `#CCBB44` amarillo ocre |
  | Intelectual | `#2196F3` | `#4477AA` azul |
  | Espiritual | `#9C27B0` | `#AA3377` morado |
  | Financiera | `#009688` | `#66CCEE` cian |
  | Ocupacional | `#607D8B` | `#BBBBBB` gris claro |

  Con el modo encendido, **cada actividad se pinta con el color de su dimensión** (los temas de una misma
  dimensión comparten color y se distinguen por su icono), en todas las vistas, filtros, leyendas y gráficas de
  Fitness. Una actividad sin dimensión sigue en el neutro (RF-T4). La letra sobre cada color se elige por contraste.
- RF-T9. **Colores de estado:** éxito en azul en lugar de verde; peligro y aviso conservan rojo y
  ámbar pero **siempre con icono o texto** (✓, ⚠, ✕), nunca solo el color. El azul es `#004488` en claro y
  `#77AADD` en oscuro (azules de Paul Tol): `#4477AA` no llega a 4.5:1 como texto (4.3:1 sobre el claro y 3.9:1
  sobre el oscuro).
- RF-T10. **Personas en el calendario compartido:** sus colores (los 24 de los Nobi) no alcanzan a distinguirse;
  con el modo encendido, cada bloque de otra persona lleva además **su inicial** y la leyenda de personas muestra
  nombre y color juntos.
- RF-T11. **No se toca lo que la persona eligió:** portadas, stickers, colores de post-its, subrayados, cuadros de
  texto y lienzos (13c, 13h) se ven como se pintaron.
- **Criterio.** *Dado* el modo encendido, *cuando* veo una semana con actividades física y emocional, *entonces*
  se pintan `#228833` y `#EE6677` y cada bloque lleva el icono de su tema; *y cuando* lo apago, *entonces* vuelven
  a los colores de su tema.
- **Implementación (T357, 22 oct 2026):**
  - La preferencia `colorblind` vive en el dispositivo (`preferences-store`) y viaja por contexto junto al esquema
    (`ThemeSchemeProvider`, `useColorblind()`), así cambia toda la pantalla a la vez; `useTheme()` entrega los
    tokens con el éxito en azul (`ColorblindColors`).
  - El color de cada dimensión en el modo está en `constants/dimensions.ts` (`colorblind`, `dimensionColor`);
    `lib/color-vision.ts` pinta las actividades (`withSafeColor`) y los temas (`themeColor`) con él.
  - Se aplica en día, tres días, semana, mes y agenda; el detalle de una actividad; los filtros; el selector y la
    lista de temas; los puntos de las 7 dimensiones; y los colores de personas al buscar un hueco juntos.
  - Con el modo, el icono del tema va también en el bloque angosto de la semana y en los chips del mes.
  - La letra o el icono sobre un color se elige por contraste (`textOn`): tinta sobre ocre, cian y gris.
  - Los bloques de otra persona llevan su inicial (`PersonInitial`). La barra de personas ya mostraba nombre y
    color juntos.
  - Las gráficas de Fitness ya eran monocromas (tinta), así que no cambian. Lo que la persona eligió tampoco
    cambia (RF-T11): las listas, sus pendientes y la biblioteca conservan sus colores.

### Daltonismo por tipo e intensidad — propuesto y aprobado el 2 dic 2026 (T386 – T390)
Pedido de Areli: que el modo daltonismo distinga los tipos y que cada persona pueda ajustar los colores a su nivel.
Amplía RF-T7 – RF-T11 (lo de ahí se queda como la opción "No sé / segura para todos").

**Lo que dice la investigación** (NEI; Machado, Oliveira y Fernandes 2009; Birch 2012):
- **Rojo-verde**, lo más común (≈ 8 % de los hombres y 0.4 % de las mujeres de origen europeo):
  - *protanomalía / protanopía* (el rojo se ve débil y oscuro);
  - *deuteranomalía / deuteranopía* (el verde se ve débil). La deuteranomalía sola es ≈ 5 % de los hombres.
- **Azul-amarillo**, raro: *tritanomalía / tritanopía* (azul con verde, amarillo con rosa).
- **Monocromía** (acromatopsia), muy rara: todo en grises.
- Las formas "-anomalía" van de leves a fuertes; las "-anopía" son el extremo. Por eso, además del tipo, cuenta la
  intensidad. El modelo de Machado (2009) simula cada tipo con una intensidad de 0 a 1, y con él se puede comprobar
  si dos colores se distinguen para esa persona.

**Requisitos:**
- RF-T12. **Tipo** en Perfil → Presentación → Colores para daltonismo: No sé (la paleta segura de RF-T8), Rojo débil
  (protán), Verde débil (deután), Azul-amarillo (tritán) o Sin colores (monocromía). Cada opción con una línea que la
  explica en palabras de todos los días.
- RF-T13. **Intensidad**: Leve, Moderada o Fuerte (en monocromía no aplica). Con el tipo y la intensidad, KAVI elige
  para las 7 dimensiones los colores que mejor se separan **simulados con esa visión**: muy distintos entre sí y
  también en claridad (lo claro y lo oscuro se distinguen aunque el tono no).
- RF-T14. **Prueba rápida "¿Los distingues?"**: pares de dimensiones lado a lado; la persona marca los que se le
  parecen y KAVI los separa más (cambia uno de los dos por el siguiente color que mejor se distinga de todos).
- RF-T15. **Ajuste a mano**: cada dimensión puede tomar otro color (de una muestra de colores seguros para su tipo o
  en HEX), con una vista previa de un bloque del calendario; "Restablecer" vuelve a los de su tipo e intensidad.
- RF-T16. **Separar por claridad**: un control que acentúa la diferencia de claridad entre dimensiones (más oscuras
  unas, más claras otras), útil en monocromía y en intensidad fuerte.
- RF-T17. **Texturas en los bloques** (opcional): cada dimensión con su patrón (rayas, puntos, cuadros…) además del
  color y el icono, para que nunca dependa solo del color.
- RF-T18. Lo mismo aplica a los colores de personas del calendario compartido y a los de estado (RF-T9, RF-T10). Lo
  que la persona pintó (RF-T11) no cambia.
- **Decisiones de Areli (2 dic 2026):** se guarda **en la cuenta** (sigue a la persona en teléfono y web; migración
  con RLS), se ajusta **todo** (tipo, intensidad, prueba rápida, a mano y claridad) y las **texturas** van como
  opción, apagadas por omisión.
- **Criterio.** *Dado* "Verde débil · Fuerte", *cuando* veo la semana, *entonces* las 7 dimensiones se distinguen en
  la simulación de deuteranopía (diferencia mínima entre cualquier par por encima del umbral) y las activas en la
  prueba "¿Los distingues?" cambian al marcar un par como parecido.
- **Implementación (T386 – T390, 2 dic 2026).** Simulación de Machado (2009) en `lib/color-vision-sim.ts` (matrices de
  colour-science, en RGB lineal e interpoladas por intensidad; monocromía por luminancia) y distancias en OKLab. La
  paleta sale de una búsqueda local sobre 41 colores de Paul Tol y Okabe-Ito que agranda la menor distancia simulada
  (con más peso a la claridad si se pide) y se reparte a cada dimensión por cercanía a su tono de siempre. El ajuste vive
  en la tabla privada `user_color_vision` (solo su dueña la lee: es un dato de salud, por eso no va en `profiles`).
  Estados (RF-T18 con RF-T9): con las medidas, éxito se separa de peligro y aviso en protán, deután y tritán; en
  monocromía no se distinguen por color y los distingue su icono o texto, que RF-T9 ya exige siempre.

## Criterios de aceptación
- Given el formulario de actividad, When elijo "Gimnasio", Then la actividad queda con dimensión física, color/icono del tema e `is_gym=true`.
- Given un tema propio usado por 5 actividades, When lo elimino, Then las 5 actividades mantienen su apariencia y quedan sin tema, sin errores.
- Given el seed inicial, When un usuario nuevo abre el picker, Then ve los ~19 temas del sistema agrupados por las 7 dimensiones.
- Given un intento de editar un tema del sistema, Then la UI no lo permite y la RLS lo rechaza.
