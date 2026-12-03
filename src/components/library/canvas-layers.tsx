import { ChevronDown, ChevronUp, Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, IconButton } from '@/components/ui';
import { IconSize, IconStroke, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { ElementoDeLienzo } from '@/lib/library/canvas';

type Textos = ReturnType<typeof useT>['library']['canvas'];

/** Cuánto del texto de una pieza se ve en su nombre de capa. */
const LARGO_DEL_NOMBRE = 28;
const corto = (t: string) => {
  const limpio = t.replace(/\s+/g, ' ').trim();
  return limpio.length > LARGO_DEL_NOMBRE ? `${limpio.slice(0, LARGO_DEL_NOMBRE - 1)}…` : limpio;
};

/** El nombre de una pieza en Capas (RF-CC33): su tipo, su variante o el principio de su texto. */
export function nombreDeCapa(e: ElementoDeLienzo, c: Textos, tituloDeLibro: (id: string) => string | undefined): string {
  const k = e.content;
  switch (e.type) {
    case 'textbox':
      return k.text?.trim() ? `${c.text} · ${corto(k.text)}` : c.text;
    case 'polaroid':
      return c.addPanel.polaroidName(c.variants[k.variant ?? 'classic']);
    case 'shape':
      return c.shapes[k.shape ?? 'rect'];
    case 'asset':
      return k.label ?? c.assets.title;
    case 'sticker':
      return k.label ? `${c.sticker} · ${k.label}` : c.sticker;
    case 'quote':
      return k.text?.trim() ? `${c.quote} · ${corto(k.text)}` : c.quote;
    case 'book': {
      const titulo = k.itemId ? tituloDeLibro(k.itemId) : undefined;
      return titulo ? `${c.book} · ${corto(titulo)}` : c.book;
    }
    case 'image':
      return c.image;
    case 'rating':
      return c.rating;
    case 'stat':
      return c.stat;
    case 'swatch':
      return k.text?.trim() ? `${c.swatch} · ${corto(k.text)}` : c.swatch;
    default:
      return k.text?.trim() ? `${c.more[e.type]} · ${corto(k.text)}` : c.more[e.type];
  }
}

/**
 * Capas del lienzo (spec 13h, RF-CC33; T392): las piezas de arriba abajo, con un candado si están bloqueadas. Tocar una
 * la elige; la elegida se sube o se baja un lugar. En la web ancha va en el panel derecho; en el teléfono, en una hoja.
 */
export function CanvasLayers({
  elementos,
  elegido,
  tituloDeLibro,
  onElegir,
  onMover,
}: {
  elementos: readonly ElementoDeLienzo[];
  elegido: string | null;
  tituloDeLibro: (id: string) => string | undefined;
  onElegir: (id: string) => void;
  onMover: (id: string, hacia: 'up' | 'down') => void;
}) {
  const theme = useTheme();
  const c = useT().library.canvas;
  const t = c.layers;
  const orden = [...elementos].sort((a, b) => b.z - a.z);
  if (!orden.length) {
    return (
      <AppText variant="body" color="textSecondary">
        {t.empty}
      </AppText>
    );
  }
  return (
    <View style={styles.lista}>
      <AppText variant="label" color="textSecondary">
        {t.hint}
      </AppText>
      {orden.map((e, i) => {
        const esta = e.id === elegido;
        const nombre = nombreDeCapa(e, c, tituloDeLibro);
        return (
          <View key={e.id} style={[styles.fila, { backgroundColor: esta ? theme.surfaceAlt : 'transparent' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={e.locked ? `${nombre}, ${t.locked}` : nombre}
              accessibilityState={{ selected: esta }}
              onPress={() => onElegir(e.id)}
              style={({ pressed }) => [styles.nombre, pressed ? styles.apretada : null]}>
              <AppText variant={esta ? 'bodyStrong' : 'body'} numberOfLines={1} style={styles.flex}>
                {nombre}
              </AppText>
              {e.locked ? <Lock size={IconSize.inline - 4} strokeWidth={IconStroke} color={theme.textTertiary} /> : null}
            </Pressable>
            {esta ? (
              <>
                <IconButton label={t.up} onPress={() => onMover(e.id, 'up')} disabled={i === 0}>
                  <ChevronUp size={IconSize.inline} strokeWidth={IconStroke} color={i === 0 ? theme.textTertiary : theme.text} />
                </IconButton>
                <IconButton label={t.down} onPress={() => onMover(e.id, 'down')} disabled={i === orden.length - 1}>
                  <ChevronDown size={IconSize.inline} strokeWidth={IconStroke} color={i === orden.length - 1 ? theme.textTertiary : theme.text} />
                </IconButton>
              </>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: Spacing.xs },
  fila: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.md, borderCurve: 'continuous', paddingRight: Spacing.xs },
  nombre: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: MinTouchTarget, paddingHorizontal: Spacing.md },
  apretada: { opacity: 0.85 },
  flex: { flex: 1 },
});
