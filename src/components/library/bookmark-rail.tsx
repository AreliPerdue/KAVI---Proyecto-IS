import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** La mitad del alto de una pestaña del canto (36 px para el dedo). */
const MEDIA_PESTANA = 18;

export type PestanaDelCanto = { id: string; lugar: number; color: string; palabra: string; donde: string };

/** Lo que se aparta una pestaña del canto de la siguiente, de centro a centro: la pestaña mide 28 px. */
export const PASO_DEL_CANTO = 32;

/**
 * Dónde va el centro de cada pestaña en un canto de `alto` px, en el orden de `lugares` (0 – 1): a la altura de su
 * lugar, pero sin encimarse. Las que caen casi en el mismo lugar del libro se reparten hacia abajo y, si no caben,
 * hacia arriba (reporte de Areli del 3 dic 2026: dos separadores cercanos se veían como uno).
 */
export function repartirEnCanto(lugares: readonly number[], alto: number, paso = PASO_DEL_CANTO): number[] {
  const orden = lugares.map((l, i) => ({ i, y: Math.min(Math.max(l, 0), 1) * alto })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < orden.length; k++) orden[k].y = Math.max(orden[k].y, orden[k - 1].y + paso);
  for (let k = orden.length - 1; k >= 0; k--) {
    const tope = k === orden.length - 1 ? alto : orden[k + 1].y - paso;
    orden[k].y = Math.max(0, Math.min(orden[k].y, tope));
  }
  const ys = new Array<number>(lugares.length);
  for (const o of orden) ys[o.i] = o.y;
  return ys;
}

/**
 * El canto del libro (spec 13c, RF-BH15; T290): todos los separadores asoman del borde derecho de la pantalla, a la
 * altura de su lugar en el libro, como las pestañas que salen de un libro de verdad. Tocar uno salta a su página.
 * Se ve en las tres formas de leer. Cada pestaña mide poco a la vista pero tiene 44 px para el dedo. Con mouse,
 * pasar encima de una muestra su palabra y su página (T360).
 */
export function BookmarkRail({ pestanas, arriba, abajo, onIr }: { pestanas: readonly PestanaDelCanto[]; arriba: number; abajo: number; onIr: (id: string) => void }) {
  const a = useT().library.annotations;
  const [alto, setAlto] = useState(0);
  if (!pestanas.length) return null;
  const ys = repartirEnCanto(
    pestanas.map((p) => p.lugar),
    alto,
  );
  return (
    // Con media pestaña de margen arriba y abajo: la del principio o la del final del libro no se mete bajo las barras.
    <View
      style={[styles.canto, { top: arriba + 8 + MEDIA_PESTANA, bottom: abajo + 8 + MEDIA_PESTANA }]}
      pointerEvents="box-none"
      accessibilityLabel={a.bookmarkRail}
      onLayout={(e) => setAlto(e.nativeEvent.layout.height)}>
      {pestanas.map((p, i) => (
        <Pestana key={p.id} pestana={p} top={alto ? ys[i] : `${p.lugar * 100}%`} onIr={onIr} />
      ))}
    </View>
  );
}

function Pestana({ pestana: p, top, onIr }: { pestana: PestanaDelCanto; top: number | `${number}%`; onIr: (id: string) => void }) {
  const a = useT().library.annotations;
  const theme = useTheme();
  const [encima, setEncima] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.bookmarkGoTo(p.palabra, p.donde)}
      onPress={() => onIr(p.id)}
      onHoverIn={() => setEncima(true)}
      onHoverOut={() => setEncima(false)}
      hitSlop={8}
      style={[styles.toque, { top }]}>
      {encima ? (
        <View style={[styles.etiqueta, { backgroundColor: theme.surface, borderColor: theme.border }]} pointerEvents="none" aria-hidden>
          <AppText variant="caption" numberOfLines={1}>
            {a.bookmarkHover(p.palabra, p.donde)}
          </AppText>
        </View>
      ) : null}
      <View style={[styles.pestana, { backgroundColor: p.color }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  canto: { position: 'absolute', right: 0, width: 28 },
  toque: { position: 'absolute', right: 0, width: 28, height: 36, marginTop: -18, alignItems: 'flex-end', justifyContent: 'center' },
  pestana: {
    width: 8,
    height: 28,
    borderTopLeftRadius: Radius.sm,
    borderBottomLeftRadius: Radius.sm,
    borderCurve: 'continuous',
    boxShadow: '-1px 1px 3px rgba(0,0,0,0.3)',
  },
  etiqueta: {
    position: 'absolute',
    right: 32,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
    maxWidth: 240,
  },
});
