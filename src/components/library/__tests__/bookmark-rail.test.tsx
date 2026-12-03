/** El canto del libro (spec 13c, RF-BH15; T290, T360, T396, T397): tocar salta; con mouse, la palabra y la página al pasar encima. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BookmarkRail, PASO_DEL_CANTO, repartirEnCanto } from '@/components/library/bookmark-rail';
import { es } from '@/i18n/es';

const A = es.library.annotations;
const pestanas = [
  { id: 's1', lugar: 0.2, color: '#F1D35D', palabra: 'Capítulo 3', donde: 'p. 40' },
  { id: 's2', lugar: 0.7, color: '#E24947', palabra: '', donde: 'p. 120' },
];

it('tocar una pestaña lleva a su separador', async () => {
  const onIr = jest.fn();
  await render(<BookmarkRail pestanas={pestanas} arriba={0} abajo={0} onIr={onIr} />);
  await fireEvent.press(screen.getByRole('button', { name: A.bookmarkGoTo('Capítulo 3', 'p. 40') }));
  expect(onIr).toHaveBeenCalledWith('s1');
});

// La etiqueta es solo para la vista: el lector de pantalla ya lee la palabra en el botón.
const oculto = { includeHiddenElements: true };

it('al pasar el mouse muestra la palabra y la página; al salir se va', async () => {
  await render(<BookmarkRail pestanas={pestanas} arriba={0} abajo={0} onIr={jest.fn()} />);
  const pestana = screen.getByRole('button', { name: A.bookmarkGoTo('Capítulo 3', 'p. 40') });
  expect(screen.queryByText(A.bookmarkHover('Capítulo 3', 'p. 40'), oculto)).toBeNull();
  await fireEvent(pestana, 'hoverIn');
  expect(screen.getByText('Capítulo 3 · p. 40', oculto)).toBeTruthy();
  await fireEvent(pestana, 'hoverOut');
  expect(screen.queryByText('Capítulo 3 · p. 40', oculto)).toBeNull();
  // Sin palabra, dice que es un separador.
  await fireEvent(screen.getByRole('button', { name: A.bookmarkGoTo('', 'p. 120') }), 'hoverIn');
  expect(screen.getByText('Separador · p. 120', oculto)).toBeTruthy();
});

it('deja media pestaña de margen arriba y abajo: la del principio no se mete bajo la barra (T396)', async () => {
  await render(<BookmarkRail pestanas={pestanas} arriba={48} abajo={120} onIr={jest.fn()} />);
  const canto = StyleSheet.flatten(screen.getByLabelText(A.bookmarkRail).props.style);
  // La pestaña (36 px para el dedo) se centra en su lugar: con 18 px de más, la del 0 % empieza debajo de la barra.
  expect(canto.top).toBe(48 + 8 + 18);
  expect(canto.bottom).toBe(120 + 8 + 18);
});

describe('separadores cercanos no se enciman en el canto (T397)', () => {
  it('a la altura de su lugar si caben', () => {
    expect(repartirEnCanto([0.2, 0.7], 500)).toEqual([100, 350]);
  });

  it('dos casi en el mismo lugar se reparten hacia abajo, en su orden', () => {
    // Las páginas 5 y 7 de 348: en el canto quedaban a 3 px una de otra.
    const [b, a] = repartirEnCanto([7 / 348, 5 / 348], 600);
    expect(b - a).toBe(PASO_DEL_CANTO);
    expect(a).toBeCloseTo((5 / 348) * 600);
  });

  it('al final del libro se reparten hacia arriba, sin salirse del canto', () => {
    const ys = repartirEnCanto([1, 0.99, 1], 300);
    expect(Math.max(...ys)).toBe(300);
    const orden = [...ys].sort((x, y) => x - y);
    expect(orden[1] - orden[0]).toBeGreaterThanOrEqual(PASO_DEL_CANTO);
    expect(orden[2] - orden[1]).toBeGreaterThanOrEqual(PASO_DEL_CANTO);
  });

  it('ya medido el canto, cada pestaña va en px y separada de la otra', async () => {
    const cerca = [
      { id: 'a', lugar: 0.014, color: '#E24947', palabra: 'Uno', donde: 'p. 5' },
      { id: 'b', lugar: 0.02, color: '#4A90E2', palabra: 'Plot', donde: 'p. 7' },
    ];
    await render(<BookmarkRail pestanas={cerca} arriba={0} abajo={0} onIr={jest.fn()} />);
    await fireEvent(screen.getByLabelText(A.bookmarkRail), 'layout', { nativeEvent: { layout: { width: 28, height: 600, x: 0, y: 0 } } });
    const top = (n: string) => StyleSheet.flatten(screen.getByRole('button', { name: A.bookmarkGoTo(n, n === 'Uno' ? 'p. 5' : 'p. 7') }).props.style).top as number;
    expect(top('Plot') - top('Uno')).toBe(PASO_DEL_CANTO);
  });
});
