/**
 * Guías de alineación del lienzo creativo (spec 13h, RF-CC30; T394), sin DOM: si la orilla o el centro de una caja
 * queda a unos pocos píxeles del centro o de las orillas de la página o de otra pieza, cuánto moverla para que coincida
 * y dónde va cada guía. Todo en px de la ventana.
 */

/** A cuántos px se pega. */
export const IMAN_PX = 6;

const tres = (a, b) => [a, a + b / 2, a + b];

/**
 * `caja`: { left, top, width, height } de lo que se mueve. `objetivos`: las cajas con que se alinea (la página primero).
 * Devuelve el ajuste (`dx`, `dy`) y las guías: verticales (`x`) y horizontales (`y`), cada una con el tramo que cubre.
 */
export function alinear(caja, objetivos, iman = IMAN_PX) {
  const propias = { x: tres(caja.left, caja.width), y: tres(caja.top, caja.height) };
  const mejor = { x: null, y: null };
  for (const o of objetivos) {
    const suyas = { x: tres(o.left, o.width), y: tres(o.top, o.height) };
    for (const eje of ['x', 'y']) {
      for (const p of propias[eje]) {
        for (const s of suyas[eje]) {
          const d = s - p;
          if (Math.abs(d) > iman) continue;
          if (!mejor[eje] || Math.abs(d) < Math.abs(mejor[eje].d) - 0.01) mejor[eje] = { d, en: s, objetivos: [o] };
          else if (Math.abs(d - mejor[eje].d) <= 0.01 && Math.abs(s - mejor[eje].en) <= 0.01) mejor[eje].objetivos.push(o);
        }
      }
    }
  }
  const dx = mejor.x?.d ?? 0;
  const dy = mejor.y?.d ?? 0;
  const movida = { left: caja.left + dx, top: caja.top + dy, right: caja.left + dx + caja.width, bottom: caja.top + dy + caja.height };
  const guias = [];
  if (mejor.x) {
    const ys = [movida.top, movida.bottom, ...mejor.x.objetivos.flatMap((o) => [o.top, o.top + o.height])];
    guias.push({ eje: 'x', en: mejor.x.en, desde: Math.min(...ys), hasta: Math.max(...ys) });
  }
  if (mejor.y) {
    const xs = [movida.left, movida.right, ...mejor.y.objetivos.flatMap((o) => [o.left, o.left + o.width])];
    guias.push({ eje: 'y', en: mejor.y.en, desde: Math.min(...xs), hasta: Math.max(...xs) });
  }
  return { dx, dy, guias };
}
