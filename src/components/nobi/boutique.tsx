import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { NobiFormas } from '@/components/ui/nobi-capas';
import {
  ANCHO_NOBI_BOUTIQUE, ARCO, COLORES_BOUTIQUE, COLUMNAS, encuadreBoutique, GELATINAS_PISO, GELATINAS_TECHO, NICHOS,
  ORILLA_PISO, ORILLA_TECHO, ORILLA_TECHO_2, PEDESTAL, PISO, TECHO, type ColoresBoutique, type CosaDeRepisa,
} from '@/constants/nobi-boutique';
import { paletaNobi, type NobiArmado } from '@/constants/nobi-paletas';
import { CAPAS_CUERPO } from '@/constants/nobi-plantilla';
import type { ColorScheme } from '@/constants/theme';

const P = PEDESTAL;

/**
 * Un trazo de neón sin filtros (los de SVG no son iguales en las tres plataformas): dos trazos anchos y tenues del
 * color del halo debajo de uno delgado de luz.
 */
function Neon({ d, ancho, c, tenue = false }: { d: string; ancho: number; c: ColoresBoutique; tenue?: boolean }) {
  const o = tenue ? 0.5 : 1;
  return (
    <G>
      <Path d={d} fill="none" stroke={c.halo} strokeOpacity={0.16 * c.haloOpacidad * o} strokeWidth={ancho * 5} strokeLinecap="round" />
      <Path d={d} fill="none" stroke={c.halo} strokeOpacity={0.32 * c.haloOpacidad * o} strokeWidth={ancho * 2.4} strokeLinecap="round" />
      <Path d={d} fill="none" stroke={c.luz} strokeOpacity={o} strokeWidth={ancho} strokeLinecap="round" />
    </G>
  );
}

const elipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;

/** Una gelatina: las cuatro capas del cuerpo del Nobi en grande. */
function Gelatina({ x, y, escala, giro, tenue, c }: { x: number; y: number; escala: number; giro: number; tenue: boolean; c: ColoresBoutique }) {
  const o = c.gelatinaOpacidad * (tenue ? 0.6 : 1);
  return (
    <G transform={`translate(${x} ${y}) rotate(${giro}) scale(${escala}) translate(-512 -512)`}>
      {CAPAS_CUERPO.map((d, i) => (
        <Path key={i} d={d} fill={c.gelatina} fillOpacity={o} />
      ))}
    </G>
  );
}

/** Bolsa de boutique: un solo tono con luz de arriba, fuelle a la derecha, dos asas altas y una curvita al frente. */
function Bolsa({ x, base, w, h, papel, c }: { x: number; base: number; w: number; h: number; papel?: boolean; c: ColoresBoutique }) {
  const y = base - h;
  const d = w * 0.2;
  const alto = h * 0.78;
  const asa = (dx: number, dy: number) =>
    `M${x + w * 0.3 + dx} ${y + h * 0.07 + dy} C${x + w * 0.3 + dx} ${y - alto + dy}, ${x + w * 0.7 + dx} ${y - alto + dy}, ${x + w * 0.7 + dx} ${y + h * 0.07 + dy}`;
  const lado = `M${x + w} ${y} L${x + w + d} ${y - d * 0.35} L${x + w + d} ${base - d * 0.35} L${x + w} ${base} Z`;
  return (
    <G>
      <Path d={asa(d * 0.6, -d * 0.25)} fill="none" stroke={c.asa} strokeOpacity={0.55} strokeWidth={2.2} strokeLinecap="round" />
      <Path d={lado} fill={c.bolsaLado} />
      <Path
        d={`M${x + w} ${y} L${x + w + d / 2} ${y + d * 0.55} L${x + w + d} ${y - d * 0.35} M${x + w + d / 2} ${y + d * 0.55} V${base - d * 0.18}`}
        fill="none"
        stroke={c.pliegue}
        strokeOpacity={0.35}
        strokeWidth={1}
      />
      {papel ? (
        <Path
          d={`M${x + w * 0.1} ${y + 2} C${x + w * 0.14} ${y - h * 0.22}, ${x + w * 0.22} ${y - h * 0.34}, ${x + w * 0.3} ${y - h * 0.2} C${x + w * 0.38} ${y - h * 0.42}, ${x + w * 0.52} ${y - h * 0.36}, ${x + w * 0.56} ${y - h * 0.18} C${x + w * 0.66} ${y - h * 0.4}, ${x + w * 0.82} ${y - h * 0.3}, ${x + w * 0.86} ${y - h * 0.12} L${x + w * 0.92} ${y + 2} Z`}
          fill={c.papel}
        />
      ) : null}
      <Rect x={x} y={y} width={w} height={h} rx={1.5} fill="url(#nb-bolsa)" />
      <Path
        d={`M${x + w * 0.4} ${y + h * 0.5} Q${x + w * 0.5} ${y + h * 0.6} ${x + w * 0.6} ${y + h * 0.5}`}
        fill="none"
        stroke={c.pliegue}
        strokeOpacity={0.35}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <Path d={asa(0, 0)} fill="none" stroke={c.asa} strokeWidth={2.2} strokeLinecap="round" />
    </G>
  );
}

