/**
 * NOTA para escribir pruebas de UI con @testing-library/react-native v14:
 * `render` y `fireEvent` son ASINCRONOS y hay que esperarlos. Un `fireEvent`
 * sin `await` deja actualizaciones de estado pendientes que rompen las pruebas
 * siguientes del mismo archivo con errores enganosos ("Unable to find an
 * element..."), aunque el arbol se renderice bien.
 *
 * Ademas, RNTL excluye de las consultas los elementos que considera
 * inaccesibles —un TextInput con `editable={false}` o `secureTextEntry`—, asi
 * que para inspeccionarlos hay que pasar `{ includeHiddenElements: true }`.
 */

/**
 * Las pruebas se escribieron con los textos en espanol: se fija el idioma para que no dependan
 * del idioma de la computadora donde corren (spec 12).
 */
globalThis.__KAVI_SYSTEM_LANGUAGE__ = 'es';

/**
 * Preparacion comun de las pruebas de UI.
 *
 * `react-native-safe-area-context` lee medidas del sistema operativo que en Jest
 * no existen: sin esto, cualquier pantalla que use `useSafeAreaInsets` revienta.
 * Se devuelven insets fijos para que los layouts sean deterministas.
 */
jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 47, right: 0, bottom: 34, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    SafeAreaProvider: ({ children }) => children,
    SafeAreaConsumer: ({ children }) => children(insets),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

/**
 * `lucide-react-native` se publica como ESM y Jest no puede requerirlo sin
 * transformarlo. Como los iconos son decorativos —van siempre junto a texto y se
 * ocultan a los lectores de pantalla (kavi-design §5)—, se sustituyen por una
 * vista vacia que conserva las props. El Proxy cubre cualquier icono sin tener
 * que enumerarlos.
 */
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icono = (nombre) => {
    const C = (props) => React.createElement(View, { ...props, testID: props.testID ?? `icono-${nombre}` });
    C.displayName = nombre;
    return C;
  };
  return new Proxy({}, {
    get: (cache, nombre) => {
      if (nombre === '__esModule') return true;
      if (typeof nombre !== 'string') return undefined;
      if (!cache[nombre]) cache[nombre] = Icono(nombre);
      return cache[nombre];
    },
  });
});


/**
 * Reanimated 4 no se puede simular con su mock oficial: ese importa el propio
 * `index` de la libreria, que arranca `react-native-worklets` y falla sin modulo
 * nativo. Como toda la app usa solo cinco funciones —y en un unico componente,
 * `ui/switch-row`— se sustituyen por su resultado final: en pruebas interesa el
 * estado al que llega la animacion, no los fotogramas intermedios.
 */
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, ScrollView } = require('react-native');
  const animado = (Base) => {
    const C = React.forwardRef((props, ref) => React.createElement(Base, { ...props, ref }));
    C.displayName = `Animated(${Base.displayName ?? 'View'})`;
    return C;
  };
  /** Un valor compartido de mentira: `.value` y `.get()`/`.set()` leen y escriben lo mismo. */
  const valorCompartido = (inicial) => {
    const v = { value: inicial };
    v.get = () => v.value;
    v.set = (x) => {
      v.value = typeof x === 'function' ? x(v.value) : x;
    };
    return v;
  };
  /** Lo que devuelve `FadeIn.duration(200)` y compañía: algo que se puede seguir encadenando. */
  const animacionDeEntrada = () => {
    const a = {};
    for (const m of ['duration', 'delay', 'reduceMotion', 'springify', 'damping', 'easing', 'withInitialValues']) a[m] = () => a;
    return a;
  };
  const Animated = {
    View: animado(View),
    Text: animado(Text),
    ScrollView: animado(ScrollView),
    // `react-native-gesture-handler` lo usa al cargarse para envolver sus vistas.
    createAnimatedComponent: (Base) => animado(Base),
  };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useDerivedValue: (fn) => valorCompartido(fn()),
    useAnimatedStyle: (fn) => fn(),
    useSharedValue: (inicial) => valorCompartido(inicial),
    // Reanimated 4 también lee y escribe con .get()/.set(), que el React Compiler prefiere.
    useAnimatedReaction: () => undefined,
    useAnimatedRef: () => ({ current: null }),
    measure: () => null,
    scrollTo: () => undefined,
    cancelAnimation: () => undefined,
    Easing: { out: (f) => f, in: (f) => f, inOut: (f) => f, cubic: (t) => t, quad: (t) => t, linear: (t) => t, ease: (t) => t },
    withTiming: (destino) => destino,
    withSpring: (destino) => destino,
    // Las animaciones que se repiten (las gelatinas y el Nobi del hub): en pruebas, el valor al que van.
    withRepeat: (animacion) => animacion,
    /** Sin fotogramas: se devuelve el extremo al que corresponde el progreso. */
    interpolateColor: (progreso, _entrada, salida) => salida[progreso >= 1 ? salida.length - 1 : 0],
    interpolate: (progreso, _entrada, salida) => salida[progreso >= 1 ? salida.length - 1 : 0],
    useReducedMotion: () => false,
    runOnJS: (fn) => fn,
    // Animaciones de entrada y salida: sin fotogramas en las pruebas; solo se encadenan.
    ...Object.fromEntries(['FadeIn', 'FadeOut', 'FadeInDown', 'FadeOutDown', 'SlideInDown', 'SlideOutDown'].map((n) => [n, animacionDeEntrada()])),
  };
});


