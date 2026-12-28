/** Compartir una lista (spec 10, RF-L14, RF-L17): elegir permiso, quitar acceso y avisar si no se guardó. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListShareSheet } from '@/components/lists/list-share-sheet';
import { es } from '@/i18n/es';

const L = es.lists;
const mockSnackbar = jest.fn();
const mockShare = jest.fn();
const mockUnshare = jest.fn();
let mockShares: unknown[] = [];

jest.mock('@/providers', () => ({ useSnackbar: () => mockSnackbar }));
jest.mock('@/hooks/use-connections', () => ({
  useContacts: () => ({
    isPending: false,
    isSuccess: true,
    data: [
      { kind: 'accepted', profile: { id: 'beto', username: 'beto', display_name: 'Beto', avatar_url: null } },
      { kind: 'incoming', profile: { id: 'caro', username: 'caro', display_name: 'Caro', avatar_url: null } },
    ],
  }),
}));
jest.mock('@/hooks/use-lists', () => ({
  useListShares: () => ({ isPending: false, data: mockShares }),
  useListMutations: () => ({ share: { mutate: mockShare }, unshare: { mutate: mockUnshare } }),
}));

beforeEach(() => {
  mockSnackbar.mockReset();
  mockShare.mockReset();
  mockUnshare.mockReset();
  mockShares = [];
});

const hoja = () => <ListShareSheet visible onClose={() => undefined} listId="l1" listName="Súper" />;

describe('ListShareSheet', () => {
  it('solo ofrece contactos aceptados y comparte con el permiso elegido', async () => {
    await render(hoja());
    expect(screen.queryByText('Caro')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: L.permissionA11y(L.permissions.edit, 'Beto') }));
    expect(mockShare).toHaveBeenCalledWith({ listId: 'l1', userId: 'beto', permission: 'edit' }, expect.anything());
  });

  it('si no se pudo compartir, lo dice', async () => {
    mockShare.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new Error('')));
    await render(hoja());
    await fireEvent.press(screen.getByRole('button', { name: L.permissionA11y(L.permissions.view, 'Beto') }));
    expect(mockSnackbar).toHaveBeenCalledWith({ message: L.shareFailed });

    mockShare.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new Error('Sin conexión')));
    await fireEvent.press(screen.getByRole('button', { name: L.permissionA11y(L.permissions.view, 'Beto') }));
    expect(mockSnackbar).toHaveBeenLastCalledWith({ message: 'Sin conexión' });
  });

  it('quitar el acceso también avisa si falla', async () => {
    mockShares = [{ id: 's1', list_id: 'l1', shared_with_id: 'beto', permission: 'edit' }];
    mockUnshare.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new Error('')));
    await render(hoja());
    expect(screen.getByText(L.sharingWith)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: L.removeAccess('Beto') }));
    expect(mockUnshare).toHaveBeenCalledWith({ listId: 'l1', userId: 'beto' }, expect.anything());
    expect(mockSnackbar).toHaveBeenCalledWith({ message: L.shareFailed });
  });
});
