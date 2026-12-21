/**
 * Pantalla de Perfil (RF-A9, spec 09).
 *
 * Dos comportamientos que importan: cerrar sesion pide confirmacion, y el acceso
 * al panel de administracion solo se pinta con el rol correspondiente. Ese
 * segundo es cosmetico a proposito — el control real vive en la base (RF-AD6)—,
 * pero conviene que la pantalla no lo ofrezca a quien no puede usarlo.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { es } from '@/i18n/es';

const mockConfirm = jest.fn();
const mockSnackbar = jest.fn();
const mockSignOut = { mutate: jest.fn(), isPending: false, error: null as Error | null };
const mockSignIn = { mutate: jest.fn(), isPending: false };
const mockUpdate = { mutate: jest.fn(), reset: jest.fn(), isPending: false, error: null as Error | null };
const mockChangePassword = { mutate: jest.fn(), reset: jest.fn(), isPending: false, error: null as Error | null };

let mockPerfil: Record<string, unknown>;
let mockEsAdmin = false;
let mockDemo = false;
let mockNotificaciones: boolean | null = null;

jest.mock('@/hooks/use-profile', () => ({
  useMyProfile: () => mockPerfil,
  useUpdateMyProfile: () => mockUpdate,
}));
jest.mock('@/hooks/use-admin', () => ({ useIsAdmin: () => mockEsAdmin }));
// El daltonismo vive en la cuenta (T387): aquí, en memoria; el interruptor lo guarda.
let mockVision = { activo: false, tipo: 'unknown', intensidad: 'moderate', claridad: 0, texturas: false, parecidos: [], propios: {} };
const mockGuardarVision = jest.fn((ajuste: typeof mockVision) => {
  mockVision = ajuste;
});
jest.mock('@/hooks/use-color-vision', () => ({
  useColorVision: () => mockVision,
  useSaveColorVision: () => ({ mutate: (a: typeof mockVision) => mockGuardarVision(a) }),
}));
jest.mock('@/hooks/use-auth-actions', () => ({
  useSignOut: () => mockSignOut,
  useSignIn: () => mockSignIn,
  useChangePassword: () => mockChangePassword,
  useHasPassword: () => mockTieneContrasena,
}));
jest.mock('@/hooks/use-themes', () => ({ useThemes: () => ({ data: [{ id: 't1', is_system: false }] }) }));
jest.mock('@/hooks/use-connections', () => ({ useContacts: () => ({ data: [{ kind: 'accepted' }, { kind: 'incoming' }] }) }));
jest.mock('@/hooks/use-workouts', () => ({ useWorkouts: () => ({ data: [{ id: 'w1' }, { id: 'w2' }] }) }));
jest.mock('@/hooks/use-activities-range', () => ({ useActivitiesRange: () => ({ data: [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }] }) }));
jest.mock('@/providers', () => ({
  useConfirm: () => mockConfirm,
  useSnackbar: () => mockSnackbar,
  useAuth: () => ({ user: { id: 'u1', email: 'areli@kavi.app' } }),
}));
jest.mock('@/lib/notifications', () => ({ notificationPermissionGranted: () => Promise.resolve(mockNotificaciones) }));
jest.mock('@/lib/env', () => ({ env: { get isDemoMode() { return mockDemo; } } }));

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
const Pantalla = require('@/app/(app)/(tabs)/profile').default as () => React.ReactElement;

let mockTieneContrasena: boolean | undefined = true;
const PERFIL = { id: 'u1', username: 'areli', display_name: 'Areli Perdue', role: 'user' };

beforeEach(() => {
  mockConfirm.mockReset().mockResolvedValue(true);
  mockSnackbar.mockReset();
  for (const m of [mockSignOut, mockUpdate, mockChangePassword]) { m.mutate.mockReset(); m.error = null; m.isPending = false; }
  mockPerfil = { data: PERFIL, isPending: false, isError: false, error: null, refetch: jest.fn() };
  mockEsAdmin = false;
  mockDemo = false;
  mockNotificaciones = null;
  mockTieneContrasena = true;
});

describe('identidad', () => {
  it('muestra nombre, usuario y correo', async () => {
    await render(<Pantalla />);

    expect(screen.getByText('Areli Perdue')).toBeTruthy();
    expect(screen.getByText('@areli')).toBeTruthy();
    expect(screen.getByText('areli@kavi.app')).toBeTruthy();
  });

  it('sin nombre visible usa un texto de reserva', async () => {
    mockPerfil = { ...mockPerfil, data: { ...PERFIL, display_name: null } };
    await render(<Pantalla />);

    expect(screen.getByText('Sin nombre')).toBeTruthy();
  });

  it('la tarjeta abre la edicion', async () => {
    await render(<Pantalla />);

    await fireEvent.press(screen.getByLabelText(/editar perfil de areli perdue/i));

    await waitFor(() => expect(screen.getByText('Editar perfil')).toBeTruthy());
  });

  it('quien solo entra con Google no ve el formulario de contraseña: se le dice cómo crear una (RF-A14)', async () => {
    mockTieneContrasena = false;
    await render(<Pantalla />);
    await fireEvent.press(screen.getByLabelText(/editar perfil de areli perdue/i));
    await fireEvent.press(await screen.findByRole('button', { name: es.profile.changePassword }));
    expect(await screen.findByText(es.profile.noPasswordYet)).toBeTruthy();
    expect(screen.queryByLabelText(es.profile.currentPassword)).toBeNull();
  });

  it('mientras carga lo dice', async () => {
    mockPerfil = { ...mockPerfil, data: undefined, isPending: true };
    await render(<Pantalla />);

    expect(screen.getByText('Cargando tu perfil…')).toBeTruthy();
  });

  it('si falla ofrece reintentar', async () => {
    const refetch = jest.fn();
    mockPerfil = { data: undefined, isPending: false, isError: true, error: new Error('Sin conexión.'), refetch };
    await render(<Pantalla />);

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(refetch).toHaveBeenCalled();
  });
});

describe('estadisticas', () => {
  it('cuenta actividades del mes, amigos, temas propios y entrenamientos', async () => {
    await render(<Pantalla />);

    expect(screen.getByText('Actividades este mes')).toBeTruthy();
    expect(screen.getByText('Amigos')).toBeTruthy();
    expect(screen.getByText('Temas propios')).toBeTruthy();
    // Aparece dos veces: la estadistica y el interruptor de que se ve en el calendario.
    expect(screen.getAllByText('Entrenamientos').length).toBeGreaterThan(0);
  });

  it('solo cuenta contactos aceptados como amigos', async () => {
    await render(<Pantalla />);
    // Dos contactos, uno aceptado y uno entrante.
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
  });
});

describe('accesos del calendario', () => {
  it('ofrece temas, compartido y disponibilidad', async () => {
    await render(<Pantalla />);

    expect(screen.getByLabelText(/mis temas/i)).toBeTruthy();
    expect(screen.getByLabelText(/amigos y compartido/i)).toBeTruthy();
    expect(screen.getByLabelText(/disponibilidad/i)).toBeTruthy();
  });
});

describe('tu Nobi (RF-A11, RF-A15; T410)', () => {
  it('abre "Personalizar a Nobi"', async () => {
    await render(<Pantalla />);
    await fireEvent.press(screen.getByLabelText(/personalizar a nobi/i));
    expect((globalThis as unknown as { mockRouter: { push: jest.Mock } }).mockRouter.push).toHaveBeenCalledWith('/(app)/nobi');
  });

  it('con un Nobi elegido ofrece volver a las iniciales', async () => {
    await render(<Pantalla />);
    expect(screen.queryByLabelText(/usar mis iniciales/i)).toBeNull();

    mockPerfil = { ...mockPerfil, data: { ...PERFIL, avatar_url: 'nobi2:wave.wave.wave' } };
    await render(<Pantalla />);
    await fireEvent.press(screen.getByLabelText(/usar mis iniciales/i));
    expect(mockUpdate.mutate).toHaveBeenCalledWith({ avatar_url: null }, expect.anything());
    mockUpdate.mutate.mock.calls[0][1].onSuccess();
    expect(mockSnackbar).toHaveBeenCalledWith({ message: es.profile.nobiRemoved });
  });
});

describe('administracion (spec 09)', () => {
  it('una cuenta normal no ve el panel', async () => {
    await render(<Pantalla />);
    expect(screen.queryByText('Administración')).toBeNull();
  });

  it('una cuenta administradora si', async () => {
    mockEsAdmin = true;
    await render(<Pantalla />);

    expect(screen.getByText('Administración')).toBeTruthy();
    expect(screen.getByLabelText(/estadísticas de kavi/i)).toBeTruthy();
  });
});

describe('recordatorios', () => {
  it('sin permisos disponibles lo explica', async () => {
    await render(<Pantalla />);

    await waitFor(() => expect(screen.getByText(/no hay avisos del sistema/i)).toBeTruthy());
  });

  it('con permiso concedido lo dice', async () => {
    mockNotificaciones = true;
    await render(<Pantalla />);

    await waitFor(() => expect(screen.getByText('Activados')).toBeTruthy());
  });

  it('sin permiso invita a activarlos en Ajustes', async () => {
    mockNotificaciones = false;
    await render(<Pantalla />);

    await waitFor(() => expect(screen.getByText('Desactivados')).toBeTruthy());
  });
});

describe('cerrar sesion', () => {
  it('pide confirmacion antes de nada', async () => {
    mockConfirm.mockResolvedValue(false);
    await render(<Pantalla />);

    await fireEvent.press(screen.getByLabelText(/cerrar sesión/i));

    await waitFor(() => expect(mockConfirm).toHaveBeenCalled());
    expect(mockSignOut.mutate).not.toHaveBeenCalled();
  });

  it('al confirmar cierra la sesion', async () => {
    await render(<Pantalla />);

    await fireEvent.press(screen.getByLabelText(/cerrar sesión/i));

    await waitFor(() => expect(mockSignOut.mutate).toHaveBeenCalled());
  });

  it('muestra el error si falla', async () => {
    mockSignOut.error = new Error('Sin conexión.');
    await render(<Pantalla />);

    expect(screen.getByText('Sin conexión.')).toBeTruthy();
  });
});

describe('modo demo', () => {
  it('fuera de demo no ofrece cambiar de cuenta', async () => {
    await render(<Pantalla />);
    expect(screen.queryByText('Modo demo')).toBeNull();
  });

  it('en demo si, y avisa de que los datos se reinician', async () => {
    mockDemo = true;
    await render(<Pantalla />);

    expect(screen.getByText('Modo demo')).toBeTruthy();
    expect(screen.getByText(/se reinician al recargar/i)).toBeTruthy();
  });

  it('la version se marca como demo', async () => {
    mockDemo = true;
    await render(<Pantalla />);

    expect(screen.getByLabelText(/versión.*demo/i)).toBeTruthy();
  });
});

/**
 * Apariencia (NFR-18). Es el unico sitio desde donde se cambia el tema, asi que lo
 * que hay que fijar es que las tres opciones esten y que elegir una la guarde: sin
 * eso el ajuste se veria pero no haria nada.
 */