/**
 * React Query agrupa sus notificaciones con un `setTimeout`, que en Jest dispara
 * despues de terminar la prueba: deja un manejador abierto y provoca avisos de
 * "update not wrapped in act". En pruebas se planifica de forma sincrona, que es
 * lo que recomienda la propia libreria.
 */
const { notifyManager } = require('@tanstack/react-query');
notifyManager.setScheduler((callback) => callback());

/**
 * Expo Router depende del arbol de rutas y del contexto de navegacion, que en
 * Jest no existen. Se sustituye por lo minimo que usan las pantallas:
 *  - `Link` con `asChild` devuelve su hijo tal cual, que es lo que hace en la app.
 *  - `router` y `useRouter` exponen espias, para comprobar la navegacion.
 *  - `useLocalSearchParams` se configura por prueba con `setParametrosDeRuta`.
 * Los contenedores de navegacion (`Stack`, `Tabs`) solo pintan a sus hijos.
 */
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
  dismiss: jest.fn(),
  dismissAll: jest.fn(),
  setParams: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParametrosDeRuta = {};

global.mockRouter = mockRouter;

/**
 * Navegacion del navegador de pestanas. Guarda los oyentes por evento para que una
 * prueba pueda dispararlos: `dispararEventoDeNavegacion('tabPress')`.
 */
const mockOyentesNavegacion = new Map();
const mockNavigation = {
  setOptions: jest.fn(),
  addListener: jest.fn((evento, cb) => {
    const lista = mockOyentesNavegacion.get(evento) ?? [];
    lista.push(cb);
    mockOyentesNavegacion.set(evento, lista);
    return () => mockOyentesNavegacion.set(evento, (mockOyentesNavegacion.get(evento) ?? []).filter((x) => x !== cb));
  }),
};
global.dispararEventoDeNavegacion = (evento) => {
  for (const cb of mockOyentesNavegacion.get(evento) ?? []) cb();
};
global.setParametrosDeRuta = (params) => { mockParametrosDeRuta = params ?? {}; };

