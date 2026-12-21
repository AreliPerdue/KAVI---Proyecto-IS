// La boutique de los Nobis (segunda versión, sobre la referencia de Areli): techo y piso con gelatinas que flotan —
// las mismas cuatro capas del cuerpo del Nobi—, columnas redondas, nichos en arco con repisas iluminadas y el pedestal.
// Lienzo de 1600 × 900; los colores salen de variables CSS (día lila, noche neutra).
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const CUERPO = ["M548.98 174.62S325.8 72.1 215.01 325.6c0 0-74.45 173.89 36.79 294.43 3.34 3.59 6.51 7.35 9.59 11.2 11.03 13.76 50.94 52.96 147.16 51.35 29.19-0.48 58.12 5.58 84.36 18.32 35.12 17.03 77.85 44.59 91.45 82.15 2.5 6.9 5.36 13.66 9.11 20.01 18.76 31.76 75.54 104.47 175.91 42.82 0 0 92.41-51.58 59.53-184.66-3.85-15.62-6.74-31.43-9.14-47.35l-7.02-46.89c-3.18-21.27-7.67-42.31-13.44-63.03l-23.29-83.69c-6.83-24.51-16.87-47.99-29.89-69.83-32.01-53.73-97.06-147.36-170.59-165.74-9.14-2.28-18.06-5.45-26.36-9.94l-0.23-0.13Z", "M471.84 797.35C248.46 712.09 155.28 596.07 119.45 534.13c-23.35-40.35-23.51-90.36 0.96-130 44.87-72.69 147.65-100.69 185.79-108.81 11.74-2.5 23.32-5.71 34.67-9.55l109.99-37.28 82.66-33.07 23.64-9.04c18.73-7.19 38.11-12.57 57.87-16.14l25.4-4.58s187.36-18.73 194 154.31l4.4 120.84c0.74 20.27 0.55 40.58-0.61 60.84l-3.79 67.43s-13.22 208.3-88.18 236.98c0 0-86.16 35.77-218.5-11.68-9.49-3.4-19.09-6.58-28.77-9.33l-27.14-7.67Z", "M579.84 828.21c-97.42 51.35-149.32 10.23-165.93-7.92-2.85-3.11-5.16-6.64-7.41-10.2-18.09-28.48-140.78-59.02-140.78-59.02-57.87-6.06-81.57-26.46-81.57-26.47-123.43-73.84 9.91-261.23 9.91-261.23l32.17-67.52c6.32-13.28 12.06-26.88 16.97-40.74 40.38-114.64 131.42-138.18 171.03-142.93 13.31-1.6 26.5-3.85 39.65-6.54 59.92-12.45 241.53-27.68 426.87 180.62 0 0 53.79 45.9 38.56 112.01-2.41 10.42-4.65 20.85-6.2 31.44l-7.02 48.34s-4.33 118.07-97.77 170.06c-17.61 9.78-37.11 15.62-57.13 17.93-33.13 3.85-105.31 14.88-134.46 40.07-9.85 8.5-20.79 15.69-32.88 20.53l-3.98 1.6Z", "M288.88 828.21c152.11 110.21 389.05-49.59 389.05-49.59 0 0-136.68-8.5-178.6-35.54-6.03-3.88-12.12-7.6-18.54-10.78-38.01-18.76-149.64-69.48-210.39-50.94-18.22 5.55-31.43 21.2-34.58 40-3.91 23.42-4.49 63.25 28.81 87.06l24.25 19.82Z"]; // las capas body-1..4 de la plantilla (lienzo de 1024)
  const PEDESTAL = { cx: 1115, cy: 778, rx: 390, ry: 58, alto: 34 };
  const P = PEDESTAL;

  // Una gelatina: las cuatro capas del Nobi, escaladas y a la deriva (cada capa se mueve a su ritmo).
  function gelatina(x, y, escala, clase, giro = 0) {
    const capas = CUERPO.map((d, i) => `<g class="deriva d${i + 1}"><path class="${clase}" d="${d}"/></g>`).join('');
    return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${escala}) translate(-512 -512)">${capas}</g>`;
  }

  // Bolsas de boutique como las de la referencia: grandes, de un solo tono suave con luz de arriba, sin contornos
  // oscuros, con dos asas altas de cordón (frente y atrás), fuelle a la derecha y una curvita tenue al frente.
  function bolsa(x, base, w, h, { papel = false } = {}) {
    const y = base - h, d = w * 0.2, alto = h * 0.78;
    const asa = (dx, dy, clase) => `<path class="${clase}" d="M${x + w * 0.3 + dx} ${y + h * 0.07 + dy} C${x + w * 0.3 + dx} ${y - alto + dy}, ${x + w * 0.7 + dx} ${y - alto + dy}, ${x + w * 0.7 + dx} ${y + h * 0.07 + dy}"/>`;
    const lado = `${x + w},${y} ${x + w + d},${y - d * 0.35} ${x + w + d},${base - d * 0.35} ${x + w},${base}`;
    const papelSvg = papel ? `<path class="papel" d="M${x + w * 0.1} ${y + 2} C${x + w * 0.14} ${y - h * 0.22}, ${x + w * 0.22} ${y - h * 0.34}, ${x + w * 0.3} ${y - h * 0.2} C${x + w * 0.38} ${y - h * 0.42}, ${x + w * 0.52} ${y - h * 0.36}, ${x + w * 0.56} ${y - h * 0.18} C${x + w * 0.66} ${y - h * 0.4}, ${x + w * 0.82} ${y - h * 0.3}, ${x + w * 0.86} ${y - h * 0.12} L${x + w * 0.92} ${y + 2} Z"/>` : '';
    return `<g class="bolsita">
      ${asa(d * 0.6, -d * 0.25, 'asa-r atras')}
      <polygon class="bolsa-lado" points="${lado}"/>
      <path class="pliegue-r" d="M${x + w} ${y} L${x + w + d / 2} ${y + d * 0.55} L${x + w + d} ${y - d * 0.35} M${x + w + d / 2} ${y + d * 0.55} V${base - d * 0.18}"/>
      ${papelSvg}
      <rect fill="url(#g-bolsa)" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>
      <path class="brillo-borde" d="M${x + 1} ${y + 1} H${x + w - 1}"/>
      <path class="sonrisa-r" d="M${x + w * 0.4} ${y + h * 0.5} Q${x + w * 0.5} ${y + h * 0.6} ${x + w * 0.6} ${y + h * 0.5}"/>
      ${asa(0, 0, 'asa-r')}
      <circle class="ojal-r" cx="${x + w * 0.3}" cy="${y + h * 0.07}" r="1.6"/><circle class="ojal-r" cx="${x + w * 0.7}" cy="${y + h * 0.07}" r="1.6"/></g>`;
  }
  // Una cajita de regalo con tapa y listón.
  function caja(x, base, w, h) {
    const y = base - h, d = w * 0.18, t = Math.max(5, h * 0.24);
    return `<g class="bolsita">
      <polygon class="bolsa-lado" points="${x + w},${y} ${x + w + d},${y - d * 0.35} ${x + w + d},${base - d * 0.35} ${x + w},${base}"/>
      <rect fill="url(#g-bolsa)" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>
      <rect class="tapa" x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${t}" rx="1.5"/>
      <path class="liston" d="M${x + w * 0.5} ${y - 2} V${base}"/></g>`;
  }

  // Nichos en arco con dos repisas; en cada repisa, una bolsa grande y a veces una cajita al frente.
  const NICHOS = [
    { cx: 470, w: 150, repisas: [[['b', 26, 86, 56, { papel: true }], ['c', 98, 34, 24]], [['b', 30, 90, 60]]] },
    { cx: 700, w: 150, repisas: [[['b', 22, 84, 54, { papel: true }], ['b', 92, 34, 30]], [['b', 26, 96, 62]]] },
    { cx: 1440, w: 140, repisas: [[['b', 30, 80, 52, { papel: true }], ['c', 12, 48, 26]], [['b', 28, 84, 58]]] },
    { cx: 1640, w: 140, repisas: [[['b', 34, 80, 56]], [['b', 42, 76, 52], ['c', 22, 52, 26]]] },
  ];
  const ARCO = { arriba: 392, abajo: 650, repisas: [520, 640] };
  function nicho({ cx, w, repisas }) {
    const x = cx - w / 2, r = w / 2, a = ARCO;
    const forma = `M${x} ${a.abajo} V${a.arriba + r} A${r} ${r} 0 0 1 ${x + w} ${a.arriba + r} V${a.abajo} Z`;
    const tablas = a.repisas.map((y, i) => `<ellipse class="charco-repisa" cx="${cx}" cy="${y + 12}" rx="${w * 0.45}" ry="16"/>
      ${repisas[i].map(([t, bx, bw, bh, op]) => (t === 'c' ? caja(x + bx, y, bw, bh) : bolsa(x + bx, y, bw, bh, op))).join('')}
      <rect class="repisa" x="${x + 4}" y="${y}" width="${w - 8}" height="10" rx="2"/>
      <path class="neon repisa-luz" d="M${x + 6} ${y + 10} H${x + w - 6}"/>`).join('');
    return `<path class="nicho" d="${forma}"/><path class="nicho-luz" d="${forma}"/>${tablas}<path class="neon arco" fill="none" d="${forma}"/>`;
  }

  // Columnas redondas: fuste con sombreado de cilindro, capitel ensanchado y base.
  const COLUMNAS = [{ x: 585, w: 62 }, { x: 815, w: 72 }, { x: 1330, w: 72 }, { x: 1540, w: 62 }];
  const columna = ({ x, w }) => `<g>
    <rect fill="url(#g-columna)" x="${x - w / 2}" y="340" width="${w}" height="372"/>
    <path fill="url(#g-columna)" d="M${x - w / 2} 362 L${x - w / 2 - 12} 336 H${x + w / 2 + 12} L${x + w / 2} 362 Z"/>
    <rect fill="url(#g-columna)" x="${x - w / 2 - 16}" y="322" width="${w + 32}" height="16" rx="3"/>
    <rect fill="url(#g-columna)" x="${x - w / 2 - 10}" y="700" width="${w + 20}" height="18" rx="3"/>
    <rect class="col-sombra" x="${x - w / 2}" y="362" width="${w}" height="16"/></g>`;

  const destellos = Array.from({ length: 16 }, (_, i) => {
    const x = 360 + ((i * 397) % 1200), y = 20 + ((i * 131) % 220);
    return `<circle class="destello" cx="${x}" cy="${y}" r="${1.5 + (i % 3)}" style="animation-delay:${(i * 0.53) % 4}s"/>`;
  }).join('');

  const svg = `
<svg xmlns="${NS}" id="escena-svg" viewBox="0 0 1600 900">
  <defs>
    <filter id="neon" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur in="SourceAlpha" stdDeviation="9" result="b"/><feFlood class="f-halo"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="recorte-techo"><path d="M-200 -200 H1800 V300 C1500 360, 1200 372, 1000 372 C760 372, 300 350, -200 290 Z"/></clipPath>
    <clipPath id="recorte-piso"><path d="M-200 712 C300 704, 900 700, 1800 712 V1400 H-200 Z"/></clipPath>
    <filter id="difuso" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12"/></filter>
    <filter id="bolsas-noche" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope=".62"/><feFuncG type="linear" slope=".6"/><feFuncB type="linear" slope=".62"/></feComponentTransfer></filter>
    <linearGradient id="g-pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-pared-1"/><stop offset="1" class="s-pared-2"/></linearGradient>
    <linearGradient id="g-piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-piso-1"/><stop offset="1" class="s-piso-2"/></linearGradient>
    <linearGradient id="g-columna" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="s-col-borde"/><stop offset=".42" class="s-col-luz"/><stop offset="1" class="s-col-borde"/></linearGradient>
    <linearGradient id="g-nicho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-nicho-1"/><stop offset="1" class="s-nicho-2"/></linearGradient>
    <linearGradient id="g-bolsa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-bolsa-1"/><stop offset="1" class="s-bolsa-2"/></linearGradient>
    <radialGradient id="g-nicho-luz" cx="50%" cy="0%" r="85%"><stop offset="0" class="s-nicho-brillo"/><stop offset="1" class="s-nicho-brillo" stop-opacity="0"/></radialGradient>
    <radialGradient id="g-charco" cx="50%" cy="50%" r="50%"><stop offset="0" class="s-halo"/><stop offset="1" class="s-halo" stop-opacity="0"/></radialGradient>
    <radialGradient id="g-pedestal" cx="50%" cy="40%" r="65%"><stop offset="0" class="s-ped-1"/><stop offset="1" class="s-ped-2"/></radialGradient>
  </defs>

  <rect fill="url(#g-pared)" x="-200" y="-200" width="2000" height="1100"/>
  <!-- Pared del fondo: nichos y columnas -->
  ${NICHOS.map(nicho).join('')}
  <g class="columnas">${COLUMNAS.map(columna).join('')}</g>

  <!-- Techo: el aro de luz y las gelatinas flotando dentro -->
  <path class="techo" d="M-200 -200 H1800 V300 C1500 360, 1200 372, 1000 372 C760 372, 300 350, -200 290 Z"/>
  <g class="gelatinas" clip-path="url(#recorte-techo)">${gelatina(1040, 40, 1.15, 'blob')}${gelatina(240, -40, 0.75, 'blob tenue', -20)}</g>
  <g class="destellos">${destellos}</g>
  <path class="neon fuerte" fill="none" d="M-200 290 C300 350, 760 372, 1000 372 C1200 372, 1500 360, 1800 300"/>
  <path class="neon" fill="none" d="M-200 248 C300 306, 760 326, 1000 326 C1200 326, 1500 316, 1800 258"/>

  <!-- Piso con su orilla de luz y gelatinas abajo -->
  <path fill="url(#g-piso)" d="M-200 712 C300 704, 900 700, 1800 712 V1400 H-200 Z"/>
  <path class="neon tenue" fill="none" d="M-200 712 C300 704, 900 700, 1800 712"/>
  <g class="gelatinas" clip-path="url(#recorte-piso)">${gelatina(160, 980, 0.9, 'blob piso', 30)}${gelatina(1520, 1010, 1, 'blob piso', -15)}</g>
  <ellipse fill="url(#g-charco)" cx="${P.cx}" cy="${P.cy + 12}" rx="${P.rx * 1.5}" ry="${P.ry * 3.6}"/>

  <!-- Pedestal -->
  <ellipse class="ped-lado" cx="${P.cx}" cy="${P.cy + P.alto}" rx="${P.rx}" ry="${P.ry}"/>
  <rect class="ped-lado" x="${P.cx - P.rx}" y="${P.cy}" width="${P.rx * 2}" height="${P.alto}"/>
  <path class="neon fuerte" fill="none" d="M${P.cx - P.rx} ${P.cy + P.alto} A${P.rx} ${P.ry} 0 0 0 ${P.cx + P.rx} ${P.cy + P.alto}"/>
  <ellipse fill="url(#g-pedestal)" cx="${P.cx}" cy="${P.cy}" rx="${P.rx}" ry="${P.ry}"/>
  <ellipse class="neon fuerte" fill="none" cx="${P.cx}" cy="${P.cy}" rx="${P.rx}" ry="${P.ry}"/>
  <!-- El color del Nobi se refleja en el pedestal; el Nobi no lleva brillo para que se distingan sus capas -->
  <ellipse id="reflejo-nobi" class="reflejo-nobi" filter="url(#difuso)" cx="${P.cx}" cy="${P.cy}" rx="240" ry="28" fill="#8ACFFF"/>
  <ellipse class="sombra-nobi" filter="url(#difuso)" cx="${P.cx}" cy="${P.cy + 4}" rx="150" ry="14"/>
  <g class="flota"><g id="nobi-lugar"></g></g>
</svg>`;

  // Encuadre: en pantalla ancha, la sala completa con el pedestal a la derecha; en teléfono, el pedestal al centro y
  // más arriba, porque la hoja de opciones tapa la mitad de abajo.
  function encuadrar() {
    const el = document.getElementById('escena-svg');
    const W = innerWidth, H = innerHeight, a = W / H;
    let x, y, w, h;
    if (W <= 760) { h = 1500; w = h * a; x = P.cx - w / 2; y = P.cy - 0.46 * h; }
    else if (a >= 16 / 9) { w = 1600; h = w / a; x = 0; y = (900 - h) * 0.35; }
    else { h = 900; w = h * a; x = Math.min(Math.max(P.cx - w * 0.7, 0), 1600 - w); y = 0; }
    el.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  }

  window.montarEscena = function (contenedor) {
    contenedor.innerHTML = svg;
    encuadrar();
    addEventListener('resize', encuadrar);
  };
  window.ponerNobi = function (nobiSvg, colorBrillo, ancho = 470) {
    nobiSvg.setAttribute('x', P.cx - ancho / 2);
    nobiSvg.setAttribute('y', P.cy - ancho * 0.85);
    nobiSvg.setAttribute('width', ancho);
    nobiSvg.setAttribute('height', ancho);
    document.getElementById('nobi-lugar').replaceChildren(nobiSvg);
    document.getElementById('reflejo-nobi').setAttribute('fill', colorBrillo);
  };
})();
