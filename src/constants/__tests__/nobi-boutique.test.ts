/**
 * Encuadre de la boutique de "Personalizar a Nobi" (spec 03 RF-A15; T410): en vertical el pedestal queda al centro y
 * con la sala completa a lo ancho al lado del panel; nunca se agranda el Nobi hasta cortar el pedestal.
 */
import { encuadreBoutique, PEDESTAL } from '@/constants/nobi-boutique';

describe('encuadre de la boutique', () => {
  it('apilado (teléfono o tablet en vertical): el pedestal al centro', () => {
    for (const [W, H] of [[390, 844], [768, 1024], [1024, 1366]]) {
      const v = encuadreBoutique(W, H, true);
      expect(v.x + v.w / 2).toBeCloseTo(PEDESTAL.cx);
      expect(v.w / v.h).toBeCloseTo(W / H);
    }
  });

  it('al lado del panel se ve la sala completa a lo ancho, también en una tablet acostada', () => {
    for (const [W, H] of [[1366, 1024], [1440, 860], [1920, 1080]]) {
      const v = encuadreBoutique(W, H, false);
      expect(v.x).toBe(0);
      expect(v.w).toBe(1600);
      expect(v.escala).toBeCloseTo(W / 1600);
    }
  });

  it('el pedestal completo cabe a lo ancho al lado del panel', () => {
    const v = encuadreBoutique(1366, 1024, false);
    expect(PEDESTAL.cx + PEDESTAL.rx).toBeLessThanOrEqual(v.x + v.w);
  });
});
