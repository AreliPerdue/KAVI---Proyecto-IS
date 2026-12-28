import fs from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * `app.json` manda; esto solo agrega lo que no puede vivir en git.
 *
 * `google-services.json` (Firebase, para el push de Together en Android; spec 14, T422) no se sube al repo: en la
 * computadora está en la raíz y en EAS llega como variable de tipo archivo `GOOGLE_SERVICES_JSON`. Si no está, la
 * app se compila igual, solo que sin push.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const archivo = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  const android = fs.existsSync(archivo) ? { ...config.android, googleServicesFile: archivo } : config.android;
  return { ...config, android } as ExpoConfig;
};
