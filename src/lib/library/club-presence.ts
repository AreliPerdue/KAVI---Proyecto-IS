/**
 * "Aquí va Ana" en la página, como en Canva (spec 13f, RF-BC9b; T380). Sin React: arma lo que el motor marca y el
 * aviso de "Alcanzaste a Ana".
 */
import type { Autor } from '@/lib/library/club-annotations';
import { luminance } from '@/lib/color';
import type { PresenciaEnMotor } from '@/lib/library/reader-protocol';
import type { LibraryClubMember, LibraryClubProgress, PresenteEnVivo } from '@/types/domain';

export type TextosDePresencia = {
  here: (nombre: string) => string;
  caughtUp: (nombre: string) => string;
  readingHere: (nombre: string) => string;
};

/** Como en Canva, la etiqueta lleva el nombre de pila. */
export const nombreCorto = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

/**
 * Dónde va cada otro miembro: en vivo si tiene el libro abierto y deja ver su avance (su presencia), si no donde se
 * quedó (`library_club_progress`, que ya deja fuera a quien no lo deja ver). En PDF cuenta la página; en EPUB, el CFI.
 */
export function presenciaEnPagina({
  yo,
  esEpub,
  presentes,
  avance,
  miembros,
  autores,
  textos,
}: {
  yo: string | null;
  esEpub: boolean;
  presentes: readonly PresenteEnVivo[];
  avance: readonly LibraryClubProgress[];
  miembros: readonly Pick<LibraryClubMember, 'person_id' | 'shows_progress'>[];
  autores: ReadonlyMap<string, Autor>;
  textos: Pick<TextosDePresencia, 'here'>;
}): PresenciaEnMotor[] {
  const ocultos = new Set(miembros.filter((m) => !m.shows_progress).map((m) => m.person_id));
  const enVivo = new Map(presentes.flatMap((p) => (p.pos ? [[p.id, p.pos] as const] : [])));
  const guardado = new Map(avance.map((x) => [x.person_id, x]));
  const ids = [...new Set([...enVivo.keys(), ...guardado.keys()])];
  return ids.flatMap((id) => {
    const autor = autores.get(id);
    if (id === yo || ocultos.has(id) || !autor) return [];
    const vivo = enVivo.get(id);
    const quedo = guardado.get(id);
    const page = vivo ? vivo.page : (quedo?.page ?? undefined);
    const cfi = vivo ? vivo.cfi : (quedo?.cfi ?? undefined);
    const lugar = esEpub ? (cfi ? { cfi } : null) : page ? { page } : null;
    if (!lugar) return [];
    const nombre = nombreCorto(autor.nombre);
    return [
      {
        id,
        color: autor.color,
        ink: luminance(autor.color) > 0.18 ? '#131313' : '#F2F2F2',
        initial: autor.inicial,
        label: vivo ? nombre : textos.here(nombre),
        live: !!vivo,
        ...lugar,
      },
    ];
  });
}

/**
 * El aviso al ver por primera vez (desde que abrí el libro) a alguien en la pantalla: "Alcanzaste a Ana", o "Ana
 * está leyendo esta página" si la tiene abierta. Devuelve el texto (o null) y a quiénes ya se saludó.
 */
export function avisoAlAlcanzar(
  vistos: readonly string[],
  saludados: ReadonlySet<string>,
  items: readonly PresenciaEnMotor[],
  autores: ReadonlyMap<string, Autor>,
  textos: Pick<TextosDePresencia, 'caughtUp' | 'readingHere'>,
): { mensaje: string | null; saludados: Set<string> } {
  const nuevos = items.filter((it) => vistos.includes(it.id) && !saludados.has(it.id));
  const todos = new Set([...saludados, ...nuevos.map((it) => it.id)]);
  const primero = nuevos[0];
  if (!primero) return { mensaje: null, saludados: todos };
  const nombre = nombreCorto(autores.get(primero.id)?.nombre ?? '');
  return { mensaje: primero.live ? textos.readingHere(nombre) : textos.caughtUp(nombre), saludados: todos };
}
