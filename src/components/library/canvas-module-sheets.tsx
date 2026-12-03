import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ActionRow, AppText, Button, Chip, IconButton, Segmented, Sheet, TextField } from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { ASPECTOS_DE_CITA, type AspectoDeCita, ESCALAS_DE_RATING, type EscalaDeRating, TARJETA_DE_CITA, VARIANTES_DE_POLAROID, type VarianteDePolaroid } from '@/lib/library/canvas';
import { MARCO_POLAROID, TINTA_DE_TEXTO } from '@/lib/library/canvas-shapes';

/**
 * Las hojas de los módulos del lienzo creativo (spec 13h, RF-CC14; T343): elegir la polaroid, escribir una cita y
 * poner una calificación. Cada una empieza con lo que ya tiene el módulo (al editarlo) y devuelve lo nuevo.
 */

/** Elegir la variante de una polaroid: al agregarla o al cambiarla. */
export function PolaroidSheet({ visible, valor, onClose, onElegir }: { visible: boolean; valor?: VarianteDePolaroid; onClose: () => void; onElegir: (v: VarianteDePolaroid) => void }) {
  const theme = useTheme();
  const c = useT().library.canvas;
  return (
    <Sheet visible={visible} onClose={onClose} title={c.polaroidTitle}>
      {VARIANTES_DE_POLAROID.map((v) => (
        <ActionRow key={v} icon={<View style={[styles.punto, { backgroundColor: v === valor ? theme.ink : theme.border }]} />} label={c.variants[v]} onPress={() => onElegir(v)} />
      ))}
    </Sheet>
  );
}

export type Cita = { text: string; who: string; chapter: string; page?: string; note: string };
/** Un libro de la página, para "De" (T393). */
export type LibroDeCita = { id: string; title: string; authors: string[] };

const firmaDeLibro = (l: LibroDeCita) => (l.authors[0] ? `${l.authors[0]}, ${l.title}` : l.title);

/**
 * Escribir o editar una cita: el texto es obligatorio; quién, capítulo, página y comentario, no (T343). "De" (T393)
 * ofrece los libros de la página (llena quién la dice con su autor y su título) u otra persona; y su aspecto: sola,
 * sobre una tarjeta o en un marco de polaroid.
 */
export function QuoteSheet({
  visible,
  valor,
  aspecto = 'plain',
  libros = [],
  onClose,
  onGuardar,
}: {
  visible: boolean;
  valor: Cita | null;
  aspecto?: AspectoDeCita;
  libros?: readonly LibroDeCita[];
  onClose: () => void;
  onGuardar: (c: Cita, aspecto: AspectoDeCita) => void;
}) {
  const c = useT().library.canvas;
  return (
    <Sheet visible={visible} onClose={onClose} title={c.quoteTitle}>
      <FormularioDeCita key={visible ? 'abierta' : 'cerrada'} valor={valor} aspectoInicial={aspecto} libros={libros} onGuardar={onGuardar} />
    </Sheet>
  );
}

