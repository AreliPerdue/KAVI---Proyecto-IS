// La boutique de los Nobis, trazada sobre el boceto de la diseñadora (lienzo de 1600 × 900).
// Los colores salen de variables CSS para que la misma escena sirva de día (claro) y de noche (oscuro).
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const PEDESTAL = { cx: 1095, cy: 788, rx: 379, ry: 42, alto: 30 };

  // Bolsas calcadas cara por cara del boceto de la diseñadora. Cada nicho se midió sobre su dibujo (las coordenadas
  // de abajo están en pixeles del boceto) y `M10`/`M12` las pasan al lienzo de la escena.
  const BLOB = 'M12 3.5c2.4 0 3.6 1.6 5.3 2.3 2.2.9 3.7 2.6 3.7 5.4 0 2.2-.8 3.4-.8 5.2 0 2.6-2.3 4.1-4.6 4.1-1.4 0-2.3-.6-3.6-.6s-2.3.6-3.9.6C5.6 20.5 3 18.6 3 15.6c0-1.7.9-2.6.9-4.4C3.9 6.4 7.7 3.5 12 3.5Z';
  const M10 = { p: (x, y) => [x, y - 18], s: 1 }; // boceto completo (nichos 1 y 2)
  const M12 = { p: (x, y) => [1053 + (x - 150) * 0.249, 668 - (930 - y) * 0.249], s: 0.249 }; // acercamiento (3 y 4)
  const f = (n) => n.toFixed(1);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function bolsa(b, M) {
    const P = (pts) => pts.map(([x, y]) => M.p(x, y));
    const poli = (pts, clase) => `<polygon class="${clase}" points="${P(pts).map((q) => q.map(f).join(',')).join(' ')}"/>`;
    // Rutas con comandos absolutos (M, C, L): se mapea cada par de números.
    const ruta = (d) => d.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, x, y) => M.p(+x, +y).map(f).join(' '));
    let s = '';
    if (b.boca) s += poli(b.boca, b.color) + poli(b.boca, 'interior');
    if (b.papel) s += `<polygon class="papel" points="${P(b.papel).map((q) => q.map(f).join(',')).join(' ')}"/>` + (b.papelPliegue ? `<path class="pliegue" d="${ruta(b.papelPliegue)}"/>` : '');
    for (const cara of [b.lado, b.bajo].filter(Boolean)) s += poli(cara, `${b.color} bolsa`) + poli(cara, 'lado');
    s += poli(b.frente, `${b.color} bolsa`);
    // El borde doblado de la boca: una franja clara pegada a la orilla de arriba del frente.
    const [a0, a1, a2, a3] = b.frente;
    s += poli([a0, a1, lerp(a1, a2, 0.07), lerp(a0, a3, 0.07)], 'doblez');
    for (const c of b.cintas || []) s += `<path class="cinta-caida" d="${ruta(c)}"/>`;
    if (b.troquel) {
      const { c, l, g, a } = b.troquel; const [cx, cy] = M.p(...c); const L = l * M.s, G = g * M.s;
      s += `<rect class="troquel" x="${f(cx - L / 2)}" y="${f(cy - G / 2)}" width="${f(L)}" height="${f(G)}" rx="${f(G / 2)}" transform="rotate(${a} ${f(cx)} ${f(cy)})"/>`;
    }
    if (b.logo) {
      const pts = P(b.frente); const cx = pts.reduce((t, q) => t + q[0], 0) / 4, cy = pts.reduce((t, q) => t + q[1], 0) / 4;
      const ang = (Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) * 180) / Math.PI;
      const t = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) * 0.26;
      s += `<path class="logo" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang)}) scale(${f(t / 24)}) translate(-12 -12)" d="${BLOB}"/>`;
    }
    s += (b.asas || []).map((d) => `<path class="asa" d="${ruta(d)}"/>`).join('');
    s += (b.ojales || []).map(([x, y]) => { const [cx, cy] = M.p(x, y); return `<circle class="ojal" cx="${f(cx)}" cy="${f(cy)}" r="1.7"/>`; }).join('');
    return `<g>${s}</g>`;
  }
  // Asas que cuelgan sobre otra bolsa: se dibujan al final del nicho.
  const asasSueltas = (b, M) => bolsa({ ...b, frente: [[0, 0], [0, 0], [0, 0], [0, 0]], color: 'oculto' }, M);

  const NICHOS = [
    { M: M10, sombra: [82, 666, 78], bolsas: [
      { color: 'b3', logo: true, frente: [[73, 601], [140, 620], [141, 678], [73, 660]], lado: [[140, 620], [152, 614], [152, 683], [141, 678]],
        boca: [[73, 601], [83, 596], [150, 614], [140, 620]], asas: ['M95 611 C97 642, 118 642, 121 618'], ojales: [[95, 611], [121, 618]] },
      { color: 'b1', frente: [[25, 624], [73, 611], [73, 658], [25, 671]], lado: [[14, 619], [25, 624], [25, 671], [12, 661]],
        boca: [[14, 619], [55, 606], [73, 610], [25, 624]], asas: ['M46 622 C47 641, 57 641, 59 619'], ojales: [[46, 622], [59, 619]] },
      { color: 'b4', frente: [[60, 638], [108, 638], [108, 672], [57, 672]], cintas: ['M70 633 C70 658, 96 658, 96 633'] },
    ] },
    { M: M10, sombra: [420, 666, 92], bolsas: [
      { color: 'b1', frente: [[366, 603], [446, 603], [446, 660], [366, 660]], boca: [[366, 603], [372, 599], [446, 599], [446, 603]], cintas: ['M383 598 C383 641, 422 641, 422 598'] },
      { color: 'b5', logo: true, frente: [[446, 587], [510, 606], [508, 663], [446, 645]], lado: [[510, 606], [518, 600], [519, 660], [508, 663]],
        boca: [[446, 587], [452, 582], [518, 600], [510, 606]], asas: ['M464 594 C462 637, 487 637, 488 603'], ojales: [[464, 594], [488, 603]] },
      { color: 'b2', frente: [[342, 625], [376, 617], [376, 665], [342, 673]], lado: [[334, 622], [342, 625], [342, 673], [330, 663]],
        boca: [[334, 622], [370, 612], [376, 616], [342, 625]], asas: ['M354 626 C355 639, 367 639, 369 623'], ojales: [[354, 626], [369, 623]] },
      { color: 'b3', frente: [[350, 631], [375, 630], [378, 676], [349, 676]] },
      { color: 'b4', frente: [[451, 679], [478, 656], [459, 632], [424, 637]], lado: [[424, 637], [421, 636], [427, 652], [451, 679]],
        troquel: { c: [467, 664], l: 10, g: 2.8, a: -40 } },
    ] },
    { M: M12, sombra: [600, 945, 470], bolsas: [
      // Al fondo, la del papel de china con sus listones colgando
      { color: 'b2', frente: [[553, 551], [757, 551], [757, 860], [553, 860]],
        papel: [[553.6, 550.7], [548.6, 527], [562.9, 485.7], [578.6, 504.3], [589.3, 520], [598.6, 498.6], [607, 462.9], [625, 434.3], [650, 470], [675, 484.3], [700, 491.4], [721.4, 498.6], [742.9, 502], [750, 520], [765.7, 523.6], [755.7, 534.3], [757, 550.7]],
        papelPliegue: 'M578.6 504.3 L600 537.9', cintas: ['M593 551 L593 673', 'M693 551 L693 700'] },
      // La ancha de la derecha, recargada, con su asa grande caída
      { color: 'b4', frente: [[721.4, 627.1], [989.3, 711.4], [985.7, 920], [721.4, 834.3]], lado: [[989.3, 711.4], [1020, 682.9], [1017.9, 877.1], [985.7, 920]],
        boca: [[721.4, 627.1], [757, 604.3], [1020, 682.9], [989.3, 711.4]], asas: ['M832 650 C790 700, 800 780, 850 778 C900 776, 925 722, 921 676'], ojales: [[832, 650], [921, 676]] },
      // La ancha de la izquierda, recargada hacia el otro lado
      { color: 'b1', logo: true, frente: [[364, 699], [564, 620], [561, 834], [364, 920]], lado: [[314, 679], [364, 699], [364, 920], [314, 891]],
        boca: [[314, 679], [520, 600], [564, 618], [364, 699]], asas: ['M454 668 C452 752, 503 762, 504 648'], ojales: [[454, 668], [504, 648]] },
      // La de vino, delgada y parada
      { color: 'b5', frente: [[182, 652], [259, 634], [259, 957], [175, 945]], lado: [[259, 634], [296, 649], [296, 945], [259, 957]],
        asas: ['M189 662 C195 702, 236 702, 243 655'], ojales: [[189, 662], [243, 655]] },
      // Al frente, la troquelada apoyada en su esquina
      { color: 'b3', frente: [[577, 670], [746.4, 712.9], [667.9, 937.9], [560.7, 834.3]], lado: [[746.4, 712.9], [724, 790], [714.3, 898.6], [667.9, 937.9]],
        troquel: { c: [633.6, 715], l: 64, g: 16, a: 14 } },
    ] },
    { M: M12, sombra: [1980, 985, 300], bolsas: [
      { color: 'b2', frente: [[1780, 592], [2045, 668], [2045, 742], [1780, 720]], lado: [[2045, 668], [2095, 652], [2097, 722], [2045, 742]],
        boca: [[1780, 592], [1815, 568], [2095, 652], [2045, 668]] },
      // La volcada: la boca abierta abajo a la izquierda y una asa saliéndose
      { color: 'b3', frente: [[2092, 945], [1938, 812], [2095, 722], [2255, 842]], lado: [[2255, 842], [2250, 922], [2098, 988], [2092, 945]],
        boca: [[1938, 812], [2092, 945], [2098, 988], [1940, 855]],
        asas: ['M2005 846 C2040 825, 2090 828, 2085 850 C2080 868, 2060 878, 2045 880', 'M2030 897 C2012 935, 2032 972, 2047 962 C2058 952, 2060 942, 2058 932'], ojales: [[2030, 897], [2058, 932]] },
      // Al frente, la troquelada recargada en su esquina
      { color: 'b1', logo: true, frente: [[1720, 622], [1940, 690], [1848, 972], [1700, 820]], lado: [[1940, 690], [1950, 705], [1920, 940], [1848, 972]],
        bajo: [[1700, 820], [1848, 972], [1712, 972], [1700, 945]], troquel: { c: [1803, 683], l: 75, g: 17, a: 25 } },
    ], sueltas: [{ asas: ['M1890 612 C1862 622, 1856 660, 1855 700', 'M1992 640 C1968 660, 1950 695, 1938 722'], ojales: [[1890, 612], [1992, 640]] }] },
  ];
  const bolsasSvg = () => NICHOS.map(({ M, bolsas, sueltas = [], sombra }) => {
    const [sx, sy, sw] = sombra; const [cx, cy] = M.p(sx, sy);
    return `<ellipse class="sombra-bolsa" filter="url(#difuso)" cx="${f(cx)}" cy="${f(cy)}" rx="${f(sw * M.s * 0.55)}" ry="6"/>`
      + bolsas.map((b) => bolsa(b, M)).join('') + sueltas.map((b) => asasSueltas(b, M)).join('');
  }).join('');
  // Pilares: cara de frente y cara de lado (el lado mira hacia el centro de la sala).
  const PILARES = [
    { frente: [165, 263], lado: [263, 322], arriba: 300, abajo: 697 },
    { lado: [543, 563], frente: [563, 647], arriba: 300, abajo: 672 },
    { frente: [947, 1027], lado: [1027, 1053], arriba: 300, abajo: 672 },
    { lado: [1272, 1330], frente: [1330, 1428], arriba: 300, abajo: 705 },
  ];
  const cara = (clase, [a, b], arriba, abajo) => `<rect class="${clase}" x="${a}" y="${arriba}" width="${b - a}" height="${abajo - arriba}"/>`;
  const destellos = Array.from({ length: 14 }, (_, i) => {
    const x = 260 + ((i * 397) % 1080), y = 30 + ((i * 131) % 240);
    return `<circle class="destello" cx="${x}" cy="${y}" r="${1.5 + (i % 3)}" style="animation-delay:${(i * 0.53) % 4}s"/>`;
  }).join('');

  const P = PEDESTAL;
  const svg = `
<svg xmlns="${NS}" id="escena-svg" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 900">
  <defs>
    <filter id="neon" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur in="SourceAlpha" stdDeviation="9" result="b"/><feFlood class="f-halo"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="bolsas-noche" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope=".5"/><feFuncG type="linear" slope=".46"/><feFuncB type="linear" slope=".55"/></feComponentTransfer></filter>
    <filter id="difuso" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12"/></filter>
    <radialGradient id="g-cupula" cx="50%" cy="0%" r="90%"><stop offset="0" class="s-cupula-1"/><stop offset="1" class="s-cupula-2"/></radialGradient>
    <linearGradient id="g-piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-piso-1"/><stop offset="1" class="s-piso-2"/></linearGradient>
    <linearGradient id="g-nicho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-nicho-1"/><stop offset="1" class="s-nicho-2"/></linearGradient>
    <radialGradient id="g-charco" cx="50%" cy="50%" r="50%"><stop offset="0" class="s-halo"/><stop offset="1" class="s-halo" stop-opacity="0"/></radialGradient>
    <radialGradient id="g-pedestal" cx="50%" cy="35%" r="70%"><stop offset="0" class="s-ped-1"/><stop offset="1" class="s-ped-2"/></radialGradient>
  </defs>

  <rect class="pared" x="-20" y="-200" width="1640" height="2200"/>
  <!-- Nichos entre pilares, con su tira de luz arriba y las bolsas -->
  <path fill="url(#g-nicho)" d="M-20 436 Q800 548 1620 441 V668 H-20 Z"/>
  <path class="velo" d="M-20 436 Q800 548 1620 441 V668 H-20 Z"/>
  <path class="neon tira" d="M-20 438 Q800 550 1620 443"/>

  <!-- Piso -->
  <path fill="url(#g-piso)" d="M-20 666 Q800 674 1620 666 V2000 H-20 Z"/>
  <g class="bolsas">${bolsasSvg()}</g>
  <path class="neon tenue" d="M-20 757 Q800 609 1620 752"/>
  <ellipse fill="url(#g-charco)" cx="${P.cx}" cy="${P.cy + 10}" rx="${P.rx * 1.5}" ry="${P.ry * 4}"/>

  <!-- Pilares -->
  <g class="pilares">${PILARES.map((p) => cara('pilar-lado', p.lado, p.arriba, p.abajo) + cara('pilar-frente', p.frente, p.arriba, p.abajo)).join('')}</g>
  <g>${PILARES.map((p) => `<line class="neon arista" x1="${p.frente[0] === p.lado[1] ? p.frente[0] : p.frente[1]}" y1="${p.arriba}" x2="${p.frente[0] === p.lado[1] ? p.frente[0] : p.frente[1]}" y2="${p.abajo}"/>`).join('')}</g>

  <!-- Techo: anillo, franja gruesa y la cúpula ovalada con su luz -->
  <path class="techo" d="M-20 -400 H1620 V355 Q800 590 -20 350 Z"/>
  <path class="franja" d="M-20 310 Q800 590 1620 315 V355 Q800 590 -20 350 Z"/>
  <ellipse fill="url(#g-cupula)" cx="800" cy="-80" rx="680" ry="397"/>
  <g class="destellos">${destellos}</g>
  <ellipse class="neon fuerte" cx="800" cy="-80" rx="680" ry="397" fill="none"/>
  <path class="neon" d="M-20 163 Q800 566 1620 170"/>
  <path class="neon fuerte" d="M-20 310 Q800 590 1620 315"/>
  <path class="neon" d="M-20 350 Q800 590 1620 355"/>

  <!-- Pedestal -->
  <ellipse class="ped-lado" cx="${P.cx}" cy="${P.cy + P.alto}" rx="${P.rx}" ry="${P.ry}"/>
  <rect class="ped-lado" x="${P.cx - P.rx}" y="${P.cy}" width="${P.rx * 2}" height="${P.alto}"/>
  <path class="neon fuerte" fill="none" d="M${P.cx - P.rx} ${P.cy + P.alto} A${P.rx} ${P.ry} 0 0 0 ${P.cx + P.rx} ${P.cy + P.alto}"/>
  <ellipse fill="url(#g-pedestal)" cx="${P.cx}" cy="${P.cy}" rx="${P.rx}" ry="${P.ry}"/>
  <ellipse class="neon fuerte" fill="none" cx="${P.cx}" cy="${P.cy}" rx="${P.rx}" ry="${P.ry}"/>
  <!-- El color del Nobi se refleja en el pedestal; el Nobi no lleva brillo para que se distingan sus capas -->
  <ellipse id="reflejo-nobi" class="reflejo-nobi" filter="url(#difuso)" cx="${P.cx}" cy="${P.cy}" rx="230" ry="26" fill="#8ACFFF"/>
  <ellipse class="sombra-nobi" filter="url(#difuso)" cx="${P.cx}" cy="${P.cy + 4}" rx="150" ry="14"/>
  <g class="flota"><g id="nobi-lugar"></g></g>
</svg>`;

  // Encuadre: en pantalla ancha se ve la sala completa con el pedestal a la derecha; en teléfono, el pedestal al
  // centro y más arriba, porque la hoja de opciones tapa la mitad de abajo.
  function encuadrar() {
    const el = document.getElementById('escena-svg');
    const W = innerWidth, H = innerHeight, a = W / H;
    let x, y, w, h;
    if (W <= 760) { h = 1600; w = h * a; x = P.cx - w / 2; y = P.cy - 0.46 * h; }
    else if (a >= 16 / 9) { w = 1600; h = w / a; x = 0; y = (900 - h) * 0.35; }
    else { h = 900; w = h * a; x = Math.min(Math.max(P.cx - w * 0.7, 0), 1600 - w); y = 0; }
    el.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  }

  window.montarEscena = function (contenedor) {
    contenedor.innerHTML = svg;
    encuadrar();
    addEventListener('resize', encuadrar);
  };
  // Pone el Nobi sobre el pedestal; `ancho` en unidades del lienzo.
  window.ponerNobi = function (nobiSvg, colorBrillo, ancho = 485) {
    nobiSvg.setAttribute('x', P.cx - ancho / 2);
    nobiSvg.setAttribute('y', P.cy - ancho * 0.85);
    nobiSvg.setAttribute('width', ancho);
    nobiSvg.setAttribute('height', ancho);
    document.getElementById('nobi-lugar').replaceChildren(nobiSvg);
    document.getElementById('reflejo-nobi').setAttribute('fill', colorBrillo);
  };
})();