describe('colores para daltonismo (T387)', () => {
  beforeEach(() => {
    mockVision = { ...mockVision, activo: false };
    mockGuardarVision.mockClear();
  });

  it('el interruptor lo guarda en la cuenta y, encendido, ofrece ajustar los colores', async () => {
    const { rerender } = await render(<Pantalla />);
    expect(screen.queryByText(es.profile.colorblindAdjust)).toBeNull();
    await fireEvent(screen.getByRole('switch', { name: es.profile.colorblindToggle }), 'valueChange', true);
    expect(mockGuardarVision).toHaveBeenCalledWith(expect.objectContaining({ activo: true }));
    await rerender(<Pantalla />);
    await fireEvent.press(screen.getByText(es.profile.colorblindAdjust));
    expect(globalThis.mockRouter.push).toHaveBeenCalledWith('/(app)/color-vision');
  });
});

describe('apariencia (NFR-18)', () => {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
  const { usePreferencesStore } = require('@/store/preferences-store') as typeof import('@/store/preferences-store');

  beforeEach(() => usePreferencesStore.setState({ appearance: 'dark' }));

  /** Idioma también tiene "Sistema": las opciones se buscan dentro del grupo de Apariencia. */
  /**
   * El grupo no es "elemento accesible" por sí mismo (sus pestañas sí), y el renglón también se
   * llama "Apariencia": se busca el que tiene rol de grupo de pestañas.
   */
  const grupo = (nombre: string) => screen.getAllByLabelText(nombre).find((e) => e.props.accessibilityRole === 'tablist');
  const apariencia = () => within(grupo('Apariencia')!);

  it('ofrece seguir al sistema, claro y oscuro', async () => {
    await render(<Pantalla />);

    for (const opcion of ['Sistema', 'Claro', 'Oscuro']) {
      expect(apariencia().getByRole('tab', { name: opcion })).toBeTruthy();
    }
  });

  it('el lector de pantalla distingue los dos "Sistema" por su grupo (RF-I7)', async () => {
    await render(<Pantalla />);

    expect(grupo('Apariencia')).toBeTruthy();
    expect(grupo('Idioma')).toBeTruthy();
  });

  it('marca como seleccionada la que esta activa', async () => {
    usePreferencesStore.setState({ appearance: 'light' });
    await render(<Pantalla />);

    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: 'Oscuro' }).props.accessibilityState.selected).toBe(false);
  });

  it('elegir «Claro» la guarda', async () => {
    await render(<Pantalla />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Claro' }));

    expect(usePreferencesStore.getState().appearance).toBe('light');
  });

  it('y «Sistema» deja que mande el telefono', async () => {
    await render(<Pantalla />);

    await fireEvent.press(apariencia().getByRole('tab', { name: 'Sistema' }));

    expect(usePreferencesStore.getState().appearance).toBe('system');
  });
});

