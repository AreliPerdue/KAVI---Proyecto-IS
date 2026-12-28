# Spec 03 — Autenticación y perfil (F1)

## Objetivo
Registro, inicio de sesión y sesión persistente con Supabase Auth (email + contraseña), y perfil básico editable.

## Historias de usuario
- HU-A1: Yo como persona usuaria, quiero registrarme con correo y contraseña para tener mi calendario personal.
- HU-A2: Yo como persona usuaria, quiero iniciar sesión y que la sesión persista para no autenticarme cada vez.
- HU-A3: Yo como persona usuaria, quiero editar mi nombre visible y username para que mis contactos me identifiquen.
- HU-A4: Yo como persona usuaria, quiero cerrar sesión para proteger mi cuenta en dispositivos compartidos.

## Requerimientos funcionales
- RF-A1. Registro con email y contraseña (mín. 8 caracteres). El **email es el identificador único e inmutable** de la cuenta. Además, cada persona tiene un **username público y único** (`@usuario`, minúsculas, números y guion bajo, 3–30) que se propone automáticamente al alta y **sirve para que la encuentren sus contactos** (RF-S1). El correo identifica la cuenta; el username es cómo te encuentran, y por eso sí se puede cambiar.
- RF-A2. Al registrarse se crea automáticamente su fila en `profiles` (trigger).
- RF-A3. Login con email + contraseña; errores claros en español ("Credenciales incorrectas", "Sin conexión").
- RF-A4. Persistencia de sesión: en nativo con SecureStore/AsyncStorage como storage del cliente Supabase; en web con el storage por defecto. Auto-refresh de token activado.
- RF-A5. Rutas protegidas: sin sesión → redirect a `/login`; con sesión → redirect a `/(app)/calendar`. Implementado con grupos de Expo Router y un `AuthProvider`.
- RF-A6. Pantalla de **Perfil y ajustes**: identidad (avatar con iniciales, nombre visible, username, correo), resumen de uso en tarjetas (actividades del mes, amigos, temas propios, entrenamientos) y ajustes agrupados en tarjetas al estilo de una lista de configuración: accesos a temas / amigos / disponibilidad, estado de los recordatorios (RF-C10) y versión. Lo de la cuenta vive en la hoja de editar perfil (RF-A9); cerrar sesión es la acción destructiva final y pide confirmación (NFR-12). En modo demo se añade el cambio rápido de cuenta.
- RF-A7. Recuperación de contraseña por email (flujo estándar de Supabase) **con código de 6 dígitos**, como el alta (RF-A8): en tres pantallas: correo → **código** → contraseña nueva y confirmación. El código va en seis cuadritos y se verifica solo al completarlo (también hay botón "Verificar código"); **reenviar** se habilita al minuto con cuenta regresiva ("Reenviar código en 0:45" → "No recibí ningún código, reenviar"), y se puede cambiar el correo. El correo trae además un botón que abre la web con el correo y el código puestos y lo verifica solo. En la pantalla de la contraseña nueva, "Cancelar" cierra la sesión y vuelve al principio. Verificar el código abre sesión; hasta fijar la contraseña nueva la app no entra al calendario, y si se sale antes, la sesión se cierra. El mensaje tras pedir el código no dice si el correo tiene cuenta. (20 dic 2026: el enlace llevaba a una página que no existía y la dirección de retorno de Supabase apuntaba a `localhost`; T398.)
- RF-A8. **Alta por pasos**, una pregunta por pantalla con indicador de progreso y vuelta atrás: (1) nombre, (2) correo, (3) **usuario**, (4) **código de un solo uso de 6 dígitos** enviado a ese correo, en cuadritos que se verifican solos al completarlo, con opción de reenviarlo al minuto (como en RF-A7), (5) contraseña y confirmación. Verificar el código ya abre sesión, así que hasta fijar la contraseña la app se mantiene en el alta y no entra al calendario. Si se abandona después de verificar, la sesión se cierra: la cuenta queda creada sin contraseña y se recupera con RF-A7. El **usuario** se pide en su propio paso, entre el correo y el código: llega propuesto —el primero libre derivado del correo— y se puede aceptar o cambiar. Va ahí y no antes porque solo con el correo ya escrito se puede derivar una propuesta, y antes del código porque la cuenta nace al verificarlo y es el trigger de la base quien escribe el username.
- RF-A9. Desde Perfil, la tarjeta de identidad abre una hoja con **todo lo editable de la cuenta**: nombre, **username**, correo (visible pero bloqueado) y acceso a cambiar la contraseña. El username se puede cambiar **siempre y cuantas veces quiera**; se escribe sin arroba, se normaliza a minúsculas y se rechaza si ya lo tiene otra persona (índice único sobre `lower(username)`, así que `Pedro` y `pedro` son el mismo). La tarjeta muestra `@usuario` bajo el nombre, que es lo que se le pasa a alguien para que te encuentre. El cambio de contraseña pide la actual y la comprueba antes de aplicarlo.

