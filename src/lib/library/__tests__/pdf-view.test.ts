/** La vista de un PDF: recortar márgenes y partir dobles páginas (spec 13g, RF-BX10 – RF-BX11; T326). */
import { moverLado, SIN_RECORTE, VISTA_POR_OMISION, vistaParaElMotor, vistaValida } from '@/lib/library/pdf-view';

it('lo guardado que no sirve vuelve al de omisión; los lados se quedan entre 0 y 40 %', () => {
  expect(vistaValida(null)).toEqual(VISTA_POR_OMISION);
  expect(vistaValida({ modo: 'manual', impar: { t: 0.1, r: 0.9, b: -1, l: 'x' }, separado: true, partir: true })).toEqual({
    modo: 'manual',
    impar: { t: 0.1, r: 0.4, b: 0, l: 0 },
    par: SIN_RECORTE,
    separado: true,
    partir: true,
    reacomodar: false,
  });
});

it('al motor: sin recorte, nada (pero sí partir); con un solo recorte, el mismo para las pares', () => {
  const impar = { t: 0.05, r: 0.1, b: 0.05, l: 0.12 };
  const par = { t: 0, r: 0, b: 0, l: 0.2 };
  expect(vistaParaElMotor({ ...VISTA_POR_OMISION, impar, partir: true })).toEqual({ odd: SIN_RECORTE, even: SIN_RECORTE, split: true, reflow: false });
  expect(vistaParaElMotor({ ...VISTA_POR_OMISION, modo: 'manual', impar, par })).toEqual({ odd: impar, even: impar, split: false, reflow: false });
  expect(vistaParaElMotor({ ...VISTA_POR_OMISION, modo: 'auto', impar, par, separado: true })).toEqual({ odd: impar, even: par, split: false, reflow: false });
  // Reacomodado (T327): ni recorte ni dobles partidas.
  expect(vistaParaElMotor({ ...VISTA_POR_OMISION, modo: 'manual', impar, partir: true, reacomodar: true })).toEqual({ odd: SIN_RECORTE, even: SIN_RECORTE, split: false, reflow: true });
});

it('a mano se mueve un lado de 2 en 2 %, sin bajar de 0 ni dejar menos del 20 % de la página', () => {
  expect(moverLado(SIN_RECORTE, 't', 1)).toEqual({ ...SIN_RECORTE, t: 0.02 });
  expect(moverLado(SIN_RECORTE, 't', -1)).toEqual(SIN_RECORTE);
  const casi = { t: 0.4, r: 0, b: 0.38, l: 0 };
  expect(moverLado(casi, 'b', 1)).toEqual({ t: 0.4, r: 0, b: 0.4, l: 0 });
  expect(moverLado({ t: 0.4, r: 0, b: 0.4, l: 0 }, 't', 1)).toEqual({ t: 0.4, r: 0, b: 0.4, l: 0 });
});