/** Cajita de regalo con tapa y listón. */
function Caja({ x, base, w, h, c }: { x: number; base: number; w: number; h: number; c: ColoresBoutique }) {
  const y = base - h;
  const d = w * 0.18;
  return (
    <G>
      <Path d={`M${x + w} ${y} L${x + w + d} ${y - d * 0.35} L${x + w + d} ${base - d * 0.35} L${x + w} ${base} Z`} fill={c.bolsaLado} />
      <Rect x={x} y={y} width={w} height={h} rx={1} fill="url(#nb-bolsa)" />
      <Rect x={x - 2} y={y - 2} width={w + 4} height={Math.max(5, h * 0.24)} rx={1.5} fill={c.bolsa1} stroke={c.pliegue} strokeOpacity={0.35} strokeWidth={0.8} />
      <Path d={`M${x + w / 2} ${y - 2} V${base}`} stroke={c.liston} strokeWidth={3} />
    </G>
  );
}

function Nicho({ cx, w, repisas, c }: { cx: number; w: number; repisas: readonly (readonly CosaDeRepisa[])[]; c: ColoresBoutique }) {
  const x = cx - w / 2;
  const r = w / 2;
  const forma = `M${x} ${ARCO.abajo} V${ARCO.arriba + r} A${r} ${r} 0 0 1 ${x + w} ${ARCO.arriba + r} V${ARCO.abajo} Z`;
  return (
    <G>
      <Path d={forma} fill="url(#nb-nicho)" />
      <Path d={forma} fill="url(#nb-nicho-luz)" />
      {ARCO.repisas.map((y, i) => (
        <G key={y}>
          <Ellipse cx={cx} cy={y + 12} rx={w * 0.45} ry={16} fill="url(#nb-charco)" />
          {(repisas[i] ?? []).map((cosa, k) =>
            cosa.tipo === 'c' ? (
              <Caja key={k} x={x + cosa.x} base={y} w={cosa.w} h={cosa.h} c={c} />
            ) : (
              <Bolsa key={k} x={x + cosa.x} base={y} w={cosa.w} h={cosa.h} papel={cosa.papel} c={c} />
            ),
          )}
          <Rect x={x + 4} y={y} width={w - 8} height={10} rx={2} fill={c.repisa} />
          <Neon d={`M${x + 6} ${y + 10} H${x + w - 6}`} ancho={2.5} c={c} />
        </G>
      ))}
      <Neon d={forma} ancho={2} c={c} tenue />
    </G>
  );
}

function Columna({ x, w, c }: { x: number; w: number; c: ColoresBoutique }) {
  return (
    <G>
      <Rect x={x - w / 2} y={340} width={w} height={372} fill="url(#nb-columna)" />
      <Path d={`M${x - w / 2} 362 L${x - w / 2 - 12} 336 H${x + w / 2 + 12} L${x + w / 2} 362 Z`} fill="url(#nb-columna)" />
      <Rect x={x - w / 2 - 16} y={322} width={w + 32} height={16} rx={3} fill="url(#nb-columna)" />
      <Rect x={x - w / 2 - 10} y={700} width={w + 20} height={18} rx={3} fill="url(#nb-columna)" />
      <Rect x={x - w / 2} y={362} width={w} height={16} fill={c.sombra} fillOpacity={0.12} />
    </G>
  );
}

/** Mueve una capa de un lado a otro sin parar (gelatinas que flotan, el Nobi que rebota). */
function useVaiven(duracion: number, dx: number, dy: number, quieto: boolean) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!quieto) t.set(withRepeat(withTiming(1, { duration: duracion, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [t, duracion, quieto]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: t.get() * dx }, { translateY: t.get() * dy }] }));
}

/**
 * La boutique detrás del Nobi en "Personalizar a Nobi" (spec 03 RF-A15): techo y piso con gelatinas que flotan,
 * columnas, nichos en arco con bolsas en sus repisas y el pedestal con el Nobi encima. Son varias capas del mismo
 * tamaño y encuadre: las que se mueven van en su propia vista animada, que es lo que anima igual en iOS, Android y web.
 */