- RF-A12. **Eliminar cuenta** (T263, 5 oct 2026; lo exigen Google Play y Apple, y es la vía de cancelación del
  aviso de privacidad). En Perfil, al final, "Eliminar cuenta" abre una hoja que dice exactamente qué se borra
  (perfil, calendario, temas, recordatorios, listas, entrenamientos, contactos y lo compartido) y qué les pasa a
  los demás (dejan de ver lo que les compartiste; lo que otras personas te compartieron sigue siendo suyo; los
  pendientes que agregaste a listas ajenas se borran; los que palomeaste ahí siguen hechos, sin tu nombre). Pide
  la contraseña actual y una confirmación explícita; no se puede deshacer. El borrado es **inmediato y total**:
  una función de la base (`delete_my_account`, `security definer`, solo para `authenticated`) borra el usuario de
  `auth.users` y todo cae en cascada. En el dispositivo se borran la cola de series pendientes y el descanso en
  curso, se cancelan los avisos programados y se cierra la sesión. Hay además una página **pública**
  `/eliminar-cuenta` (sin iniciar sesión) que explica cómo hacerlo y ofrece el correo de contacto, que es el
  enlace web que pide Google Play.

- RF-A13. **Edad mínima y consentimiento** (T264, 5 oct 2026; aviso de privacidad y LFPDPPP 2025). Antes de usar
  KAVI, toda cuenta pasa una vez por **"Antes de empezar"**: la nueva justo después de crearla, la existente al
  entrar. Pide la **fecha de nacimiento** y la **aceptación expresa** del aviso de privacidad (publicado en
  `/privacidad`) y del tratamiento de los datos de bienestar. Se guarda en `account_consents` (solo la ve su
  dueño; es aparte del cumpleaños de RF-A10, que ven los contactos), con la versión del aviso aceptada.
  - **Menos de 16 años:** KAVI no se puede usar; la cuenta recién creada se elimina ahí mismo (RF-A12).
  - **16 o 17:** se pide el correo de su **madre, padre o tutor**. KAVI le envía un correo con un enlace a
    `/consentimiento` donde **aprueba o no**. Hasta que apruebe, la app muestra una espera con opción de reenviar,
    cambiar el correo, cerrar sesión o eliminar la cuenta. El enlace vence en 7 días y sirve una sola vez.
  - **Quién genera el enlace:** solo el servidor. La base crea el token (`create_guardian_consent`) únicamente
    para quien presenta el secreto del servidor de correo (Vercel, `/api/guardian-consent`, Gmail); la app nunca
    lo ve, así que nadie puede aprobarse a sí mismo. El estado vive en `guardian_consents`, que la app solo lee.
  - Si el aviso cambia de versión, se vuelve a pedir la aceptación.

