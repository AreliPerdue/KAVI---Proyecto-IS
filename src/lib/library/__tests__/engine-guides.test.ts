/** Guías de alineación del lienzo (spec 13h, RF-CC30; T394), sin DOM. */
import { alinear, IMAN_PX } from '../../../../public/reader/guides.js';

const pagina = { left: 0, top: 0, width: 400, height: 566 };

it('cerca del centro de la página, se pega a él y sale la guía vertical de toda la página', () => {
  const { dx, dy, guias } = alinear({ left: 147, top: 100, width: 100, height: 50 }, [pagina]);
  expect(dx).toBe(3);
  expect(dy).toBe(0);
  expect(guias).toEqual([{ eje: 'x', en: 200, desde: 0, hasta: 566 }]);
});

it('se alinea con la orilla de otra pieza, en los dos ejes, con la más cercana', () => {
  const otra = { left: 50, top: 300, width: 120, height: 80 };
  const { dx, dy, guias } = alinear({ left: 54, top: 378, width: 60, height: 60 }, [pagina, otra]);
  expect(dx).toBe(-4);
  expect(dy).toBe(2);
  expect(guias.map((g) => [g.eje, g.en])).toEqual([
    ['x', 50],
    ['y', 380],
  ]);
});

it('lejos de todo no se mueve ni hay guías', () => {
  expect(alinear({ left: 60, top: 70, width: 33, height: 41 }, [pagina], IMAN_PX)).toEqual({ dx: 0, dy: 0, guias: [] });
});