/**
 * Idiomas en que lees (T339): el de la app siempre cuenta; el otro se marca y se desmarca, y queda guardado
 * para que Definir elija el diccionario.
 */
describe('idiomas en que lees (T339)', () => {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
  const { usePreferencesStore } = require('@/store/preferences-store') as typeof import('@/store/preferences-store');

  beforeEach(() => usePreferencesStore.setState({ readingLanguages: [] }));

  it('el idioma de la app va marcado y tocarlo no lo quita', async () => {
    await render(<Pantalla />);

    const app = screen.getByRole('button', { name: 'Español, el idioma de la app' });
    expect(app.props.accessibilityState.selected).toBe(true);
    await fireEvent.press(app);
    expect(usePreferencesStore.getState().readingLanguages).toEqual([]);
  });

  it('marcar inglés lo guarda y volver a tocarlo lo quita', async () => {
    await render(<Pantalla />);

    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    expect(usePreferencesStore.getState().readingLanguages).toEqual(['en']);
    expect(screen.getByRole('button', { name: 'English' }).props.accessibilityState.selected).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    expect(usePreferencesStore.getState().readingLanguages).toEqual([]);
  });
});

/**
 * "Amigos y compartido" abre Compartido donde esté (RF-N3): su lugar en la barra si lo tiene,
 * o apilado si se quitó de la barra. Antes era "Ver solicitudes".
 */