- RF-A14. **Continuar con Google** (pedido de Areli del 20 dic 2026; T399 – T401). En `/login` y en el primer paso
  de `/register` hay un botón **"Continuar con Google"**, con la marca de Google como pide su guía. Un toque y listo:
  - **Sin cuenta:** se crea sola. El nombre visible es el de Google; el **usuario** es el primero libre derivado del
    correo (las mismas reglas de RF-A8) y se cambia después en Perfil (RF-A9). No se pide contraseña. Después pasa por
    "Antes de empezar" (RF-A13) como cualquier cuenta nueva.
  - **Con cuenta del mismo correo:** entra a esa misma cuenta (Supabase une las identidades del mismo correo
    verificado); no se crea otra.
  - **Web:** el navegador va a Google y vuelve a la página de KAVI ya con sesión. **Teléfono:** se abre una pestaña del
    navegador del sistema y vuelve a la app por `kavi://auth/callback`.
  - Si Google no está activado en el servidor, el botón no aparece (se pregunta a `/auth/v1/settings`), así nunca hay
    un botón que falle. Si se cancela en Google, se vuelve al inicio de sesión sin error.
  - **Sin contraseña:** una cuenta que solo entra con Google puede crear una con "Olvidé mi contraseña" (RF-A7). Al
    **eliminar la cuenta** (RF-A12) puede confirmar con un **código de 6 dígitos al correo** en lugar de la contraseña;
    "Cambiar contraseña" en Perfil le explica que primero la cree con "Olvidé mi contraseña".
  - El nombre y el correo de Google se usan solo para la cuenta; la foto de Google no se usa (el avatar es Nobi o las
    iniciales, RF-A11).

## Fuera de alcance
Otros proveedores sociales (Apple, Facebook…), verificación en dos pasos.

## Criterios de aceptación
- Given un email no registrado, When completa los 4 pasos del alta, Then queda autenticado, existe su profile y aterriza en el calendario.
- Given un email ya registrado, When lo escribe en el paso 2, Then ve "Ese correo ya está registrado" y no se envía ningún código.
- Given un código incorrecto, When lo envía, Then ve "El código no es correcto" y sigue en el paso 3.
- Given el alta verificada pero sin contraseña, When cierra la pantalla de registro, Then vuelve a login sin sesión abierta.
- Given sesión iniciada, When cambia su contraseña con la actual correcta, Then la anterior deja de funcionar y la nueva sí.
- Given sesión iniciada, When escribe mal su contraseña actual, Then ve "Credenciales incorrectas" y la contraseña no cambia.
- Given sesión iniciada, When cierra y reabre la app, Then sigue autenticado sin pantalla de login.
- Given sesión cerrada, When navega a cualquier ruta de la app, Then es redirigido a login.
- Given contraseña de 5 caracteres, When intenta registrarse, Then ve error de validación antes de llamar al backend.
- Given sesión iniciada, When elimina su cuenta con su contraseña correcta, Then vuelve a login, su correo ya no
  inicia sesión y no queda ninguna fila suya en la base; sus contactos dejan de ver lo que les compartía.
- Given sesión iniciada, When escribe mal su contraseña al eliminar la cuenta, Then ve "Credenciales incorrectas"
  y la cuenta sigue intacta.
- Given que no tiene sesión, When abre `/eliminar-cuenta` en el navegador, Then ve cómo eliminar su cuenta y el
  correo de contacto.
- Given una cuenta nueva con fecha de nacimiento de hace 15 años, When la confirma, Then ve que KAVI es para 16+ y
  la cuenta se elimina.
- Given una cuenta de 17 años, When escribe el correo de su madre, padre o tutor, Then ese adulto recibe un enlace y
  la app espera; When el adulto aprueba, Then la app se abre; When no aprueba, Then la app sigue cerrada y lo dice.
- Given una cuenta adulta sin aceptar el aviso, When entra, Then no ve el calendario hasta aceptarlo.
- Given un correo de Google sin cuenta en KAVI, When toca "Continuar con Google" y elige su cuenta, Then KAVI crea
  su cuenta con su nombre y un usuario libre, y pasa a "Antes de empezar".
- Given una cuenta de KAVI con contraseña y el mismo correo de Google, When entra con Google, Then ve sus mismos datos.
- Given una cuenta que solo entra con Google, When elimina su cuenta, Then confirma con el código que le llega al
  correo y la cuenta se borra.
- Given Google desactivado en el servidor, When abre el inicio de sesión, Then no ve el botón de Google.

