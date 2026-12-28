/**
 * Lo que la app importa de fuera de `src/` tiene que llegar a Vercel. `.vercelignore` deja fuera carpetas enteras
 * (`supabase/`, `docs/`…); si la app importa de una de ellas, en la Mac todo compila, pero `npx expo export` falla
 * en Vercel con "Unable to resolve module" (pasó con T423 y `supabase/functions/_shared/`).
 */
// `fs`, `path` y `child_process` solo existen al correr en Jest (Node); el proyecto no trae los tipos de Node a
// propósito, así que se declaran aquí solo las piezas que se usan.
type Entrada = { name: string; isDirectory(): boolean };
const { existsSync, readdirSync, readFileSync } = require('fs') as {
  existsSync: (ruta: string) => boolean;
  readdirSync: (ruta: string, opciones: { withFileTypes: true }) => Entrada[];
  readFileSync: (ruta: string, codificacion: 'utf8') => string;
};
const { dirname, join, relative, resolve } = require('path') as {
  dirname: (ruta: string) => string;
  join: (...partes: string[]) => string;
  relative: (desde: string, hasta: string) => string;
  resolve: (...partes: string[]) => string;
};
const { execFileSync } = require('child_process') as { execFileSync: (cmd: string, args: string[], opciones: { cwd: string }) => unknown };
declare const __dirname: string;

const RAIZ = resolve(__dirname, '../../..');
const SRC = join(RAIZ, 'src');

function archivosDeLaApp(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : archivosDeLaApp(ruta);
    return /\.(ts|tsx)$/.test(e.name) ? [ruta] : [];
  });
}

/** Rutas de fuera de `src/` que importa la app, con su extensión real. */
function importsDeFuera(): string[] {
  const fuera = new Set<string>();
  for (const archivo of archivosDeLaApp(SRC)) {
    const texto = readFileSync(archivo, 'utf8');
    for (const [, ruta] of texto.matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']+)'/g)) {
      const destino = resolve(dirname(archivo), ruta);
      if (destino.startsWith(SRC + '/')) continue;
      const real = [destino, `${destino}.ts`, `${destino}.tsx`, join(destino, 'index.ts')].find((r) => existsSync(r));
      if (real) fuera.add(relative(RAIZ, real));
    }
  }
  return [...fuera].sort();
}

/** ¿`.vercelignore` deja fuera esta ruta? Git aplica las mismas reglas que Vercel (formato de `.gitignore`). */
function seQuedaFuera(ruta: string): boolean {
  try {
    execFileSync('git', ['-c', 'core.excludesFile=.vercelignore', 'check-ignore', '--no-index', '-q', ruta], { cwd: RAIZ });
    return true;
  } catch {
    return false;
  }
}

describe('.vercelignore', () => {
  it('sube todo lo que la app importa de fuera de src/', () => {
    const rutas = importsDeFuera();
    // La app sí importa de supabase/functions/_shared: si esto cambia, la prueba sigue sirviendo.
    expect(rutas.some((r) => r.startsWith('supabase/functions/_shared/'))).toBe(true);
    expect(rutas.filter(seQuedaFuera)).toEqual([]);
  });

  it('sigue dejando fuera lo que no es del sitio', () => {
    expect(seQuedaFuera('supabase/migrations/20260901000100_profiles.sql')).toBe(true);
    expect(seQuedaFuera('supabase/functions/together-hourly/index.ts')).toBe(true);
    expect(seQuedaFuera('.env')).toBe(true);
    expect(seQuedaFuera('src/services/supabase/health-daily.ts')).toBe(false);
  });
});
