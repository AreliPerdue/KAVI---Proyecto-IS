/** Colores para daltonismo: tipo, intensidad y vista previa (spec 05, RF-T12 – RF-T13; T387). */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ColorVisionSettings } from '@/components/color-vision/color-vision-settings';
import { es } from '@/i18n/es';
import { AJUSTE_POR_OMISION, type AjusteDeVision } from '@/lib/color-vision-pref';

let mockAjuste: AjusteDeVision = { ...AJUSTE_POR_OMISION };
const mockGuardar = jest.fn();
jest.mock('@/hooks/use-color-vision', () => ({
  useColorVision: () => mockAjuste,
  useSaveColorVision: () => ({ mutate: (a: AjusteDeVision) => mockGuardar(a) }),
}));

const V = es.profile.colorVision;

beforeEach(() => mockGuardar.mockClear());

it('apagado solo muestra el interruptor; encenderlo lo guarda', async () => {
  mockAjuste = { ...AJUSTE_POR_OMISION };
  await render(<ColorVisionSettings />);
  expect(screen.queryByText(V.type)).toBeNull();
  await fireEvent(screen.getByRole('switch', { name: V.on }), 'valueChange', true);
  expect(mockGuardar).toHaveBeenCalledWith(expect.objectContaining({ activo: true }));
});

it('elegir el tipo lo guarda y empieza de cero sus ajustes; la intensidad no va en "No sé" ni en monocromía', async () => {
  mockAjuste = { ...AJUSTE_POR_OMISION, activo: true, parecidos: [['#AA3377', '#4477AA']], propios: { fisica: '#123456' } };
  const { rerender } = await render(<ColorVisionSettings />);
  expect(screen.queryByText(V.intensity)).toBeNull();
  expect(screen.getByRole('radio', { name: `${V.types.unknown.title}. ${V.types.unknown.hint}` })).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: `${V.types.deutan.title}. ${V.types.deutan.hint}` }));
  expect(mockGuardar).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'deutan', parecidos: [], propios: {} }));
  mockAjuste = { ...mockAjuste, tipo: 'deutan' };
  await rerender(<ColorVisionSettings />);
  await fireEvent.press(screen.getByRole('tab', { name: V.intensities.strong }));
  expect(mockGuardar).toHaveBeenLastCalledWith(expect.objectContaining({ intensidad: 'strong' }));
  mockAjuste = { ...mockAjuste, tipo: 'mono' };
  await rerender(<ColorVisionSettings />);
  expect(screen.queryByText(V.intensity)).toBeNull();
});

it('la vista previa muestra las 7 dimensiones', async () => {
  mockAjuste = { ...AJUSTE_POR_OMISION, activo: true };
  await render(<ColorVisionSettings />);
  // En la vista previa y en "Elegir cada color".
  for (const nombre of ['Física', 'Emocional', 'Social', 'Intelectual', 'Espiritual', 'Financiera', 'Ocupacional']) expect(screen.getAllByText(nombre)).toHaveLength(2);
});

it('separar por claridad, elegir un color a mano (de los que mejor se distinguen) y restablecer (T389)', async () => {
  mockAjuste = { ...AJUSTE_POR_OMISION, activo: true, tipo: 'deutan', intensidad: 'strong' };
  const { rerender } = await render(<ColorVisionSettings />);
  await fireEvent.press(screen.getByRole('tab', { name: V.lightnessLevels[2] }));
  expect(mockGuardar).toHaveBeenLastCalledWith(expect.objectContaining({ claridad: 2 }));
  // La fila de "Elegir cada color" (la última con su nombre).
  await fireEvent.press(screen.getAllByText('Física').at(-1) as never);
  expect(screen.getByText(V.manualTitle('Física'))).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(V.manualHex), '#123456');
  await fireEvent.press(screen.getByRole('button', { name: V.manualUseHex }));
  expect(mockGuardar).toHaveBeenLastCalledWith(expect.objectContaining({ propios: { fisica: '#123456' } }));
  mockAjuste = { ...mockAjuste, propios: { fisica: '#123456' } };
  await rerender(<ColorVisionSettings />);
  expect(screen.getByText(V.manualChosen)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: V.reset }));
  expect(mockGuardar).toHaveBeenLastCalledWith(expect.objectContaining({ claridad: 0, parecidos: [], propios: {} }));
});

it('las texturas (T390): encenderlas lo guarda y la vista previa las muestra', async () => {
  mockAjuste = { ...AJUSTE_POR_OMISION, activo: true };
  const { rerender } = await render(<ColorVisionSettings />);
  expect(screen.queryByTestId('textura-fisica', { includeHiddenElements: true })).toBeNull();
  await fireEvent(screen.getByRole('switch', { name: V.textures }), 'valueChange', true);
  expect(mockGuardar).toHaveBeenLastCalledWith(expect.objectContaining({ texturas: true }));
  mockAjuste = { ...mockAjuste, texturas: true };
  await rerender(<ColorVisionSettings />);
  expect(screen.getByTestId('textura-fisica', { includeHiddenElements: true })).toBeTruthy();
});
