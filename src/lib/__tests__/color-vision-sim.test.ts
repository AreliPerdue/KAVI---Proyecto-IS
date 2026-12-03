/** Daltonismo por tipo e intensidad: simular y elegir la paleta (spec 05, RF-T12 – RF-T16; T386). */
import { CANDIDATOS, distancia, elegirColores, elegirPaleta, menorDistancia, PALETA_SEGURA, paresMasParecidos, porDistincion, SE_DISTINGUE, simular, SEVERIDAD } from '@/lib/color-vision-sim';

it('simular: sin daltonismo no cambia; deuteranopía confunde rojo y verde; monocromía es gris', () => {
  expect(simular('#4CAF50', 'unknown', 1)).toBe('#4CAF50');
  expect(simular('#4CAF50', 'deutan', 0)).toBe('#4CAF50');
  // El rojo y el verde puros se acercan mucho con deuteranopía; con visión normal están lejísimos.
  expect(distancia('#FF0000', '#00AA00', 'deutan', 1)).toBeLessThan(distancia('#FF0000', '#00AA00', 'unknown', 0) / 2);
  const gris = simular('#E91E63', 'mono', 1);
  expect(gris.slice(1, 3)).toBe(gris.slice(3, 5));
  expect(gris.slice(3, 5)).toBe(gris.slice(5, 7));
  // Entre pasos de 0.1 se interpola: 0.45 queda entre 0.4 y 0.5.
  const d4 = distancia('#FF0000', '#00AA00', 'protan', 0.4);
  const d5 = distancia('#FF0000', '#00AA00', 'protan', 0.5);
  const dm = distancia('#FF0000', '#00AA00', 'protan', 0.45);
  expect(dm).toBeLessThanOrEqual(Math.max(d4, d5) + 1e-9);
  expect(dm).toBeGreaterThanOrEqual(Math.min(d4, d5) - 1e-9);
});

it.each([
  ['protan', 'strong'],
  ['deutan', 'strong'],
  ['tritan', 'strong'],
  ['deutan', 'mild'],
  ['mono', 'strong'],
] as const)('para %s %s, la paleta elegida se separa más que la segura de siempre', (tipo, intensidad) => {
  const s = SEVERIDAD[intensidad];
  const paleta = elegirPaleta({ tipo, severidad: s });
  const colores = Object.values(paleta);
  expect(new Set(colores).size).toBe(7);
  expect(colores.every((c) => CANDIDATOS.includes(c))).toBe(true);
  expect(menorDistancia(colores, tipo, s)).toBeGreaterThanOrEqual(menorDistancia(Object.values(PALETA_SEGURA), tipo, s));
});

it('"No sé" deja la paleta segura; separar por claridad agranda la diferencia de claridad', () => {
  expect(elegirPaleta({ tipo: 'unknown', severidad: 0 })).toEqual(PALETA_SEGURA);
  const normal = elegirPaleta({ tipo: 'deutan', severidad: 1 });
  const clara = elegirPaleta({ tipo: 'deutan', severidad: 1, claridad: 2 });
  expect(menorDistancia(Object.values(clara), 'deutan', 1, 2)).toBeGreaterThanOrEqual(menorDistancia(Object.values(normal), 'deutan', 1, 2));
});

it('un par marcado como parecido en la prueba rápida se separa: ya no quedan juntos esos dos colores', () => {
  const antes = elegirPaleta({ tipo: 'deutan', severidad: 0.7 });
  const [[a, b]] = paresMasParecidos(antes, 'deutan', 0.7);
  const despues = elegirPaleta({ tipo: 'deutan', severidad: 0.7, parecidos: [[antes[a], antes[b]]] });
  const juntos = Object.values(despues).includes(antes[a]) && Object.values(despues).includes(antes[b]);
  expect(juntos).toBe(false);
});

it('a mano (T389): los candidatos, del que mejor se distingue de los otros seis al que peor', () => {
  const otros = Object.values(PALETA_SEGURA).slice(1);
  const { colores, bien } = porDistincion(otros, 'deutan', 1);
  expect(colores).toHaveLength(CANDIDATOS.length - otros.length);
  expect(colores.some((c) => otros.includes(c))).toBe(false);
  const menor = (c: string) => Math.min(...otros.map((o) => distancia(c, o, 'deutan', 1)));
  expect(menor(colores[0])).toBeGreaterThanOrEqual(menor(colores[colores.length - 1]));
  expect(colores.slice(0, bien).every((c) => menor(c) >= SE_DISTINGUE - 1e-9)).toBe(true);
});

it('colores de personas (T390): "No sé" deja los de siempre; con su tipo se separan al menos igual de bien', () => {
  const siempre = ['#4477AA', '#AA3377', '#CCBB44', '#66CCEE', '#EE6677'];
  expect(elegirColores(siempre, 'unknown', 0)).toEqual(siempre);
  for (const tipo of ['protan', 'deutan', 'tritan', 'mono'] as const) {
    const colores = elegirColores(siempre, tipo, 1);
    expect(colores).toHaveLength(5);
    expect(new Set(colores).size).toBe(5);
    expect(menorDistancia(colores, tipo, 1)).toBeGreaterThanOrEqual(menorDistancia(siempre, tipo, 1));
  }
});
