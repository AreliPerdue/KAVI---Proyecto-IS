/** Prueba rápida "¿Los distingues?" (spec 05, RF-T14; T388). */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ColorVisionTest, PARES_DE_LA_PRUEBA } from '@/components/color-vision/color-vision-test';
import { es } from '@/i18n/es';
import { AJUSTE_POR_OMISION } from '@/lib/color-vision-pref';
import { elegirPaleta, paresMasParecidos } from '@/lib/color-vision-sim';

const V = es.profile.colorVision;
const ajuste = { ...AJUSTE_POR_OMISION, activo: true, tipo: 'deutan' as const, intensidad: 'moderate' as const };
const paleta = elegirPaleta({ tipo: 'deutan', severidad: 0.7 });

it('empieza por el par más parecido; "Se ven iguales" lo manda a separar', async () => {
  const onParecidos = jest.fn();
  await render(<ColorVisionTest ajuste={ajuste} paleta={paleta} onParecidos={onParecidos} />);
  await fireEvent.press(screen.getByRole('button', { name: V.testStart }));
  expect(screen.getByText(V.testProgress(1, PARES_DE_LA_PRUEBA))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: V.testSame }));
  const [[a, b]] = paresMasParecidos(paleta, 'deutan', 0.7);
  expect(onParecidos).toHaveBeenCalledWith([paleta[a], paleta[b]]);
});

it('"Se distinguen" pasa al siguiente; al terminar lo dice y se puede repetir', async () => {
  await render(<ColorVisionTest ajuste={ajuste} paleta={paleta} onParecidos={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: V.testStart }));
  for (let i = 0; i < PARES_DE_LA_PRUEBA; i++) await fireEvent.press(screen.getByRole('button', { name: V.testDifferent }));
  expect(screen.getByText(V.testDone)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: V.testAgain }));
  expect(screen.getByText(V.testProgress(1, PARES_DE_LA_PRUEBA))).toBeTruthy();
});
