// Paletas de los Nobis: el cuerpo es el de Areli; ojos y boca se derivan de Wave (la paleta hecha a mano) en OKLCH.
// `oscurecer` (0–1) decide cuánto bajan los ojos cuando el cuerpo es más oscuro que Wave: 0 = la luz exacta de Wave.
// `bocaLuz` es la luz de la boca como fracción de la del cuerpo (la boca de Wave hecha a mano equivale a ~0.72).
(function () {
  const CUERPOS = [["VOID","#000000"],["SHARK","#3A3A3A"],["CONCRETE","#7F7F7F"],["CAPPUCCINO","#3D2D1F"],["COFFEE","#371D10"],["LATTE","#A67B5B"],["ASTROPHAGE","#FF0000"],["PETROVA","#CC0000"],["MON CHERI","#700000"],["BRICK","#782318"],["BLUSH","#BC4A3C"],["SUNSHINE","#D94F00"],["SUNBURN","#D98300"],["CHEESE","#FFB347"],["SALMON","#FF964F"],["CORAL","#FF8859"],["PEACH","#F88379"],["TUNA","#B92B31"],["CLAY","#D4B895"],["SAND","#F7D9BC"],["OLIVE","#606C38"],["MUSTARD","#C9A227"],["SUN","#FFDE02"],["STAR","#FBE760"],["WOODLAND","#004B23"],["FOREST","#006400"],["MOSS","#38B000"],["LEAF","#6AE00D"],["RADIATION","#89FF36"],["PISTACHIO","#B7F885"],["NEON","#CCFF33"],["IKRAN","#40E0D0"],["BANSHEE","#8FE3BE"],["WAVE","#8ACFFF"],["POND","#0094FF"],["RIVER","#005FFF"],["SAPPHIRE","#0010FF"],["NIGHT SKY","#000056"],["RHYS","#10002B"],["OBSIDIAN","#240046"],["INDIGO","#390099"],["VENIM","#5A189A"],["WILD BERRY","#9D4EDD"],["TWILIGHT","#C19EE0"],["LAVENDER","#E0C3FC"],["CHERRY WINE","#800F2F"],["BUBBLEGUM","#FF0A54"],["DOLL","#FF477E"],["COQUETTE","#FF7096"],["PINK LEMONADE","#FF99AC"],["AXOLOTL","#F7CAD0"],["COTTON CANDY","#FE87C4"],["MEXICAN PINK","#E81A9F"],["ISABELLA","#BB018B"],["ORCHID","#9D0876"]];
  const WAVE = { cuerpo: '#8ACFFF', ojos: ['#D5EDFD', '#4781B6', '#589BCF', '#74C4FA', '#C0E1FE'], boca: '#4A84B8' };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  function aOklch(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L, C: Math.hypot(A, B), H: (Math.atan2(B, A) * 180) / Math.PI };
  }
  function aRgb({ L, C, H }) {
    const A = C * Math.cos((H * Math.PI) / 180), B = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  const dentro = (rgb) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);
  function aHex(o) {
    let c = o.C;
    while (c > 0 && !dentro(aRgb({ ...o, C: c }))) c -= 0.002; // se baja el croma hasta caber en sRGB
    return '#' + aRgb({ ...o, C: Math.max(c, 0) }).map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const w = aOklch(WAVE.cuerpo);
  function derivar(hex, oscurecer, bocaLuz) {
    const b = aOklch(hex);
    const k = b.C < 0.02 ? 0 : Math.min(b.C / w.C, 1.8); // croma relativo a Wave, con tope
    const baja = oscurecer * Math.max(0, w.L - b.L); // solo bajan los cuerpos más oscuros que Wave
    const tono = (x, L) => aHex({ L, C: x.C * k, H: b.H + (x.H - w.H) });
    const ojos = WAVE.ojos.map((h) => { const x = aOklch(h); return tono(x, Math.max(0.12, x.L - baja)); });
    // En los cuerpos muy oscuros la boca se perdía (Void, Coffee, Rhys…): nunca baja de 0.40 de luz.
    return { ojos: [...ojos, '#FFFFFF'], boca: tono(aOklch(WAVE.boca), Math.max(0.4, b.L * bocaLuz)) };
  }
  const nombre = (n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  // Wave queda tal como la hizo Areli (ojos y boca); las demás siguen la regla.
  window.paletas = (oscurecer, bocaLuz) => CUERPOS.map(([n, hex]) => {
    const d = derivar(hex, oscurecer, bocaLuz);
    return { id: n.toLowerCase().replace(/ /g, '_'), nombre: nombre(n), cuerpo: hex, ...d, ...(n === 'WAVE' ? { ojos: [...WAVE.ojos, '#FFFFFF'], boca: WAVE.boca } : {}) };
  });
  const leer = (clave, def) => { try { const v = localStorage.getItem(clave); return v === null ? def : Number(v); } catch { return def; } };
  window.OSCURECER = leer('nobi-oscurecer', 0.45);
  window.BOCA_LUZ = leer('nobi-boca', 0.8);
  window.PALETAS = window.paletas(window.OSCURECER, window.BOCA_LUZ);
  // Para pruebas: la luz OKLCH de un color y el mismo color con otra luz.
  window.luzDe = (hex) => aOklch(hex).L;
  window.conLuz = (hex, L) => aHex({ ...aOklch(hex), L: Math.min(0.97, Math.max(0, L)) });
})();