jest.mock('expo-router', () => {
  const React = require('react');
  const { View } = require('react-native');
  const contenedor = (nombre) => {
    const C = ({ children }) => React.createElement(View, { testID: nombre }, children);
    C.displayName = nombre;
    C.Screen = () => null;
    C.Protected = ({ children }) => children;
    return C;
  };
  return {
    __esModule: true,
    router: mockRouter,
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParametrosDeRuta,
    useGlobalSearchParams: () => mockParametrosDeRuta,
    usePathname: () => '/',
    useSegments: () => [],
    useNavigation: () => mockNavigation,
    useFocusEffect: (efecto) => React.useEffect(efecto, [efecto]),
    Link: ({ children, asChild }) => (asChild ? children : React.createElement(View, null, children)),
    Redirect: () => null,
    Stack: contenedor('stack'),
    Tabs: contenedor('tabs'),
    Slot: ({ children }) => children,
    SplashScreen: { preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() },
  };
});

beforeEach(() => {
  for (const fn of Object.values(mockRouter)) if (typeof fn.mockClear === 'function') fn.mockClear();
  mockOyentesNavegacion.clear();
  mockNavigation.addListener.mockClear();
  mockParametrosDeRuta = {};
});

/**
 * Gestos. Su `jestSetup` oficial no basta: `GestureDetector` monta el puente
 * con Reanimated (`useEvent`, `useComposedEventHandler`...) y nuestro mock de
 * Reanimated no reproduce ese puente. Como los gestos no son lo que prueban
 * estas pruebas, se sustituye la libreria entera: `GestureDetector` pinta a sus
 * hijos y `Gesture` devuelve un constructor encadenable que no hace nada.
 */
jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View, ScrollView, Pressable, FlatList } = require('react-native');

  const encadenable = () => {
    const gesto = new Proxy({}, { get: () => () => gesto });
    return gesto;
  };
  const Gesture = new Proxy({}, { get: () => encadenable });

  const passthrough = (nombre) => {
    const C = ({ children }) => React.createElement(React.Fragment, null, children);
    C.displayName = nombre;
    return C;
  };

  return {
    __esModule: true,
    Gesture,
    GestureDetector: passthrough('GestureDetector'),
    GestureHandlerRootView: ({ children }) => React.createElement(View, null, children),
    Directions: {},
    State: {},
    ScrollView,
    FlatList,
    TouchableOpacity: Pressable,
    RectButton: Pressable,
    BaseButton: Pressable,
    PanGestureHandler: passthrough('PanGestureHandler'),
    TapGestureHandler: passthrough('TapGestureHandler'),
  };
});

/**
 * El swipe de filas del gym (`ReanimatedSwipeable`) es un sub-módulo y no lo cubre el mock
 * de arriba. Pinta a sus hijos: las acciones de deslizar se prueban por el menú de la fila,
 * que ofrece lo mismo.
 */
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const Swipeable = React.forwardRef(({ children }, _ref) => React.createElement(React.Fragment, null, children));
  Swipeable.displayName = 'ReanimatedSwipeable';
  return { __esModule: true, default: Swipeable, SwipeDirection: { LEFT: 'left', RIGHT: 'right' } };
});

/**
 * `react-native-worklets` es el motor que Reanimated 4 usa para ejecutar codigo
 * en el hilo de UI; en Jest no existe ese hilo. `runOnJS` devuelve la funcion
 * tal cual, que es justo su efecto observable desde JavaScript.
 */
jest.mock('react-native-worklets', () => ({
  __esModule: true,
  runOnJS: (fn) => fn,
  runOnUI: (fn) => fn,
  createWorkletRuntime: () => ({}),
  isWorkletFunction: () => false,
}));

/**
 * Módulos nativos del gym (spec 07 v2): pitidos de los timers, vibración y compartir la
 * tarjeta del resumen. En Jest no hay módulo nativo detrás; lo que se prueba es que la app
 * los llame, no el sonido.
 */
jest.mock('expo-audio', () => ({
  __esModule: true,
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), seekTo: jest.fn(), remove: jest.fn(), volume: 1 })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({
  __esModule: true,
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('expo-sharing', () => ({
  __esModule: true,
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-native-view-shot', () => ({ __esModule: true, captureRef: jest.fn(() => Promise.resolve('file://tarjeta.png')) }));
