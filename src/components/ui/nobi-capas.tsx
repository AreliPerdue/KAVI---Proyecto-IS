import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

import { paletaNobi, type NobiArmado } from '@/constants/nobi-paletas';
import { BRILLO_OJOS, CAPAS_CUERPO, FORMA_BOCA, FORMAS_OJOS } from '@/constants/nobi-plantilla';

export type ParteNobi = 'cuerpo' | 'ojos' | 'boca';

/**
 * Las formas del Nobi por capas en el lienzo de 1024 de la plantilla (RF-A11), sin `<Svg>` alrededor, para meterlas
 * en otro dibujo (la boutique del hub). El cuerpo son cuatro capas al 50 %; los ojos, cinco colores de su paleta y
 * los brillos blancos; la boca, una línea. `partes` deja pintar solo algunas (las muestras del hub).
 */
export function NobiFormas({ armado, partes }: { armado: NobiArmado; partes?: readonly ParteNobi[] }) {
  const cuerpo = paletaNobi(armado.cuerpo);
  const ojos = paletaNobi(armado.ojos);
  const boca = paletaNobi(armado.boca);
  if (!cuerpo || !ojos || !boca) return null;
  const pinta = (p: ParteNobi) => !partes || partes.includes(p);
  return (
    <G>
      {pinta('cuerpo')
        ? CAPAS_CUERPO.map((d, i) => (
            <G key={`c${i}`} opacity={0.5}>
              <Path d={d} fill={cuerpo.cuerpo} />
            </G>
          ))
        : null}
      {pinta('ojos')
        ? FORMAS_OJOS.map((o, i) => (
            <Ellipse key={`o${i}`} cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} fill={o.capa < 5 ? ojos.ojos[o.capa] : BRILLO_OJOS} />
          ))
        : null}
      {pinta('boca') ? <Path d={FORMA_BOCA} fill={boca.boca} /> : null}
    </G>
  );
}

/**
 * El Nobi por capas en su propio dibujo cuadrado. `fondo` pinta el del esquema detrás (el avatar); sin él queda
 * transparente. `encuadre` recorta el lienzo (un ojo o la boca en las muestras del hub).
 */
export function NobiCapas({
  armado,
  size,
  fondo,
  partes,
  encuadre = '0 0 1024 1024',
}: {
  armado: NobiArmado;
  size: number;
  fondo?: string;
  partes?: readonly ParteNobi[];
  encuadre?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox={encuadre} testID="nobi-capas">
      {fondo ? <Rect x={-2048} y={-2048} width={8192} height={8192} fill={fondo} /> : null}
      <NobiFormas armado={armado} partes={partes} />
    </Svg>
  );
}