## UI mínima
`/login` y `/register` (5 pasos) con "Continuar con Google" (RF-A14), `/forgot-password`, `/(app)/profile`. Formularios simples, botón deshabilitado durante submit, estados de carga y error visibles (P9).

- RF-A10. **Cumpleaños.** El perfil puede guardar la fecha de nacimiento. Aparece en
  el calendario propio como actividad de todo el día con icono de pastel, y en el de
  los **contactos aceptados**: es el sentido de ponerlo, que alguien se acuerde. No
  es un dato obligatorio y se puede dejar sin definir.

  Se guarda la fecha completa con año, no solo día y mes: descartar el año después es
  trivial y recuperarlo es imposible. En el calendario solo se usa día y mes, porque
  el cumpleaños se repite cada año.

  El 29 de febrero se omite en los años no bisiestos en lugar de desplazarlo, que
  sería inventar una fecha que esa persona no eligió.

  **Criterio.** *Dado* un contacto aceptado con cumpleaños el 15 de septiembre,
  *cuando* abro el calendario de septiembre, *entonces* veo "Cumpleaños de <nombre>"
  ese día; y *cuando* desactivo "Cumpleaños" en Perfil, *entonces* deja de aparecer.


- RF-A11. **Nobi, la mascota, como avatar.** El Nobi se **arma por capas** (21 dic 2026, T410) en
  "Personalizar a Nobi" (RF-A15): la plantilla de Areli —cuatro capas de cuerpo al 50 %, seis de ojos y la
  boca, `assets/nobi/plantilla/Nobi.svg`— se pinta con los colores de una de las **55 paletas** con nombre
  (`constants/nobi-paletas.ts`). El cuerpo de cada paleta lo eligió Areli; ojos y boca se derivan de Wave
  (su paleta hecha a mano) en OKLCH: ojos 45 % más oscuros en cuerpos más oscuros que Wave y boca al 80 % de
  la luz del cuerpo, con piso de 0.40 para que se vea en los cuerpos muy oscuros. Ojos y boca pueden venir de
  otra paleta que el cuerpo. Quitar el Nobi ("Usar mis iniciales") devuelve las iniciales, el avatar por
  omisión (RF-A6). Lo elegido se guarda en el **perfil** y no en el dispositivo, porque es identidad: los
  contactos tienen que ver el mismo avatar que tú.

  En `profiles.avatar_url` se guarda `nobi2:<cuerpo>.<ojos>.<boca>` (ids de paleta), no una imagen. Una parte
  que dejara de existir se lee como "sin Nobi" y esa persona vuelve a sus iniciales, sin errores. El prefijo es
  distinto del anterior a propósito: una versión vieja de la app no lo reconoce y muestra las iniciales en vez de
  un Nobi equivocado. Los **25 Nobis de antes** (`nobi:<id>`, PNG con el fondo pintado en sus dos versiones) se
  siguen viendo igual hasta que su dueño guarde uno nuevo; el hub abre con la paleta más parecida.

  El Nobi por capas se guarda **sin fondo** y se pinta sobre el del esquema de **quien mira** (NFR-18):
  #303030 en oscuro y blanco en claro, sin capa blanca debajo del cuerpo.

  **Criterio.** *Dado* que armo un Nobi Coquette con ojos Woodland, *cuando* un contacto abre mi perfil,
  *entonces* ve el mismo Nobi; y *cuando* cambia su apariencia a clara, *entonces* lo ve sobre fondo blanco.

