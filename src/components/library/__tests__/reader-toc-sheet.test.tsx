/** El índice del libro (spec 13g, RF-BX7; T323). */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { entradaActual, ReaderTocSheet } from '@/components/library/reader-toc-sheet';
import { es } from '@/i18n/es';

const R = es.library.reader;

it('en EPUB va por el capítulo; en PDF, la última entrada que empieza antes de la página', () => {
  const epub = [{ label: 'Uno', href: 'a.xhtml', depth: 0 }, { label: 'Dos', href: 'b.xhtml', depth: 0 }];
  expect(entradaActual(epub, 'b.xhtml', undefined)).toBe(1);
  expect(entradaActual(epub, 'zzz', undefined)).toBe(-1);
  const pdf = [{ label: 'Prólogo', page: 1, depth: 0 }, { label: 'Uno', page: 5, depth: 0 }, { label: 'Uno.1', page: 7, depth: 1 }, { label: 'Dos', page: 20, depth: 0 }];
  expect(entradaActual(pdf, undefined, 9)).toBe(2);
  expect(entradaActual(pdf, undefined, 4)).toBe(0);
  expect(entradaActual(pdf, undefined, undefined)).toBe(-1);
});

it('marca el capítulo de ahora, lleva al que se toque y sin índice lo dice', async () => {
  const onIr = jest.fn();
  const items = [{ label: 'Capítulo 1', href: 'c1', depth: 0 }, { label: 'Capítulo 2', href: 'c2', depth: 0 }, { label: 'Una sección', page: 3, depth: 1 }];
  const { rerender } = await render(<ReaderTocSheet visible items={items} actual={1} onClose={jest.fn()} onIr={onIr} />);
  expect(screen.getByRole('button', { name: R.tocCurrent('Capítulo 2') })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'Capítulo 1' }));
  expect(onIr).toHaveBeenCalledWith(items[0]);
  expect(screen.getByText('3')).toBeTruthy();
  await rerender(<ReaderTocSheet visible items={[]} actual={-1} onClose={jest.fn()} onIr={onIr} />);
  expect(screen.getByText(R.tocEmpty)).toBeTruthy();
});
