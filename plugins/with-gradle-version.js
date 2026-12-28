/**
 * Gradle con el arreglo del aviso de seguridad GHSA-586q-8676-p43g (21 dic 2026): el `android/` que genera Expo trae
 * Gradle 9.3.1, afectado. El aviso solo está corregido en 9.9.4 y en 8.14.9.
 *
 * 9.9.4 NO sirve (28 dic 2026, el APK falló en EAS): trae Kotlin 2.4 y los plugins de Gradle de React Native 0.86 y de
 * Expo se compilan con Kotlin 2.1, que no lee esas clases ("Incompatible classes were found in dependencies"). Por eso
 * se usa 8.14.9: tiene el arreglo, su Kotlin es más viejo que 2.1 y Android Gradle Plugin 8.12 pide 8.13 o más. Se fija
 * su SHA-256 (el oficial de services.gradle.org) para que Gradle verifique la descarga.
 * `android/` no va en el repo (EAS lo genera en cada build), por eso se ajusta aquí y no a mano.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const VERSION = '8.14.9';
const SHA256 = 'a74b0d619ee5e00f660528209c00d653b176ff2bdd98f449573c5817c74cb8ff';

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
