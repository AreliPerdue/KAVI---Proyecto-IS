/**
 * En el navegador del teléfono, lo arrastrable no le quita el scroll a la pantalla: el navegador desplaza la página
 * (`pan-y`) y solo mientras de verdad se arrastra se cancela el desplazamiento.
 */
import { bloquearScrollWeb, TOQUE_WEB } from '@/components/lists/drag-guard';

it('deja desplazar la página y solo la frena mientras se arrastra', () => {
  expect(TOQUE_WEB).toBe('pan-y');
  const escuchas: ((e: { cancelable: boolean; preventDefault: () => void }) => void)[] = [];
  const addEventListener = jest.fn((_tipo: string, fn: (typeof escuchas)[number]) => escuchas.push(fn));
  Object.assign(globalThis, { document: { addEventListener } });
  try {
    const mover = () => {
      const e = { cancelable: true, preventDefault: jest.fn() };
      escuchas.forEach((fn) => fn(e));
      return e.preventDefault;
    };
    bloquearScrollWeb(true);
    expect(addEventListener).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: false });
    expect(mover()).toHaveBeenCalled();
    bloquearScrollWeb(false);
    expect(mover()).not.toHaveBeenCalled();
    // Un solo escucha aunque se arrastre muchas veces.
    bloquearScrollWeb(true);
    bloquearScrollWeb(false);
    expect(addEventListener).toHaveBeenCalledTimes(1);
  } finally {
    delete (globalThis as { document?: unknown }).document;
  }
});
