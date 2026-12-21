import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

/**
 * El HTML de cada página de la web (Expo Router, salida estática). Es el de siempre más lo que hace a KAVI
 * **instalable** (spec 08, NFR-20; T406): el manifest y las etiquetas del iPhone. Instalada desde Chrome o desde
 * "Agregar a inicio" de Safari, KAVI se abre sin la barra del navegador.
 *
 * Sin scripts en línea: la política de seguridad (vercel.json) solo deja pasar el que pone Expo Router.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#131313" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="KAVI" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
