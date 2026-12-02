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
  for (const nombre of ['Física', 'Emocional', 'Social', 'Intelectual', 'Espiritual', 'Financiera', 'Ocupacional']) expect(screen.getByText(nombre)).toBeTruthy();
});
