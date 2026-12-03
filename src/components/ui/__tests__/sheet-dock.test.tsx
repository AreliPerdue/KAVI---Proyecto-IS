/** Hojas acopladas (spec 13h, RF-CC32; T392): dentro de `SheetDock` se dibujan ahí mismo, sin abrirse encima. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Sheet, SheetDock } from '@/components/ui';
import { es } from '@/i18n/es';

it('acoplada: sin Modal, con su título y su cierre; cerrada no ocupa nada', async () => {
  const cerrar = jest.fn();
  const { rerender } = await render(
    <SheetDock>
      <Sheet visible onClose={cerrar} title="Estilo">
        <Text>Opacidad</Text>
      </Sheet>
    </SheetDock>,
  );
  // Sin el fondo oscuro que cierra al tocarlo: solo su botón de cerrar.
  expect(screen.getAllByRole('button', { name: es.common.close })).toHaveLength(1);
  expect(screen.getByText('Estilo')).toBeTruthy();
  expect(screen.getByText('Opacidad')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: es.common.close }));
  expect(cerrar).toHaveBeenCalled();
  await rerender(
    <SheetDock>
      <Sheet visible={false} onClose={cerrar} title="Estilo">
        <Text>Opacidad</Text>
      </Sheet>
    </SheetDock>,
  );
  expect(screen.queryByText('Opacidad')).toBeNull();
});

it('fuera de un SheetDock sigue siendo una hoja encima', async () => {
  await render(
    <Sheet visible onClose={jest.fn()} title="Estilo">
      <Text>Opacidad</Text>
    </Sheet>,
  );
  // El fondo oscuro y el botón: los dos cierran.
  expect(screen.getAllByRole('button', { name: es.common.close })).toHaveLength(2);
});
