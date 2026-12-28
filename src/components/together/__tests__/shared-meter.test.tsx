/** Medidor compartido y marcador del VS (spec 14, RF-TG6, RF-TG20; T417). */
import { render, screen } from '@testing-library/react-native';

import { SharedMeter, VsBoard } from '@/components/together/shared-meter';
import { es } from '@/i18n/es';

const nombre = (id: string) => (id === 'yo' ? 'Tú' : 'Ana');
const colorDe = (id: string) => (id === 'yo' ? '#4CAF50' : '#FF9800');
const mt = es.together.meter;
const b = es.together.board;

describe('SharedMeter (RF-TG20)', () => {
  it('muestra lo que llevan los dos, el porcentaje y el aporte de cada quien', async () => {
    await render(
      <SharedMeter
        medidor={{ total: 320, meta: 600, fraccion: 320 / 600, aportes: [{ user_id: 'yo', valor: 200 }, { user_id: 'ana', valor: 120 }] }}
        unit="minutes"
        nombre={nombre}
        colorDe={colorDe}
      />,
    );
    expect(screen.getByText(mt.filled('320 min', '600 min'))).toBeTruthy();
    expect(screen.getByText(mt.percent(53))).toBeTruthy();
    expect(screen.getByText('Tú · 200 min')).toBeTruthy();
    expect(screen.getByText('Ana · 120 min')).toBeTruthy();
    // Las marcas del 25, 50 y 75 %.
    for (const p of [25, 50, 75]) expect(screen.getByText(mt.percent(p))).toBeTruthy();
    expect(screen.getByLabelText(mt.a11y('320 min', '600 min', 53, 'Tú: 200 min, Ana: 120 min'))).toBeTruthy();
  });

  it('lleno lo celebra; compacto no lleva la regla', async () => {
    await render(
      <SharedMeter medidor={{ total: 7, meta: 6, fraccion: 1, aportes: [{ user_id: 'yo', valor: 4 }, { user_id: 'ana', valor: 3 }] }} unit="days" nombre={nombre} colorDe={colorDe} compacto />,
    );
    expect(screen.getByText(mt.full)).toBeTruthy();
    expect(screen.queryByText(mt.percent(25))).toBeNull();
  });
});

describe('VsBoard (RF-TG6)', () => {
  it('dice quién va arriba por porcentaje de su meta', async () => {
    await render(<VsBoard marcador={[{ user_id: 'yo', puntos: 0.75 }, { user_id: 'ana', puntos: 1 }]} yo="yo" nombre={nombre} colorDe={colorDe} />);
    expect(screen.getByText(b.leads('Ana'))).toBeTruthy();
    expect(screen.getByLabelText(b.score('Tú', 75))).toBeTruthy();
    expect(screen.getByText(es.together.vsHint)).toBeTruthy();
  });

  it('si voy arriba me lo dice a mí, y si empatan, van parejo', async () => {
    const { rerender } = await render(<VsBoard marcador={[{ user_id: 'yo', puntos: 0.9 }, { user_id: 'ana', puntos: 0.5 }]} yo="yo" nombre={nombre} colorDe={colorDe} />);
    expect(screen.getByText(b.youLead)).toBeTruthy();
    await rerender(<VsBoard marcador={[{ user_id: 'yo', puntos: 0.5 }, { user_id: 'ana', puntos: 0.5 }]} yo="yo" nombre={nombre} colorDe={colorDe} />);
    expect(screen.getByText(b.tie)).toBeTruthy();
  });
});
