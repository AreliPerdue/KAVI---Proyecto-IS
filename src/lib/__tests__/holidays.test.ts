/** Días festivos de México y EE. UU. (spec 04, RF-C22; T408): fechas fijas, movibles y Pascua. */
import { enesimo, festivosEntre, pascua } from '@/lib/holidays';

const dia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const delAño = (año: number, paises: ('mx' | 'us')[]) => festivosEntre(new Date(año, 0, 1), new Date(año + 1, 0, 1), paises);
const fechaDe = (año: number, paises: ('mx' | 'us')[], clave: string) => {
  const f = delAño(año, paises).find((x) => x.clave === clave);
  return f ? dia(f.fecha) : null;
};

it('Pascua cae donde dicen los calendarios', () => {
  expect(dia(pascua(2025))).toBe('2025-04-20');
  expect(dia(pascua(2026))).toBe('2026-04-05');
  expect(dia(pascua(2027))).toBe('2027-03-28');
  expect(dia(pascua(2030))).toBe('2030-04-21');
});

it('el n-ésimo día de la semana y el último', () => {
  expect(dia(enesimo(2027, 1, 1, 1))).toBe('2027-02-01'); // 1.er lunes de febrero
  expect(dia(enesimo(2026, 4, 1, -1))).toBe('2026-05-25'); // último lunes de mayo
});

it('México: los movibles de 2026 y 2027', () => {
  expect(fechaDe(2027, ['mx'], 'constitution')).toBe('2027-02-01');
  expect(fechaDe(2026, ['mx'], 'constitution')).toBe('2026-02-02');
  expect(fechaDe(2027, ['mx'], 'benitoJuarez')).toBe('2027-03-15');
  expect(fechaDe(2026, ['mx'], 'revolution')).toBe('2026-11-16');
  expect(fechaDe(2026, ['mx'], 'goodFriday')).toBe('2026-04-03');
  expect(fechaDe(2026, ['mx'], 'holyThursday')).toBe('2026-04-02');
  expect(fechaDe(2026, ['mx'], 'fathersDay')).toBe('2026-06-21');
});

it('México: la transmisión del Poder Ejecutivo solo cada seis años', () => {
  expect(fechaDe(2030, ['mx'], 'transferOfPower')).toBe('2030-10-01');
  expect(fechaDe(2026, ['mx'], 'transferOfPower')).toBeNull();
});

it('EE. UU.: los movibles de 2026 y 2027', () => {
  expect(fechaDe(2027, ['us'], 'mlk')).toBe('2027-01-18');
  expect(fechaDe(2027, ['us'], 'presidents')).toBe('2027-02-15');
  expect(fechaDe(2026, ['us'], 'mothersDayUs')).toBe('2026-05-10');
  expect(fechaDe(2026, ['us'], 'memorial')).toBe('2026-05-25');
  expect(fechaDe(2026, ['us'], 'laborDayUs')).toBe('2026-09-07');
  expect(fechaDe(2026, ['us'], 'columbus')).toBe('2026-10-12');
  expect(fechaDe(2026, ['us'], 'thanksgiving')).toBe('2026-11-26');
  expect(fechaDe(2026, ['us'], 'easter')).toBe('2026-04-05');
});

it('un país apagado no sale, y lo compartido sale una vez con los dos', () => {
  expect(fechaDe(2026, ['mx'], 'thanksgiving')).toBeNull();
  expect(fechaDe(2026, ['us'], 'independenceMx')).toBeNull();
  const navidad = delAño(2026, ['mx', 'us']).filter((f) => f.clave === 'christmas');
  expect(navidad).toHaveLength(1);
  expect(navidad[0].paises).toEqual(['mx', 'us']);
  expect(festivosEntre(new Date(2026, 0, 1), new Date(2027, 0, 1), [])).toEqual([]);
});

it('solo los del rango pedido, también si cruza de año', () => {
  const claves = festivosEntre(new Date(2026, 11, 20), new Date(2027, 0, 5), ['mx']).map((f) => `${f.clave} ${dia(f.fecha)}`);
  expect(claves).toEqual(['christmasEve 2026-12-24', 'christmas 2026-12-25', 'newYearsEve 2026-12-31', 'newYear 2027-01-01']);
});
