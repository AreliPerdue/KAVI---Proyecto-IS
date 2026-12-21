/**
 * Gradle con el arreglo del aviso de seguridad GHSA-586q-8676-p43g (21 dic 2026): el `android/` que genera Expo trae
 * Gradle 9.3.1, afectado. Nuestro build no usa `kotlin-dsl` (lo único que el aviso considera en riesgo), pero se sube a
 * 9.9.4 —misma versión mayor, mismo Android Gradle Plugin 8.12— y se fija su SHA-256 para que Gradle verifique la descarga.
 * `android/` no va en el repo (EAS lo genera en cada build), por eso se ajusta aquí y no a mano.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const VERSION = '9.9.4';
const SHA256 = 'b2e9488498a2495d12f499d55c9a16fc48b1961ef051d384e13276e333de9f9b';

function conGradle(texto) {
  const url = `distributionUrl=https\\://services.gradle.org/distributions/gradle-${VERSION}-bin.zip`;
  let salida = texto.replace(/^distributionUrl=.*$/m, url);
  if (/^distributionSha256Sum=/m.test(salida)) salida = salida.replace(/^distributionSha256Sum=.*$/m, `distributionSha256Sum=${SHA256}`);
  else salida = `${salida.trimEnd()}\ndistributionSha256Sum=${SHA256}\n`;
  return salida;
}

module.exports = function withGradleVersion(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const archivo = path.join(cfg.modRequest.platformProjectRoot, 'gradle', 'wrapper', 'gradle-wrapper.properties');
      if (fs.existsSync(archivo)) fs.writeFileSync(archivo, conGradle(fs.readFileSync(archivo, 'utf8')));
      return cfg;
    },
  ]);
};
module.exports.conGradle = conGradle;
