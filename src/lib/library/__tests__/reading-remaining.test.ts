/** Cuánto falta del capítulo y del libro (spec 13g, RF-BX8; T324). */
import { faltaDelCapitulo, faltaDelLibro } from '@/lib/library/reading-remaining';

const indice = [
  { label: 'Prólogo', page: 1, depth: 0 },
  { label: 'Uno', page: 8, depth: 0 },
  { label: 'Dos', page: 20, depth: 0 },
];

it('en PDF, las páginas hasta el siguiente capítulo contando la de ahora; en el último, hasta el final', () => {
  expect(faltaDelCapitulo({ pagina: 5, total: 30, indice })).toEqual({ paginas: 3 });
  expect(faltaDelCapitulo({ pagina: 19, total: 30, indice })).toEqual({ paginas: 1 });
  expect(faltaDelCapitulo({ pagina: 25, total: 30, indice })).toEqual({ paginas: 6 });
  // Sin índice no se sabe dónde acaba el capítulo.
  expect(faltaDelCapitulo({ pagina: 5, total: 30, indice: [] })).toBeNull();
});

it('en un libro que se reacomoda, los minutos que estima foliate', () => {
  expect(faltaDelCapitulo({ indice: [], minutosDelCapitulo: 4.2 })).toEqual({ minutos: 5 });
});

it('el libro: con tu ritmo cuando ya hay con qué medirlo; si no, el estimado de foliate; terminado, nada', () => {
  // 30 min leídos y 25 % avanzado: faltan 90 min.
  expect(faltaDelLibro({ fraccion: 0.25, segundosLeidos: 1800 })).toBe(5400);
  // Poco leído: el de foliate.
  expect(faltaDelLibro({ fraccion: 0.25, segundosLeidos: 120, minutosDelLibro: 200 })).toBe(12000);
  expect(faltaDelLibro({ fraccion: 0.01, segundosLeidos: 3000 })).toBeNull();
  expect(faltaDelLibro({ fraccion: 1, segundosLeidos: 9000 })).toBeNull();
});
