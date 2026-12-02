/**
 * PDF con texto que se reacomoda (spec 13g, RF-BX12; T327): se saca el texto de cada página (pdf.js) y se muestra
 * como un libro que se reacomoda, con la letra, el tamaño, el interlineado, los márgenes, la alineación y el tema del
 * lector. Cada página va en su sección (`data-pagina`), así la barra de avance y "ir a" siguen por página. Un PDF
 * escaneado no tiene texto: la app no ofrece este modo (lo dice `pdfText`).
 *
 * Los renglones se juntan en párrafos por el espacio entre ellos (un hueco más grande que el normal abre otro
 * párrafo) y una palabra partida con guion al final del renglón se vuelve a juntar.
 */

/** Cuántas páginas se revisan al abrir para saber si el PDF tiene texto, y cuánto debe haber. */
const PAGINAS_DE_MUESTRA = 3;
const MIN_LETRAS = 40;

/** Si el PDF trae texto (no es un escaneo): unas páginas con algo de texto. */
export async function tieneTexto(doc) {
  let letras = 0;
  const hasta = Math.min(doc.numPages, PAGINAS_DE_MUESTRA);
  for (let n = 1; n <= hasta; n++) {
    const contenido = await (await doc.getPage(n)).getTextContent().catch(() => ({ items: [] }));
    letras += contenido.items.reduce((t, i) => t + (i.str?.trim().length ?? 0), 0);
  }
  return letras >= MIN_LETRAS * Math.min(hasta, 1);
}

/** Los párrafos de una página: renglones por su altura, párrafos por el hueco entre renglones. */
export function parrafosDe(items) {
  const renglones = [];
  let actual = null;
  for (const i of items) {
    const y = i.transform?.[5] ?? 0;
    const alto = Math.abs(i.transform?.[3] ?? i.height ?? 10) || 10;
    if (!actual || Math.abs(actual.y - y) > alto * 0.5) {
      actual = { y, alto, texto: '' };
      renglones.push(actual);
    }
    actual.texto += i.str ?? '';
    if (i.hasEOL) actual = null;
  }
  const limpios = renglones.map((r) => ({ ...r, texto: r.texto.replace(/\s+/g, ' ').trim() })).filter((r) => r.texto);
  if (!limpios.length) return [];
  const huecos = limpios.slice(1).map((r, k) => Math.abs(limpios[k].y - r.y)).filter((h) => h > 0).sort((a, b) => a - b);
  const normal = huecos.length ? huecos[Math.floor(huecos.length / 2)] : 0;
  const parrafos = [[limpios[0].texto]];
  for (let k = 1; k < limpios.length; k++) {
    const hueco = Math.abs(limpios[k - 1].y - limpios[k].y);
    if (normal && hueco > normal * 1.45) parrafos.push([]);
    parrafos[parrafos.length - 1].push(limpios[k].texto);
  }
  return parrafos.map((p) => p.reduce((t, renglon) => (t.endsWith('-') ? t.slice(0, -1) + renglon : t ? `${t} ${renglon}` : renglon), ''));
}

/**
 * `ctx`: `pdf()` (lo abierto) y `estilo()` (letra, tamaño, interlineado, márgenes y alineación, como CSS). `enviar`
 * avisa la posición a la app.
 */
export function crearReflujo(ctx, enviar) {
  let raiz = null;
  let pagina = 0;
  let listas = new Map(); // n → promesa del texto de esa página
  let pidiendo = 0;

  const seccion = (n) => raiz?.querySelector(`section[data-pagina="${n}"]`);

  async function llenar(n) {
    if (listas.has(n)) return listas.get(n);
    const tarea = (async () => {
      const pdf = ctx.pdf();
      const el = seccion(n);
      if (!pdf || !el) return;
      const contenido = await (await pdf.doc.getPage(n)).getTextContent().catch(() => ({ items: [] }));
      if (!raiz) return;
      el.replaceChildren();
      const numero = document.createElement('div');
      numero.className = 'reflujo-pagina';
      numero.textContent = String(n);
      el.append(numero);
      for (const texto of parrafosDe(contenido.items)) {
        const p = document.createElement('p');
        p.textContent = texto;
        el.append(p);
      }
      el.style.minHeight = '';
    })();
    listas.set(n, tarea);
    return tarea;
  }

  /** Se llena lo que está cerca de lo que se ve; lo demás espera su turno. */
  function observar() {
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) if (e.isIntersecting) void llenar(Number(e.target.dataset.pagina));
      },
      { root: raiz, rootMargin: '200% 0px' },
    );
    for (const el of raiz.querySelectorAll('section')) observador.observe(el);
    return observador;
  }
  let observador = null;

  function avisar() {
    const pdf = ctx.pdf();
    if (!raiz || !pdf) return;
    const linea = raiz.scrollTop + raiz.clientHeight / 3;
    let actual = 1;
    for (const el of raiz.querySelectorAll('section')) {
      if (el.offsetTop <= linea) actual = Number(el.dataset.pagina);
      else break;
    }
    if (raiz.scrollTop + raiz.clientHeight >= raiz.scrollHeight - 4) actual = pdf.doc.numPages;
    if (actual === pagina) return;
    pagina = actual;
    enviar({ type: 'position', page: actual, total: pdf.doc.numPages, fraction: actual / pdf.doc.numPages });
  }

  async function irA(n) {
    const pdf = ctx.pdf();
    if (!raiz || !pdf) return;
    const destino = Math.min(Math.max(1, n), pdf.doc.numPages);
    const vez = ++pidiendo;
    // Lo de antes también, para que no se mueva al llenarse.
    for (let k = Math.max(1, destino - 2); k <= destino; k++) await llenar(k);
    if (vez !== pidiendo || !raiz) return;
    seccion(destino)?.scrollIntoView({ block: 'start' });
    pagina = 0;
    avisar();
  }

  return {
    activo: () => !!raiz,
    async entrar(desde) {
      const pdf = ctx.pdf();
      if (!pdf || raiz) return;
      raiz = document.createElement('div');
      raiz.id = 'reflujo';
      for (let n = 1; n <= pdf.doc.numPages; n++) {
        const el = document.createElement('section');
        el.dataset.pagina = String(n);
        // Mientras no se llena, un lugar parecido a una página de texto.
        el.style.minHeight = '60vh';
        raiz.append(el);
      }
      pdf.raiz.style.display = 'none';
      document.body.append(raiz);
      this.estilo();
      raiz.addEventListener('scroll', () => requestAnimationFrame(avisar), { passive: true });
      observador = observar();
      await irA(desde);
    },
    salir() {
      if (!raiz) return;
      observador?.disconnect();
      raiz.remove();
      raiz = null;
      listas = new Map();
      pagina = 0;
      const pdf = ctx.pdf();
      if (pdf) pdf.raiz.style.display = '';
    },
    irA,
    /** Letra, tamaño, interlineado, márgenes y alineación del lector (T288, T321). */
    estilo() {
      if (raiz) Object.assign(raiz.style, ctx.estilo());
    },
  };
}
