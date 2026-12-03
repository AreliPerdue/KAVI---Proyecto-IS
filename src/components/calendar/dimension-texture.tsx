import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

import type { Dimension } from '@/constants/dimensions';

/**
 * Texturas por dimensión (spec 05, RF-T17; T390): con el modo daltonismo y la opción puesta, cada bloque lleva el patrón
 * de su dimensión además del color y el icono, así nunca depende solo del color. Va detrás del texto, suave.
 */
export const TEXTURA_DE: Record<Dimension, 'diagonal' | 'puntos' | 'horizontal' | 'vertical' | 'contraria' | 'cuadros' | 'cruces'> = {
  fisica: 'diagonal',
  emocional: 'puntos',
  social: 'horizontal',
  intelectual: 'vertical',
  espiritual: 'contraria',
  financiera: 'cuadros',
  ocupacional: 'cruces',
};

const LADO = 8;

export const DimensionTexture = memo(function DimensionTexture({ dimension, color, opacidad = 0.35 }: { dimension: Dimension; color: string; opacidad?: number }) {
  const tipo = TEXTURA_DE[dimension];
  const id = `kavi-textura-${dimension}-${color.replace('#', '')}`;
  const trazo = { stroke: color, strokeWidth: 1.4 };
  return (
    <Svg testID={`textura-${dimension}`} style={StyleSheet.absoluteFill} pointerEvents="none" opacity={opacidad}>
      <Defs>
        <Pattern id={id} width={LADO} height={LADO} patternUnits="userSpaceOnUse">
          {tipo === 'diagonal' || tipo === 'cruces' ? <Line x1={0} y1={LADO} x2={LADO} y2={0} {...trazo} /> : null}
          {tipo === 'contraria' || tipo === 'cruces' ? <Line x1={0} y1={0} x2={LADO} y2={LADO} {...trazo} /> : null}
          {tipo === 'horizontal' || tipo === 'cuadros' ? <Line x1={0} y1={LADO / 2} x2={LADO} y2={LADO / 2} {...trazo} /> : null}
          {tipo === 'vertical' || tipo === 'cuadros' ? <Line x1={LADO / 2} y1={0} x2={LADO / 2} y2={LADO} {...trazo} /> : null}
          {tipo === 'puntos' ? <Circle cx={LADO / 2} cy={LADO / 2} r={1.4} fill={color} /> : null}
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
});
