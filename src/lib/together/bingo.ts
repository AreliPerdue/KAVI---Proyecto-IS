import { ACTIVIDADES_SEGURAS } from '@/constants/together-activities';
import type { BingoBoard, BingoSize, BingoWin, ChallengeWithPeople } from '@/types/domain';

/**
 * Bingo de Fitness Together (spec 14, RF-TG17 – RF-TG19). Todo se calcula de las casillas: quién ganó y cuándo no se
 * guarda, sale de las horas de las marcas.
 */

/** La casilla libre de un tablero impar, o -1 si es par. */
export function casillaLibre(lado: BingoSize): number {
  return lado % 2 === 1 ? (lado * lado - 1) / 2 : -1;
}

/**
 * Un tablero al azar con actividades distintas de la lista segura (RF-TG22); en tableros impares el centro es libre
 * (`null`). `azar` se puede fijar para probar.
 */
export function tableroAlAzar(lado: BingoSize, azar: () => number = Math.random): (string | null)[] {
  const ids = ACTIVIDADES_SEGURAS.map((a) => a.id as string);
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const libre = casillaLibre(lado);
  const casillas: (string | null)[] = [];
  let k = 0;
  for (let p = 0; p < lado * lado; p += 1) casillas.push(p === libre ? null : ids[k++]);
  return casillas;
}

/** Los grupos de casillas que ganan con esa condición: cualquiera de ellos completo es Bingo. */
export function gruposGanadores(lado: BingoSize, regla: BingoWin): number[][] {
  const idx = (f: number, c: number) => f * lado + c;
  const rango = [...Array(lado).keys()];
  switch (regla) {
    case 'line':
      return [...rango.map((f) => rango.map((c) => idx(f, c))), ...rango.map((c) => rango.map((f) => idx(f, c)))];
    case 'diagonal':
      return [rango.map((i) => idx(i, i)), rango.map((i) => idx(i, lado - 1 - i))];
    case 'corners':
      return [[idx(0, 0), idx(0, lado - 1), idx(lado - 1, 0), idx(lado - 1, lado - 1)]];
    case 'full':
      return [[...Array(lado * lado).keys()]];
  }
}

/** Posiciones marcadas: con check-in, o la libre. */
export function marcadas(tablero: BingoBoard): Set<number> {
  return new Set(tablero.squares.filter((q) => q.activity_id === null || q.checkin_id !== null).map((q) => q.position));
}

export type EstadoBingo = {
  /** Casillas marcadas, sin contar la libre. */
  hechas: number;
  /** Casillas con actividad. */
  total: number;
  /** Lo mínimo que falta para ganar; 0 es Bingo. */
  faltan: number;
  /** Cuándo se completó (la marca que cerró el primer grupo), o `null`. */
  completoEn: string | null;
};

export function estadoBingo(tablero: BingoBoard, lado: BingoSize, regla: BingoWin): EstadoBingo {
  const grupos = gruposGanadores(lado, regla);
  const hechasYa = marcadas(tablero);
  const faltan = Math.min(...grupos.map((g) => g.filter((p) => !hechasYa.has(p)).length));
  const conActividad = tablero.squares.filter((q) => q.activity_id !== null);

  // Se repasan las marcas en orden: la que deja completo un grupo es el momento del Bingo.
  let completoEn: string | null = null;
  if (faltan === 0) {
    const libres = tablero.squares.filter((q) => q.activity_id === null).map((q) => q.position);
    const hasta = new Set(libres);
    const enOrden = conActividad.filter((q) => q.checkin_id && q.marked_at).sort((a, b) => (a.marked_at as string).localeCompare(b.marked_at as string));
    for (const q of enOrden) {
      hasta.add(q.position);
      if (grupos.some((g) => g.every((p) => hasta.has(p)))) {
        completoEn = q.marked_at;
        break;
      }
    }
  }
  return { hechas: conActividad.filter((q) => q.checkin_id !== null).length, total: conActividad.length, faltan, completoEn };
}

/** El tablero que me toca ver primero: el compartido, o el mío. */
export function miTablero(reto: ChallengeWithPeople, tableros: readonly BingoBoard[], yo: string): BingoBoard | null {
  const delReto = tableros.filter((t) => t.challenge_id === reto.id);
  return (reto.bingo_shared ? delReto.find((t) => t.owner_id === null) : delReto.find((t) => t.owner_id === yo)) ?? null;
}

/**
 * En VS gana quien completa primero (RF-TG19). Solo con tableros de cada quien; con uno compartido juegan juntos.
 * Devuelve quién ganó y cuándo, o `null` si nadie ha completado.
 */
export function ganadorVs(reto: ChallengeWithPeople, tableros: readonly BingoBoard[]): { user_id: string; en: string } | null {
  if (!reto.vs || reto.bingo_shared || !reto.bingo_size || !reto.bingo_win) return null;
  const lado = reto.bingo_size;
  const regla = reto.bingo_win;
  const completos = tableros
    .filter((t) => t.challenge_id === reto.id && t.owner_id)
    .map((t) => ({ user_id: t.owner_id as string, en: estadoBingo(t, lado, regla).completoEn }))
    .filter((x): x is { user_id: string; en: string } => x.en !== null)
    .sort((a, b) => a.en.localeCompare(b.en));
  return completos[0] ?? null;
}
