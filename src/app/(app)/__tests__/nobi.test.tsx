/**
 * "Personalizar a Nobi" (spec 03 RF-A15; T410). Lo que importa: las opciones se ven por nombre (nunca hex), cambiar el
 * cuerpo arrastra ojos y boca, después se pueden mezclar, y lo que se guarda es `nobi2:<cuerpo>.<ojos>.<boca>`.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { es } from '@/i18n/es';
import { usePreferencesStore } from '@/store/preferences-store';

const mockUpdate = { mutate: jest.fn(), isPending: false };
const mockSnackbar = jest.fn();
let mockPerfil: { data?: { avatar_url: string | null } };

jest.mock('@/hooks/use-profile', () => ({
  useMyProfile: () => mockPerfil,
  useUpdateMyProfile: () => mockUpdate,
}));
jest.mock('@/providers', () => ({ useSnackbar: () => mockSnackbar }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const Pantalla = require('@/app/(app)/nobi').default as () => React.ReactElement;
const h = es.profile.nobiHub;
const opcion = (parte: string, nombre: string) => screen.getByLabelText(h.optionA11y(parte, nombre));
const guardar = () => screen.getByText(h.save);

beforeEach(() => {
  mockUpdate.mutate.mockReset();
  mockSnackbar.mockReset();
  mockPerfil = { data: { avatar_url: null } };
  usePreferencesStore.setState({ boutiqueScheme: null });
});

describe('Personalizar a Nobi', () => {
  it('la boutique sigue el tema de la app hasta que se elige claro u oscuro, y se recuerda (RF-A15)', async () => {
    const appearance = usePreferencesStore.getState().appearance;
    await render(<Pantalla />);
    const claro = screen.getByRole('radio', { name: h.sceneA11y(h.sceneLight) });
    const oscuro = screen.getByRole('radio', { name: h.sceneA11y(h.sceneDark) });
    // Sin elegir, una de las dos está marcada: la del tema de la app.
    expect([claro, oscuro].filter((b) => b.props.accessibilityState.selected)).toHaveLength(1);
    await fireEvent.press(claro);
    expect(usePreferencesStore.getState().boutiqueScheme).toBe('light');
    expect(screen.getByRole('radio', { name: h.sceneA11y(h.sceneLight) }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: h.sceneA11y(h.sceneDark) }));
    expect(usePreferencesStore.getState().boutiqueScheme).toBe('dark');
    expect(screen.getByRole('radio', { name: h.sceneA11y(h.sceneDark) }).props.accessibilityState.selected).toBe(true);
    // El tema del resto de la app no cambia.
    expect(usePreferencesStore.getState().appearance).toBe(appearance);
  });

  it('muestra el título, las partes y las opciones por nombre', async () => {
    await render(<Pantalla />);
    expect(screen.getByText(h.title)).toBeTruthy();
    for (const parte of Object.values(h.parts)) expect(screen.getAllByText(parte).length).toBeGreaterThan(0);
    expect(opcion(h.parts.cuerpo, 'Wave')).toBeTruthy();
    expect(screen.queryByText(/#[0-9A-F]{6}/i)).toBeNull();
  });

  it('sin Nobi abre con Wave elegido', async () => {
    await render(<Pantalla />);
    expect(opcion(h.parts.cuerpo, 'Wave').props.accessibilityState.selected).toBe(true);
  });

  it('con un Nobi de antes abre con su paleta más parecida', async () => {
    mockPerfil = { data: { avatar_url: 'nobi:deep_red' } };
    await render(<Pantalla />);
    expect(opcion(h.parts.cuerpo, 'Cherry Wine').props.accessibilityState.selected).toBe(true);
  });

  it('al cambiar el cuerpo, ojos y boca lo siguen; luego se mezclan y se guarda', async () => {
    await render(<Pantalla />);
    await fireEvent.press(opcion(h.parts.cuerpo, 'Coquette'));
    await fireEvent.press(screen.getByRole('tab', { name: h.parts.ojos }));
    expect(opcion(h.parts.ojos, 'Coquette').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(opcion(h.parts.ojos, 'Woodland'));
    await fireEvent.press(guardar());
    expect(mockUpdate.mutate).toHaveBeenCalledWith({ avatar_url: 'nobi2:coquette.woodland.coquette' }, expect.anything());
    mockUpdate.mutate.mock.calls[0][1].onSuccess();
    expect(mockSnackbar).toHaveBeenCalledWith({ message: h.saved });
  });

  it('Guardar se apaga si no hay cambios, y Deshacer regresa a lo guardado', async () => {
    mockPerfil = { data: { avatar_url: 'nobi2:wave.wave.wave' } };
    await render(<Pantalla />);
    await fireEvent.press(guardar());
    expect(mockUpdate.mutate).not.toHaveBeenCalled();
    await fireEvent.press(opcion(h.parts.cuerpo, 'Olive'));
    await fireEvent.press(screen.getByLabelText(h.reset));
    expect(opcion(h.parts.cuerpo, 'Wave').props.accessibilityState.selected).toBe(true);
  });

  it('Sombreros y Fondo se ven apagados hasta que existan', async () => {
    await render(<Pantalla />);
    await fireEvent.press(screen.getByRole('tab', { name: h.parts.sombreros }));
    expect(screen.getByLabelText(h.soon).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(h.none)).toBeTruthy();
  });

  it('Aleatorio arma otro Nobi', async () => {
    const azar = jest.spyOn(Math, 'random').mockReturnValue(0);
    await render(<Pantalla />);
    await fireEvent.press(screen.getByText(h.random));
    expect(opcion(h.parts.cuerpo, 'Void').props.accessibilityState.selected).toBe(true);
    azar.mockRestore();
  });
});