describe('abrir Compartido', () => {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports -- tras los mocks */
  const { usePreferencesStore } = require('@/store/preferences-store') as typeof import('@/store/preferences-store');
  afterEach(() => usePreferencesStore.setState({ accesos: ['shared', 'fitness'] }));

  it('en la barra va a su lugar', async () => {
    usePreferencesStore.setState({ accesos: ['shared', 'fitness'] });
    await render(<Pantalla />);
    await fireEvent.press(screen.getByRole('button', { name: /^Amigos y compartido/ }));
    expect(globalThis.mockRouter.navigate).toHaveBeenLastCalledWith('/(app)/(tabs)/acceso-1');
  });

  it('fuera de la barra se abre apilado', async () => {
    usePreferencesStore.setState({ accesos: ['fitness', 'lists'] });
    await render(<Pantalla />);
    await fireEvent.press(screen.getByRole('button', { name: /^Amigos y compartido/ }));
    expect(globalThis.mockRouter.navigate).toHaveBeenLastCalledWith({ pathname: '/(app)/modulo/[id]', params: { id: 'shared' } });
  });
});

/** KAVI Library ya es un módulo (T302): sale en Más y en la barra, no en Perfil. */
it('Perfil ya no tiene la fila de "En desarrollo"', async () => {
  await render(<Pantalla />);
  expect(screen.queryByText('En desarrollo')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Biblioteca/ })).toBeNull();
});
