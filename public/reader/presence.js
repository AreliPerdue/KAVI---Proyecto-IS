/**
 * "Aquí va Ana" en la página, como en Canva (spec 13f, RF-BC9b; T380): la página donde va otro miembro del club
 * lleva un marco de su color y, arriba, una etiqueta con su ícono (su inicial) y su nombre. La app manda quién
 * va dónde (`presence`) y el motor avisa a quién se ve ahora (`presenceSeen`), para el "Alcanzaste a Ana".
 *
 * En PDF se marca la página misma (`.pagina` en scroll y páginas de lado, `.hoja-pdf` en el libro real), así que
 * se ve también asomándose al desplazarse. Las páginas se vacían al dejar de verse y se vuelven a pintar, por eso
 * la marca se pone otra vez cada que el libro se mueve o termina de pintar una página (`aplicar`). En EPUB, si el
 * lugar (CFI) de alguien está en lo que se ve, se marca la pantalla.
 */

/** Etiquetas visibles por página; las demás se cuentan en un "+n". */
const MAX_ETIQUETAS = 3;

/** Lo que manda la app, ya revisado: sin color válido o sin lugar no se marca. */
function itemValido(x) {
  if (!x || typeof x.id !== 'string' || !/^#[0-9a-f]{6}$/i.test(String(x.color))) return null;
  const page = Number.isInteger(x.page) && x.page > 0 ? x.page : null;
  const cfi = typeof x.cfi === 'string' && x.cfi ? x.cfi : null;
  if (!page && !cfi) return null;
  return {
    id: x.id,
    color: x.color,
    ink: /^#[0-9a-f]{6}$/i.test(String(x.ink)) ? x.ink : '#131313',
    initial: String(x.initial ?? '?').slice(0, 2),
    label: String(x.label ?? ''),
    live: x.live === true,
    page,
    cfi,
  };
}

/** Si una caja de la ventana se ve lo suficiente: un tercio de ella, o un tercio de la pantalla si es más alta. */
function seVe(r) {
  const alto = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
  const ancho = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
  return ancho > 0 && alto > 0 && alto >= Math.min(r.height, window.innerHeight) / 3;
}

function etiqueta(it) {
  const el = document.createElement('div');
  el.className = `presencia-etiqueta${it.live ? ' en-vivo' : ''}`;
  el.style.setProperty('--presencia', it.color);
  el.style.setProperty('--presencia-tinta', it.ink);
  const icono = document.createElement('span');
  icono.className = 'presencia-icono';
  icono.textContent = it.initial.toUpperCase();
  const nombre = document.createElement('span');
  nombre.className = 'presencia-nombre';
  nombre.textContent = it.label;
  el.append(icono, nombre);
  return el;
}

/** El marco de un grupo (los que van en un mismo lugar): toma el color del primero. */
function marco(grupo) {
  const el = document.createElement('div');
  el.className = 'presencia';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--presencia', grupo[0].color);
  const fila = document.createElement('div');
  fila.className = 'presencia-etiquetas';
  for (const it of grupo.slice(0, MAX_ETIQUETAS)) fila.append(etiqueta(it));
  if (grupo.length > MAX_ETIQUETAS) {
    const mas = document.createElement('div');
    mas.className = 'presencia-etiqueta presencia-mas';
    mas.textContent = `+${grupo.length - MAX_ETIQUETAS}`;
    fila.append(mas);
  }
  el.append(fila);
  return el;
}

/**
 * `ctx`: `pdf()` y `epub()` (lo abierto) y `cajasDe(locator)` (dónde está un CFI en la ventana, de la capa de
 * anotaciones).
 */
export function crearPresencia(ctx, enviar) {
  let items = [];
  let vistos = '';
  let pedido = false;

  function pintar() {
    for (const el of document.querySelectorAll('.presencia')) el.remove();
    const visibles = new Set();
    if (ctx.pdf()) {
      const porPagina = new Map();
      for (const it of items) if (it.page) porPagina.set(it.page, [...(porPagina.get(it.page) ?? []), it]);
      for (const [n, grupo] of porPagina) {
        for (const pagina of document.querySelectorAll(`.pagina[data-pagina="${n}"], .hoja-pdf[data-pagina="${n}"]`)) {
          if (!pagina.getClientRects().length) continue;
          pagina.append(marco(grupo));
          if (seVe(pagina.getBoundingClientRect())) for (const it of grupo) visibles.add(it.id);
        }
      }
    } else if (ctx.epub()) {
      const grupo = items.filter((it) => it.cfi && ctx.cajasDe({ cfi: it.cfi }).some(seVe));
      if (grupo.length) {
        const m = marco(grupo);
        m.classList.add('presencia-pantalla');
        document.body.append(m);
        for (const it of grupo) visibles.add(it.id);
      }
    }
    const clave = [...visibles].sort().join(',');
    if (clave !== vistos) {
      vistos = clave;
      enviar({ type: 'presenceSeen', ids: [...visibles] });
    }
  }

  /** Vuelve a poner las marcas en el siguiente cuadro (varias peticiones seguidas cuentan como una). */
  function aplicar() {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(() => {
      pedido = false;
      pintar();
    });
  }

  return {
    poner(lista) {
      items = (Array.isArray(lista) ? lista : []).map(itemValido).filter(Boolean);
      aplicar();
    },
    aplicar,
  };
}