function FormularioDeCita({
  valor,
  aspectoInicial,
  libros,
  onGuardar,
}: {
  valor: Cita | null;
  aspectoInicial: AspectoDeCita;
  libros: readonly LibroDeCita[];
  onGuardar: (c: Cita, aspecto: AspectoDeCita) => void;
}) {
  const theme = useTheme();
  const c = useT().library.canvas;
  const [cita, setCita] = useState<Cita>(valor ?? { text: '', who: libros.length === 1 ? firmaDeLibro(libros[0]) : '', chapter: '', page: '', note: '' });
  const [aspecto, setAspecto] = useState<AspectoDeCita>(aspectoInicial);
  const [falta, setFalta] = useState(false);
  const poner = (campo: keyof Cita) => (v: string) => setCita((x) => ({ ...x, [campo]: v }));
  const deLibro = libros.find((l) => firmaDeLibro(l) === cita.who);
  return (
    <View style={styles.cuerpo}>
      <TextField
        label={c.quoteText}
        value={cita.text}
        onChangeText={(v) => {
          poner('text')(v);
          if (v.trim()) setFalta(false);
        }}
        placeholder={c.quoteTextPlaceholder}
        multiline
        maxLength={600}
        error={falta ? c.quoteRequired : undefined}
      />
      {libros.length ? (
        <View style={styles.grupo}>
          <AppText variant="label" color="textSecondary">
            {c.quoteFrom}
          </AppText>
          <View style={styles.chips}>
            {libros.map((l) => (
              <Chip key={l.id} label={l.title} selected={deLibro?.id === l.id} onPress={() => setCita((x) => ({ ...x, who: firmaDeLibro(l) }))} />
            ))}
            <Chip label={c.quoteSomeoneElse} selected={!deLibro} onPress={() => setCita((x) => ({ ...x, who: deLibro ? '' : x.who }))} />
          </View>
          <AppText variant="caption" color="textSecondary">
            {c.quoteFromHint}
          </AppText>
        </View>
      ) : null}
      <TextField label={c.quoteWho} value={cita.who} onChangeText={poner('who')} maxLength={80} />
      <View style={styles.fila}>
        <View style={styles.flex}>
          <TextField label={c.quoteChapter} value={cita.chapter} onChangeText={poner('chapter')} maxLength={40} />
        </View>
        <View style={styles.flex}>
          <TextField label={c.quotePage} value={cita.page ?? ''} onChangeText={poner('page')} maxLength={12} keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      <TextField label={c.quoteNote} value={cita.note} onChangeText={poner('note')} multiline maxLength={300} />
      <View style={styles.grupo}>
        <AppText variant="label" color="textSecondary">
          {c.quoteLook}
        </AppText>
        <View style={styles.aspectos} accessibilityRole="radiogroup" accessibilityLabel={c.quoteLook}>
          {ASPECTOS_DE_CITA.map((a) => {
            const elegido = a === aspecto;
            return (
              <Pressable
                key={a}
                accessibilityRole="radio"
                accessibilityLabel={c.quoteLooks[a]}
                accessibilityState={{ checked: elegido }}
                onPress={() => setAspecto(a)}
                style={[styles.aspecto, { backgroundColor: theme.surfaceAlt, borderColor: elegido ? theme.ink : 'transparent' }]}>
                <View style={[styles.muestra, a === 'polaroid' ? { backgroundColor: MARCO_POLAROID, padding: 3, paddingBottom: 8 } : null]}>
                  <View style={[styles.tarjeta, a !== 'plain' ? { backgroundColor: TARJETA_DE_CITA } : null]}>
                    <AppText variant="bodyStrong" style={{ fontFamily: SERIFA, color: a === 'plain' ? theme.text : TINTA_DE_TEXTO }}>
                      {c.quoteLookSample}
                    </AppText>
                  </View>
                </View>
                <AppText variant="caption" color={elegido ? 'text' : 'textSecondary'}>
                  {c.quoteLooks[a]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Button
        title={c.save}
        onPress={() => {
          if (!cita.text.trim()) {
            setFalta(true);
            return;
          }
          const page = (cita.page ?? '').trim();
          onGuardar({ text: cita.text.trim(), who: cita.who.trim(), chapter: cita.chapter.trim(), note: cita.note.trim(), ...(page ? { page } : {}) }, aspecto);
        }}
      />
    </View>
  );
}

const SERIFA = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

/** Poner una calificación: estrellas o corazones (0–5, de medio en medio) o un número (0–10). */
export function RatingSheet({
  visible,
  valor,
  onClose,
  onCambiar,
}: {
  visible: boolean;
  valor: { scale: EscalaDeRating; value: number } | null;
  onClose: () => void;
  onCambiar: (v: { scale: EscalaDeRating; value: number }) => void;
}) {
  const theme = useTheme();
  const c = useT().library.canvas;
  const actual = valor ?? { scale: 'stars' as EscalaDeRating, value: 0 };
  const max = actual.scale === 'number' ? 10 : 5;
  const paso = actual.scale === 'number' ? 1 : 0.5;
  const icono = (Icono: typeof Plus, activo: boolean) => <Icono size={IconSize.action} strokeWidth={IconStroke} color={activo ? theme.text : theme.textTertiary} />;
  return (
    <Sheet visible={visible} onClose={onClose} title={c.ratingTitle}>
      <View style={styles.cuerpo}>
        <Segmented
          label={c.ratingTitle}
          options={ESCALAS_DE_RATING.map((e) => ({ value: e, label: c.scales[e] }))}
          value={actual.scale}
          // Al cambiar de escala se conserva la calificación, llevada a la otra (5 estrellas = 10).
          onChange={(scale) => onCambiar({ scale, value: scale === 'number' ? Math.round(actual.value * (actual.scale === 'number' ? 1 : 2)) : (actual.scale === 'number' ? actual.value / 2 : actual.value) })}
          fullWidth
        />
        <View
          style={styles.valor}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={c.ratingTitle}
          accessibilityValue={{ text: c.ratingValue(actual.value, max) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => onCambiar({ ...actual, value: Math.min(max, Math.max(0, actual.value + (e.nativeEvent.actionName === 'increment' ? paso : -paso))) })}>
          <IconButton label={c.ratingLess} onPress={() => onCambiar({ ...actual, value: Math.max(0, actual.value - paso) })} disabled={actual.value <= 0}>
            {icono(Minus, actual.value > 0)}
          </IconButton>
          <AppText variant="title" tabular style={styles.numero}>
            {c.ratingValue(actual.value, max)}
          </AppText>
          <IconButton label={c.ratingMore} onPress={() => onCambiar({ ...actual, value: Math.min(max, actual.value + paso) })} disabled={actual.value >= max}>
            {icono(Plus, actual.value < max)}
          </IconButton>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: Spacing.lg, paddingBottom: Spacing.md },
  punto: { width: 12, height: 12, borderRadius: 6 },
  valor: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.lg },
  numero: { minWidth: 140, textAlign: 'center' },
  grupo: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  fila: { flexDirection: 'row', gap: Spacing.md },
  flex: { flex: 1 },
  aspectos: { flexDirection: 'row', gap: Spacing.sm },
  aspecto: { flex: 1, alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.md, borderWidth: 2, borderRadius: Radius.md, borderCurve: 'continuous' },
  muestra: { borderRadius: 2 },
  tarjeta: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: 4 },
});
