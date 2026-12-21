/**
 * Días festivos de México y EE. UU. (spec 04, RF-C22; T408). Se calculan para cualquier año, sin red: los fijos van
 * por fecha y los que se mueven, por regla (n-ésimo día de la semana del mes, o a partir de la Pascua).
 */

export type Pais = 'mx' | 'us';

/** Los que comparten los dos países van con la misma clave: así, con los dos prendidos, salen una sola vez. */
export type ClaveDeFestivo =
  | 'newYear'
  | 'constitution'
  | 'valentines'
  | 'flagDay'
  | 'benitoJuarez'
  | 'holyThursday'
  | 'goodFriday'
  | 'childrensDay'
  | 'laborDayMx'
  | 'mothersDayMx'
  | 'fathersDay'
  | 'independenceMx'
  | 'transferOfPower'
  | 'dayOfTheDead'
  | 'revolution'
  | 'guadalupe'
  | 'christmasEve'
  | 'christmas'
  | 'newYearsEve'
  | 'mlk'
  | 'presidents'
  | 'stPatricks'
  | 'easter'
  | 'mothersDayUs'
  | 'memorial'
  | 'juneteenth'
  | 'independenceUs'
  | 'laborDayUs'
  | 'columbus'
  | 'halloween'
  | 'veterans'
  | 'thanksgiving';

export type Festivo = { clave: ClaveDeFestivo; fecha: Date; paises: Pais[] };

/** El domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano). */
export function pascua(año: number): Date {
  const a = año % 19;
  const b = Math.floor(año / 100);
  const c = año % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(año, mes - 1, dia);
}

/** El n-ésimo `diaSemana` (0 = domingo) de un mes; `n = -1` es el último. */
export function enesimo(año: number, mes: number, diaSemana: number, n: number): Date {
  if (n === -1) {
    const ultimo = new Date(año, mes + 1, 0);
    return new Date(año, mes, ultimo.getDate() - ((ultimo.getDay() - diaSemana + 7) % 7));
  }
  const primero = new Date(año, mes, 1);
  return new Date(año, mes, 1 + ((diaSemana - primero.getDay() + 7) % 7) + 7 * (n - 1));
}

const dias = (fecha: Date, n: number) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + n);
const LUN = 1;
const JUE = 4;
const DOM = 0;

type Regla = { clave: ClaveDeFestivo; paises: Pais[]; fecha: (año: number) => Date | null };

const REGLAS: readonly Regla[] = [
  { clave: 'newYear', paises: ['mx', 'us'], fecha: (y) => new Date(y, 0, 1) },
  { clave: 'mlk', paises: ['us'], fecha: (y) => enesimo(y, 0, LUN, 3) },
  { clave: 'constitution', paises: ['mx'], fecha: (y) => enesimo(y, 1, LUN, 1) },
  { clave: 'valentines', paises: ['mx', 'us'], fecha: (y) => new Date(y, 1, 14) },
  { clave: 'presidents', paises: ['us'], fecha: (y) => enesimo(y, 1, LUN, 3) },
  { clave: 'flagDay', paises: ['mx'], fecha: (y) => new Date(y, 1, 24) },
  { clave: 'stPatricks', paises: ['us'], fecha: (y) => new Date(y, 2, 17) },
  { clave: 'benitoJuarez', paises: ['mx'], fecha: (y) => enesimo(y, 2, LUN, 3) },
  { clave: 'holyThursday', paises: ['mx'], fecha: (y) => dias(pascua(y), -3) },
  { clave: 'goodFriday', paises: ['mx'], fecha: (y) => dias(pascua(y), -2) },
  { clave: 'easter', paises: ['us'], fecha: (y) => pascua(y) },
  { clave: 'childrensDay', paises: ['mx'], fecha: (y) => new Date(y, 3, 30) },
  { clave: 'laborDayMx', paises: ['mx'], fecha: (y) => new Date(y, 4, 1) },
  { clave: 'mothersDayMx', paises: ['mx'], fecha: (y) => new Date(y, 4, 10) },
  { clave: 'mothersDayUs', paises: ['us'], fecha: (y) => enesimo(y, 4, DOM, 2) },
  { clave: 'memorial', paises: ['us'], fecha: (y) => enesimo(y, 4, LUN, -1) },
  { clave: 'fathersDay', paises: ['mx', 'us'], fecha: (y) => enesimo(y, 5, DOM, 3) },
  { clave: 'juneteenth', paises: ['us'], fecha: (y) => new Date(y, 5, 19) },
  { clave: 'independenceUs', paises: ['us'], fecha: (y) => new Date(y, 6, 4) },
  { clave: 'laborDayUs', paises: ['us'], fecha: (y) => enesimo(y, 8, LUN, 1) },
  { clave: 'independenceMx', paises: ['mx'], fecha: (y) => new Date(y, 8, 16) },
  // La toma de posesión presidencial es día de descanso obligatorio cada seis años (LFT, art. 74): 2024, 2030…
  { clave: 'transferOfPower', paises: ['mx'], fecha: (y) => (y >= 2024 && (y - 2024) % 6 === 0 ? new Date(y, 9, 1) : null) },
  { clave: 'columbus', paises: ['us'], fecha: (y) => enesimo(y, 9, LUN, 2) },
  { clave: 'halloween', paises: ['us'], fecha: (y) => new Date(y, 9, 31) },
  { clave: 'dayOfTheDead', paises: ['mx'], fecha: (y) => new Date(y, 10, 2) },
  { clave: 'veterans', paises: ['us'], fecha: (y) => new Date(y, 10, 11) },
  { clave: 'revolution', paises: ['mx'], fecha: (y) => enesimo(y, 10, LUN, 3) },
  { clave: 'thanksgiving', paises: ['us'], fecha: (y) => enesimo(y, 10, JUE, 4) },
  { clave: 'guadalupe', paises: ['mx'], fecha: (y) => new Date(y, 11, 12) },
  { clave: 'christmasEve', paises: ['mx', 'us'], fecha: (y) => new Date(y, 11, 24) },
  { clave: 'christmas', paises: ['mx', 'us'], fecha: (y) => new Date(y, 11, 25) },
  { clave: 'newYearsEve', paises: ['mx', 'us'], fecha: (y) => new Date(y, 11, 31) },
];

/**
 * Los festivos de los países prendidos que caen en [desde, hasta). Un festivo que comparten los dos países sale una
 * vez, con los dos en `paises`; uno de un país apagado no sale.
 */
export function festivosEntre(desde: Date, hasta: Date, prendidos: readonly Pais[]): Festivo[] {
  if (!prendidos.length) return [];
  const inicio = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate()).getTime();
  const fin = hasta.getTime();
  const salida: Festivo[] = [];
  for (let año = desde.getFullYear(); año <= hasta.getFullYear(); año++) {
    for (const r of REGLAS) {
      const paises = r.paises.filter((p) => prendidos.includes(p));
      if (!paises.length) continue;
      const fecha = r.fecha(año);
      if (!fecha || fecha.getTime() < inicio || fecha.getTime() >= fin) continue;
      salida.push({ clave: r.clave, fecha, paises });
    }
  }
  return salida.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}
