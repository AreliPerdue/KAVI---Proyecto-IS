/**
 * En Vercel, recargar una página con id (`/list/abc`) busca un archivo que no existe: el export solo genera
 * `list/[id].html`. Cada ruta con id necesita su `rewrite` en `vercel.json`, o al recargar sale "no se encuentra".
 */
// `fs` y `path` solo existen al correr en Jest (Node); el proyecto no trae los tipos de Node a propósito.
type Entrada = { name: string; isDirectory(): boolean };
const { readdirSync, readFileSync } = require('fs') as {
  readdirSync: (ruta: string, opciones: { withFileTypes: true }) => Entrada[];
  readFileSync: (ruta: string, codificacion: 'utf8') => string;
};
const { join, relative, resolve } = require('path') as {
  join: (...partes: string[]) => string;
  relative: (desde: string, hasta: string) => string;
  resolve: (...partes: string[]) => string;
};
declare const __dirname: string;

const RAIZ = resolve(__dirname, '../../..');
const APP = join(RAIZ, 'src/app');

function rutasConId(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : rutasConId(ruta);
    return /\[[^\]]+\]\.tsx$/.test(e.name) ? [relative(APP, ruta)] : [];
  });
}

/** `(app)/list/[id].tsx` → la regla que la sirve: `/list/:id` → `/list/[id]`. Los grupos `(…)` no van en la URL. */
function reglaDe(archivo: string) {
  const partes = archivo.replace(/\.tsx$/, '').split('/').filter((p) => !/^\(.*\)$/.test(p));
  return {
    source: '/' + partes.map((p) => p.replace(/^\[(.+)\]$/, ':$1')).join('/'),
    destination: '/' + partes.join('/'),
  };
}

describe('vercel.json', () => {
  const config = JSON.parse(readFileSync(join(RAIZ, 'vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };

  it('cada página con id se puede recargar', () => {
    const rutas = rutasConId(APP);
    expect(rutas).toContain('(app)/list/[id].tsx');
    const faltan = rutas.map(reglaDe).filter((r) => !config.rewrites.some((w) => w.source === r.source && w.destination === r.destination));
    expect(faltan).toEqual([]);
  });
});
