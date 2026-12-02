/** El ajuste de daltonismo de la persona (spec 05, RF-T12 – RF-T17; T387). */
import { AJUSTE_POR_OMISION, ajusteValido, paletaDe, severidadDe } from '@/lib/color-vision-pref';
import { elegirPaleta, PALETA_SEGURA } from '@/lib/color-vision-sim';

it('lo guardado que no sirve vuelve al de omisión; los colores se guardan en mayúsculas', () => {
  expect(ajusteValido(null)).toEqual(AJUSTE_POR_OMISION);
  expect(
    ajusteValido({ activo: true, tipo: 'deutan', intensidad: 'strong', claridad: 5, texturas: true, parecidos: [['#aa3377', '#4477aa'], ['rojo', '#000000']], propios: { fisica: '#00ff00', social: 'verde' } }),
  ).toEqual({ activo: true, tipo: 'deutan', intensidad: 'strong', claridad: 2, texturas: true, parecidos: [['#AA3377', '#4477AA']], propios: { fisica: '#00FF00' } });
  expect(ajusteValido({ tipo: 'marciano', intensidad: 'extrema' })).toMatchObject({ tipo: 'unknown', intensidad: 'moderate' });
});

it('la intensidad: monocromía completa, "No sé" sin simular, las demás por su paso', () => {
  expect(severidadDe({ tipo: 'mono', intensidad: 'mild' })).toBe(1);
  expect(severidadDe({ tipo: 'unknown', intensidad: 'strong' })).toBe(0);
  expect(severidadDe({ tipo: 'protan', intensidad: 'mild' })).toBe(0.4);
});

it('la paleta: apagado, ninguna; "No sé", la segura; con tipo, la elegida con los colores a mano encima', () => {
  expect(paletaDe(AJUSTE_POR_OMISION)).toBeNull();
  expect(paletaDe({ ...AJUSTE_POR_OMISION, activo: true })).toEqual(PALETA_SEGURA);
  const deutan = paletaDe({ ...AJUSTE_POR_OMISION, activo: true, tipo: 'deutan', intensidad: 'strong', propios: { fisica: '#123456' } });
  expect(deutan).toEqual({ ...elegirPaleta({ tipo: 'deutan', severidad: 1 }), fisica: '#123456' });
});