- RF-A15. **Personalizar a Nobi** (pedido de Areli del 21 dic 2026; T410). Se entra desde Perfil → Tu Nobi.
  Es una boutique: el Nobi flota sobre un pedestal iluminado, con techo y piso de "gelatinas" (las cuatro capas
  del cuerpo del Nobi en grande, flotando despacio), columnas y nichos en arco con bolsas en sus repisas. De día
  es blanca con luces durazno; de noche, gris oscuro casi negro con luces cálidas; nunca lila. La primera vez
  sigue el esquema de la app; arriba, junto a "Volver", un selector **Claro / Oscuro** (sol y luna; en teléfono
  solo los íconos) cambia la boutique, y lo elegido se recuerda en ese dispositivo sin tocar el tema del resto de
  la app (pedido de Areli del 28 dic 2026, T411a). El color del Nobi se refleja en el pedestal; el Nobi no lleva brillo, para que se distingan sus
  capas. Con "reducir movimiento" todo se queda quieto.
  - Un panel con **Cuerpo, Ojos y Boca**: muestras redondas (la silueta, un ojo, la sonrisa) con su **nombre**;
    nunca se ve un hex. Elegir un cuerpo pone también sus ojos y su boca; después se mezclan por separado.
    **Sombreros** y **Fondo** se ven apagados ("Pronto") hasta que existan.
  - **Aleatorio** arma un Nobi al azar; **Volver a como estaba** regresa a lo guardado; **Guardar** se apaga si
    no hay cambios y confirma con "Nobi guardado".
  - En pantalla ancha y apaisada el panel va a la izquierda y se ve la sala completa con el pedestal a la derecha;
    en vertical (teléfono o tablet) el Nobi va arriba, al centro, y el panel como hoja abajo, con tantas columnas
    como quepan. La escena se mide sobre la pantalla real, no sobre la ventana del navegador (T411).

  **Criterio.** *Dado* que estoy en Personalizar a Nobi, *cuando* toco el cuerpo Coquette, *entonces* el Nobi
  cambia al momento con ojos y boca Coquette; *cuando* en Ojos toco Woodland y Guardar, *entonces* mi avatar
  queda Coquette con ojos Woodland en Perfil y para mis contactos.

- RF-A12. **Disfraces de Nobi** *(propuesta del 22 oct 2026; falta aprobarla).* El Nobi del
  avatar se puede "vestir": un disfraz (p. ej. arbolito de Navidad) se pinta **por capas
  encima del Nobi**, como si se dibujara sobre él, y queda en la foto de perfil. Los
  disfraces los dibuja Areli y KAVI los trae incluidos.
  - **Capas.** Cada disfraz tiene una capa **delante** (lo que tapa al Nobi: gorro, estrella,
    ramas) y, si hace falta, una capa **detrás** (lo que asoma por atrás: capa, cola, copa
    del árbol). Las dos son PNG transparentes del mismo tamaño y encuadre que el Nobi
    (512 × 512), así que se alinean solas y sirven para los veinticinco colores.
  - **Orden de pintado:** fondo del esquema → capa detrás → Nobi → capa delante. Hoy el
    fondo ya se pinta aparte del Nobi por capas (RF-A11; T410), así que la capa detrás cabe
    entre los dos. En el hub serán la sección Sombreros (RF-A15).
  - **Se guarda en el perfil**, junto al color y no en el dispositivo (los contactos ven el
    mismo Nobi disfrazado): una columna `profiles.avatar_costume` con el id del disfraz o
    nula. Un id que deje de existir se lee como "sin disfraz", sin errores; las versiones
    anteriores de la app, que no conocen la columna, siguen viendo el Nobi sin disfraz.
  - **Dónde se elige:** en Perfil, debajo de los colores de Nobi, una fila de disfraces
    con "Ninguno" primero; se ve en vivo sobre el color elegido. Sin Nobi elegido no hay
    disfraz (las iniciales no se visten).
  - Se pinta igual en todos los lugares donde sale el avatar (perfil, contactos,
    compartidos, club de lectura), en un solo componente.

  **Criterio.** *Dado* que mi avatar es el Nobi verde, *cuando* le pongo el disfraz de
  arbolito, *entonces* veo el arbolito encima del Nobi verde en mi perfil y un contacto
  ve lo mismo; y *cuando* cambio a Nobi rosa, *entonces* el arbolito se queda y cambia
  solo el color del Nobi.

  **Por decidir con Areli:** si los disfraces de temporada (Navidad, Halloween) están
  siempre o solo en sus fechas; si también visten a los stickers Nobi de Library; y si
  más adelante se venden en la tienda como los packs de stickers.
