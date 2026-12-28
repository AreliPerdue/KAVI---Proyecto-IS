# Spec 15 · Fitness: rutas con GPS

> **Aprobada (27 dic 2026)** con las decisiones de Areli: grabar solo en Android por ahora y mapas de Google. Sale del documento "KAVI Fitness — Product Concept & Development
> Brief" (dic 2026), §14. El GPS es una función propia de Fitness, no de Together: sirve sola y además puede contar
> en retos (spec 14). Esta spec cubre la **etapa 1**; segundo plano completo, ritmo por tramos, elevación y rutas
> compartidas van después (§7).

## 1. Dónde funciona (excepción a P5)

- **Grabar** una ruta: solo en **Android** por ahora (decisión de Areli del 27 dic 2026). En iOS, cuando exista
  la cuenta de Apple Developer. En web no se puede grabar.
- **Ver** una ruta ya grabada: en las tres plataformas, web incluida.

## 2. Grabar (RF-G1 – RF-G6)

- **RF-G1. Empezar.** Fitness → **Ruta** → elegir tipo (caminar, correr, trotar, bici) → "Empezar". En web el
  botón no aparece; en su lugar, "Las rutas se graban desde la app de Android".
- **RF-G2. Permiso en contexto.** La ubicación se pide **al tocar "Empezar" la primera vez**, nunca al abrir la
  app, con una explicación: "KAVI usa tu ubicación solo mientras grabas una ruta, para dibujarla y medir la
  distancia". Si la niega, se explica cómo activarla y nada más se rompe.
- **RF-G3. Mientras graba.** Pantalla grande con tiempo, distancia y ritmo actual, y botones **Pausar** /
  **Seguir** / **Terminar**. Android muestra una notificación fija "KAVI está grabando tu ruta" mientras dure,
  para que siga grabando con la pantalla apagada y para que siempre se vea que el GPS está activo. Terminar pide
  confirmación.
- **RF-G4. Puntos.** Se guarda cada punto con latitud, longitud, hora y precisión. Se descartan los puntos con
  precisión peor que 30 m y los saltos imposibles (más de 50 km/h caminando o corriendo, más de 80 km/h en bici).
  La pausa corta la línea: lo recorrido en pausa no cuenta ni se dibuja.
- **RF-G5. Sin perder la ruta.** Los puntos se guardan en el teléfono mientras graba (como la cola del Gym
  Tracker). Si la app se cierra o no hay internet, la ruta sigue ahí al volver y se sube cuando haya conexión.
- **RF-G6. Resumen al terminar.** Mapa con la línea, marcas de inicio y fin, distancia, duración (sin pausas),
  ritmo promedio en min/km (caminar y correr) o velocidad en km/h (bici). Las calorías, si se muestran, llevan
  "≈ estimado" (RF-F65). Botones "Guardar" y "Descartar".

## 3. Dónde aparece (RF-G7 – RF-G9)

- **RF-G7. Una ruta es una sesión de Fitness.** Al guardar, se crea la sesión en el historial de Fitness y una
  actividad en el calendario con el tema de caminar, correr o bici (P1, P6). No hay que registrarla dos veces.
- **RF-G8. Cuenta en retos.** Si hay un reto activo de días, minutos o entrenos (spec 14), la ruta crea su
  check-in igual que un entreno (RF-TG9). El pal ve el resumen (tipo, minutos), **no el mapa**.
- **RF-G9. Detalle.** Tocar la sesión o la actividad abre el mapa con la ruta y sus números, en las tres
  plataformas.

## 4. Privacidad (RF-G10 – RF-G12)

- **RF-G10. La ruta es privada siempre en esta versión.** Su visibilidad es aparte de la de la actividad: aunque
  la actividad se comparta en el calendario, el mapa no se comparte.
- **RF-G11. Borrar.** Borrar la sesión borra sus puntos. Se puede borrar solo el mapa y dejar los números.
- **RF-G12. Nada en segundo plano sin grabar.** KAVI no lee la ubicación fuera de una grabación activa ni la
  manda a nadie más que a tu cuenta.

## 5. Lo técnico

- **Ubicación:** `expo-location` con la tarea de `expo-task-manager` y servicio en primer plano de Android
  (notificación fija). Son nativas: piden **APK nuevo**. Verificar en la documentación de SDK 57 qué permiso pide
  Android para seguir grabando con la pantalla apagada y declarar solo ese.
- **Mapa (decisión G-1 de Areli, 27 dic 2026): Google Maps.** En Android, `react-native-maps` con el proveedor de
  Google (el mapa básico del SDK de Android es gratis y sin límite; **sin map ID**, porque los mapas con map ID se
  cobran por carga). En web, la API de JavaScript de Google Maps en un componente `.web.tsx` (10,000 cargas gratis
  al mes; luego se cobra por cada mil). Una sola capa de datos y la misma línea de ruta en las dos.
  - **Cuenta:** proyecto de Google Cloud con cuenta de facturación (la tarjeta la pone Areli cuando lleguemos a las
    tareas del mapa). Presupuesto con alertas y **topes diarios** en la consola para que ningún abuso genere cargos.
  - **Llaves:** dos, restringidas: la de Android al paquete de la app y su huella SHA-1; la de web a los dominios de
    KAVI. Viven en variables de entorno (`.env` y EAS/Vercel), nunca en el repo.
  - Si el mapa se complica, el resumen puede dibujar solo la línea de la ruta sin mapa de fondo como paso
    intermedio; las rutas guardadas no dependen del proveedor del mapa.
- **Datos:** tabla `gps_routes` (sesión, tipo, distancia, duración, puntos como polilínea codificada, caja que la
  contiene) con RLS **solo del dueño**, y su versión en el modo demo (con una ruta de ejemplo para web).
  Distancia con la fórmula de haversine en `src/lib/gps/`, con pruebas.

## 6. Criterios de aceptación

- *Dado* que estoy en Android y nunca he grabado, *cuando* toco "Empezar", *entonces* KAVI me explica para qué
  quiere la ubicación antes de pedirla.
- *Dado* una caminata de 2 km con una pausa de 5 min, *cuando* termino, *entonces* veo la línea cortada en la
  pausa, ≈ 2 km y una duración sin esos 5 minutos.
- *Dado* que bloqueo la pantalla mientras grabo, *cuando* la desbloqueo 10 min después, *entonces* la ruta siguió
  grabando y la notificación fija estuvo visible todo el tiempo.
- *Dado* que la app se cierra a media ruta, *cuando* la abro, *entonces* la grabación sigue o se puede terminar
  con los puntos que ya tenía.
- *Dado* que guardo una ruta, *cuando* abro el calendario, *entonces* aparece la actividad de ese día y al
  abrirla veo el mapa.
- *Dado* que estoy en web, *cuando* abro una ruta grabada en el teléfono, *entonces* veo el mapa y sus números,
  y no hay botón para grabar.
- *Dado* que comparto con Ana la actividad de mi carrera, *cuando* ella la abre, *entonces* no ve el mapa.

## 7. Después

Grabar en iOS · segundo plano más largo y pausa automática · tramos (splits) y elevación · compartir rutas
escondiendo el inicio y el fin · rutas favoritas · retos por distancia (spec 14, P-1) · "Recuerdo de ruta" para
el diario (spec 14a).
