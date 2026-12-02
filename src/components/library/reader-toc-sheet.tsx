import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, EmptyState, Sheet } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { EntradaDeIndice } from '@/lib/library/reader-protocol';

/**
 * El índice del libro (spec 13g, RF-BX7; T323): la tabla de contenido del EPUB o el esquema del PDF, con su nivel. El
 * capítulo donde se va está marcado; tocar uno lleva a él. Sin índice, el panel lo dice.
 */
export function ReaderTocSheet({
  visible,
  items,
  actual,
  onClose,
  onIr,
}: {
  visible: boolean;
  items: readonly EntradaDeIndice[];
  /** El índice de la entrada donde se va, o -1. */
  actual: number;
  onClose: () => void;
  onIr: (entrada: EntradaDeIndice) => void;
}) {
  const theme = useTheme();
  const r = useT().library.reader;
  return (
    <Sheet visible={visible} onClose={onClose} title={r.toc}>
      {items.length ? (
        <View style={styles.lista}>
          {items.map((x, i) => {
            const aqui = i === actual;
            return (
              <Pressable
                key={`${i}-${x.href ?? x.page}`}
                accessibilityRole="button"
                accessibilityLabel={aqui ? r.tocCurrent(x.label) : x.label}
                accessibilityState={{ selected: aqui }}
                onPress={() => onIr(x)}
                style={({ pressed }) => [
                  styles.fila,
                  { paddingLeft: Spacing.md + x.depth * Spacing.lg },
                  aqui ? { backgroundColor: theme.surfaceAlt } : null,
                  pressed ? { backgroundColor: theme.surfaceAlt } : null,
                ]}>
                {aqui ? <View style={[styles.marca, { backgroundColor: theme.ink }]} /> : null}
                <AppText variant={aqui ? 'bodyStrong' : 'body'} color={x.depth > 0 && !aqui ? 'textSecondary' : 'text'} style={styles.flex} numberOfLines={2}>
                  {x.label}
                </AppText>
                {x.page ? (
                  <AppText variant="label" color="textTertiary" tabular>
                    {x.page}
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <EmptyState title={r.tocEmpty} />
      )}
    </Sheet>
  );
}

/** Cuál entrada del índice es la de ahora: en EPUB, la del capítulo; en PDF, la última que empieza antes de la página. */
export function entradaActual(items: readonly EntradaDeIndice[], capitulo: string | undefined, pagina: number | undefined): number {
  if (capitulo) return items.findIndex((x) => x.href === capitulo);
  if (!pagina) return -1;
  let actual = -1;
  items.forEach((x, i) => {
    if (x.page && x.page <= pagina && (actual < 0 || (items[actual].page ?? 0) <= x.page)) actual = i;
  });
  return actual;
}

const styles = StyleSheet.create({
  lista: { gap: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingRight: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderCurve: 'continuous' },
  marca: { position: 'absolute', left: 0, top: Spacing.sm, bottom: Spacing.sm, width: 3, borderRadius: 2 },
  flex: { flex: 1 },
});
