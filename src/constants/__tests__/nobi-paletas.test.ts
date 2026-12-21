/**
 * Nobi por capas (spec 03 RF-A11; T410): las 55 paletas y cómo se guarda el Nobi armado en el perfil.
 */
import { NOBIS } from '@/constants/nobi';
import {
  NOBI_CAPAS_PREFIX, PALETAS_NOBI, PALETA_DE_NOBI_ANTERIOR, nobiCapasDesde, nobiCapasUrl, nobiInicial, paletaNobi,
} from '@/constants/nobi-paletas';
import { CAPAS_CUERPO, FORMAS_OJOS } from '@/constants/nobi-plantilla';

const HEX = /^#[0-9A-F]{6}$/;

describe('paletas de Nobi', () => {
  it('son 55, con id y nombre únicos', () => {
    expect(PALETAS_NOBI).toHaveLength(55);
    expect(new Set(PALETAS_NOBI.map((p) => p.id)).size).toBe(55);
    expect(new Set(PALETAS_NOBI.map((p) => p.nombre)).size).toBe(55);
  });

  it('cada una trae cuerpo, cinco colores de ojos y boca en hex', () => {
    for (const p of PALETAS_NOBI) {
      expect(p.cuerpo).toMatch(HEX);
      expect(p.ojos).toHaveLength(5);
      p.ojos.forEach((o) => expect(o).toMatch(HEX));
      expect(p.boca).toMatch(HEX);
    }
  });

  it('Wave es la paleta hecha a mano por Areli, sin tocar', () => {
    expect(paletaNobi('wave')).toEqual({
      id: 'wave', nombre: 'Wave', cuerpo: '#8ACFFF', ojos: ['#D5EDFD', '#4781B6', '#589BCF', '#74C4FA', '#C0E1FE'], boca: '#4A84B8',
    });
  });

  it('la plantilla tiene cuatro capas de cuerpo y los ojos usan las seis capas', () => {
    expect(CAPAS_CUERPO).toHaveLength(4);
    expect(new Set(FORMAS_OJOS.map((o) => o.capa))).toEqual(new Set([0, 1, 2, 3, 4, 5]));
  });
});

describe('Nobi armado en el perfil', () => {
  it('se guarda como nobi2:<cuerpo>.<ojos>.<boca> y se lee igual', () => {
    const url = nobiCapasUrl({ cuerpo: 'coquette', ojos: 'woodland', boca: 'wave' });
    expect(url).toBe('nobi2:coquette.woodland.wave');
    expect(nobiCapasDesde(url)).toEqual({ cuerpo: 'coquette', ojos: 'woodland', boca: 'wave' });
  });

  it('no se confunde con los Nobis de antes ni con otras cosas', () => {
    expect(NOBI_CAPAS_PREFIX).not.toBe('nobi:');
    expect(nobiCapasDesde('nobi:baby_blue')).toBeNull();
    expect(nobiCapasDesde(null)).toBeNull();
    expect(nobiCapasDesde('https://ejemplo.com/foto.png')).toBeNull();
  });

  it('una parte que dejó de existir se lee como "sin Nobi" (RF-A11)', () => {
    expect(nobiCapasDesde('nobi2:wave.no_existe.wave')).toBeNull();
    expect(nobiCapasDesde('nobi2:wave.wave')).toBeNull();
    expect(nobiCapasDesde('nobi2:wave.wave.wave.wave')).toBeNull();
  });
});

describe('con qué abre el hub', () => {
  it('cada uno de los 25 Nobis de antes tiene su paleta más parecida, y existe', () => {
    for (const n of NOBIS) {
      const id = PALETA_DE_NOBI_ANTERIOR[n.id];
      expect(id).toBeDefined();
      expect(paletaNobi(id)).toBeDefined();
    }
  });

  it('abre con lo guardado, con la paleta del Nobi de antes o con Wave', () => {
    expect(nobiInicial('nobi2:coquette.woodland.wave')).toEqual({ cuerpo: 'coquette', ojos: 'woodland', boca: 'wave' });
    expect(nobiInicial('nobi:deep_red')).toEqual({ cuerpo: 'cherry_wine', ojos: 'cherry_wine', boca: 'cherry_wine' });
    expect(nobiInicial(null)).toEqual({ cuerpo: 'wave', ojos: 'wave', boca: 'wave' });
  });
});