export function Boutique({
  armado, scheme, width, height, apilado,
}: { armado: NobiArmado; scheme: ColorScheme; width: number; height: number; apilado: boolean }) {
  const c = COLORES_BOUTIQUE[scheme];
  const v = encuadreBoutique(width, height, apilado);
  const viewBox = `${v.x} ${v.y} ${v.w} ${v.h}`;
  const quieto = useReducedMotion();
  const techo = useVaiven(17000, 14, -9, quieto);
  const piso = useVaiven(21000, -12, 8, quieto);
  const flota = useVaiven(2000, 0, -14 * v.escala, quieto);
  const brillo = paletaNobi(armado.cuerpo)?.cuerpo ?? c.halo;
  const capa = { position: 'absolute' as const, width, height };

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.pared2 }]} pointerEvents="none" accessible={false}>
      <Svg style={capa} viewBox={viewBox} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="nb-pared" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.pared1} /><Stop offset="1" stopColor={c.pared2} /></LinearGradient>
          <LinearGradient id="nb-piso" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.piso1} /><Stop offset="1" stopColor={c.piso2} /></LinearGradient>
          <LinearGradient id="nb-columna" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.columnaBorde} /><Stop offset="0.42" stopColor={c.columnaLuz} /><Stop offset="1" stopColor={c.columnaBorde} />
          </LinearGradient>
          <LinearGradient id="nb-nicho" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.nicho1} /><Stop offset="1" stopColor={c.nicho2} /></LinearGradient>
          <RadialGradient id="nb-nicho-luz" cx="50%" cy="0%" r="85%">
            <Stop offset="0" stopColor={c.nichoBrillo} stopOpacity={c.nichoBrilloOpacidad} /><Stop offset="1" stopColor={c.nichoBrillo} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="nb-bolsa" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.bolsa1} /><Stop offset="1" stopColor={c.bolsa2} /></LinearGradient>
          <RadialGradient id="nb-charco" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.halo} stopOpacity={0.35 * c.haloOpacidad} /><Stop offset="1" stopColor={c.halo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={-400} y={-400} width={2400} height={2400} fill="url(#nb-pared)" />
        {NICHOS.map((n) => (
          <Nicho key={n.cx} cx={n.cx} w={n.w} repisas={n.repisas} c={c} />
        ))}
        {COLUMNAS.map((col) => (
          <Columna key={col.x} x={col.x} w={col.w} c={c} />
        ))}
        <Path d={TECHO} fill={c.techo} />
        <Path d={PISO} fill="url(#nb-piso)" />
        <Ellipse cx={P.cx} cy={P.cy + 12} rx={P.rx * 1.5} ry={P.ry * 3.6} fill="url(#nb-charco)" />
      </Svg>

      <Animated.View style={[capa, techo]}>
        <Svg style={capa} viewBox={viewBox} preserveAspectRatio="xMidYMid slice">
          <Defs><ClipPath id="nb-recorte-techo"><Path d={TECHO} /></ClipPath></Defs>
          <G clipPath="url(#nb-recorte-techo)">
            {GELATINAS_TECHO.map((g) => <Gelatina key={g.x} {...g} c={c} />)}
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[capa, piso]}>
        <Svg style={capa} viewBox={viewBox} preserveAspectRatio="xMidYMid slice">
          <Defs><ClipPath id="nb-recorte-piso"><Path d={PISO} /></ClipPath></Defs>
          <G clipPath="url(#nb-recorte-piso)">
            {GELATINAS_PISO.map((g) => <Gelatina key={g.x} {...g} c={c} />)}
          </G>
        </Svg>
      </Animated.View>

      <Svg style={capa} viewBox={viewBox} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="nb-pedestal" cx="50%" cy="40%" r="65%"><Stop offset="0" stopColor={c.pedestal1} /><Stop offset="1" stopColor={c.pedestal2} /></RadialGradient>
          <RadialGradient id="nb-reflejo" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={brillo} stopOpacity={0.5} /><Stop offset="1" stopColor={brillo} stopOpacity={0} /></RadialGradient>
          <RadialGradient id="nb-sombra" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={c.sombra} stopOpacity={0.3} /><Stop offset="1" stopColor={c.sombra} stopOpacity={0} /></RadialGradient>
        </Defs>
        <Neon d={ORILLA_TECHO} ancho={5} c={c} />
        <Neon d={ORILLA_TECHO_2} ancho={3} c={c} />
        <Neon d={ORILLA_PISO} ancho={2} c={c} tenue />
        <Ellipse cx={P.cx} cy={P.cy + P.alto} rx={P.rx} ry={P.ry} fill={c.pedestalLado} />
        <Rect x={P.cx - P.rx} y={P.cy} width={P.rx * 2} height={P.alto} fill={c.pedestalLado} />
        <Neon d={`M${P.cx - P.rx} ${P.cy + P.alto} A${P.rx} ${P.ry} 0 0 0 ${P.cx + P.rx} ${P.cy + P.alto}`} ancho={5} c={c} />
        <Ellipse cx={P.cx} cy={P.cy} rx={P.rx} ry={P.ry} fill="url(#nb-pedestal)" />
        <Neon d={elipse(P.cx, P.cy, P.rx, P.ry)} ancho={5} c={c} />
        {/* El color del Nobi se refleja en el pedestal; el Nobi no lleva brillo, para que se distingan sus capas. */}
        <Ellipse cx={P.cx} cy={P.cy} rx={270} ry={36} fill="url(#nb-reflejo)" />
        <Ellipse cx={P.cx} cy={P.cy + 4} rx={170} ry={20} fill="url(#nb-sombra)" />
      </Svg>

      <Animated.View style={[capa, flota]}>
        <Svg style={capa} viewBox={viewBox} preserveAspectRatio="xMidYMid slice" testID="boutique-nobi">
          <G transform={`translate(${P.cx - ANCHO_NOBI_BOUTIQUE / 2} ${P.cy - ANCHO_NOBI_BOUTIQUE * 0.85}) scale(${ANCHO_NOBI_BOUTIQUE / 1024})`}>
            <NobiFormas armado={armado} />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}
