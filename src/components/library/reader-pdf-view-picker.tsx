import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, IconButton, Segmented, SwitchRow } from '@/components/ui';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { MODOS_DE_RECORTE, moverLado, type Recorte, RECORTE_MAXIMO, type VistaPdf } from '@/lib/library/pdf-view';

const LADOS: readonly (keyof Recorte)[] = ['t', 'b', 'l', 'r'];

/**
 * La vista de un PDF (spec 13g, RF-BX10 – RF-BX11; T326), en la hoja "Lectura": recortar los márgenes (automático o a
 * mano, igual en todas o distinto en impares y pares) y partir las dobles páginas de un escaneo. El libro se ve
 * cambiar detrás de la hoja.
 */
export function ReaderPdfViewPicker({
  vista,
  conTexto,
  onCambiar,
  onAutomatico,
}: {
  vista: VistaPdf;
  /** Si el PDF trae texto (T327): solo entonces se puede reacomodar. */
  conTexto: boolean;
  onCambiar: (v: VistaPdf) => void;
  onAutomatico: () => void;
}) {
  const theme = useTheme();
  const r = useT().library.reader;
  const [lado, setLado] = useState<'impar' | 'par'>('impar');
  const editando = vista.separado ? lado : 'impar';
  const recorte = vista[editando];
  const cambiarLado = (cual: keyof Recorte, paso: 1 | -1) => onCambiar({ ...vista, [editando]: moverLado(recorte, cual, paso) });
  // Reacomodado (T327): ni recorte ni dobles; solo el interruptor para volver a las páginas.
  const reacomodo = conTexto ? (
    <>
      <SwitchRow label={r.reflow} value={vista.reacomodar} onValueChange={(v) => onCambiar({ ...vista, reacomodar: v })} />
      <AppText variant="caption" color="textSecondary">
        {vista.reacomodar ? r.reflowOnHint : r.reflowHint}
      </AppText>
    </>
  ) : (
    <AppText variant="caption" color="textSecondary">
      {r.reflowScanned}
    </AppText>
  );
  if (vista.reacomodar) return <View style={styles.seccion}>{reacomodo}</View>;
  return (
    <View style={styles.seccion}>
      {reacomodo}
      <AppText variant="label">{r.crop}</AppText>
      <Segmented
        label={r.crop}
        options={MODOS_DE_RECORTE.map((v) => ({ value: v, label: r.cropModes[v] }))}
        value={vista.modo}
        onChange={(v) => {
          if (v === 'auto') onAutomatico();
          // A mano parte de lo que había (el automático, si se calculó).
          onCambiar({ ...vista, modo: v });
        }}
        fullWidth
      />
      {vista.modo === 'auto' ? (
        <AppText variant="caption" color="textSecondary">
          {r.cropAutoHint}
        </AppText>
      ) : null}
      {vista.modo === 'manual' ? (
        <>
          <SwitchRow label={r.cropOddEven} value={vista.separado} onValueChange={(v) => onCambiar({ ...vista, separado: v, par: v ? vista.impar : vista.par })} />
          {vista.separado ? (
            <Segmented
              label={r.cropSide}
              options={[
                { value: 'impar', label: r.cropOdd },
                { value: 'par', label: r.cropEven },
              ]}
              value={lado}
              onChange={setLado}
              fullWidth
            />
          ) : null}
          {LADOS.map((cual) => {
            const valor = Math.round(recorte[cual] * 100);
            return (
              <View key={cual} style={styles.fila}>
                <AppText variant="body" style={styles.flex}>
                  {r.cropSides[cual]}
                </AppText>
                <IconButton label={r.cropLess(r.cropSides[cual])} onPress={() => cambiarLado(cual, -1)} disabled={valor <= 0}>
                  <Minus size={IconSize.inline} strokeWidth={IconStroke} color={valor <= 0 ? theme.textTertiary : theme.text} />
                </IconButton>
                <AppText variant="bodyStrong" tabular style={styles.valor}>{`${valor} %`}</AppText>
                <IconButton label={r.cropMore(r.cropSides[cual])} onPress={() => cambiarLado(cual, 1)} disabled={valor >= RECORTE_MAXIMO * 100}>
                  <Plus size={IconSize.inline} strokeWidth={IconStroke} color={valor >= RECORTE_MAXIMO * 100 ? theme.textTertiary : theme.text} />
                </IconButton>
              </View>
            );
          })}
        </>
      ) : null}
      <SwitchRow label={r.splitPages} value={vista.partir} onValueChange={(v) => onCambiar({ ...vista, partir: v })} />
      <AppText variant="caption" color="textSecondary">
        {r.splitPagesHint}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  valor: { minWidth: 52, textAlign: 'center' },
});
