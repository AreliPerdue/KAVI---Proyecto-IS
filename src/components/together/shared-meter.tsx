import { StyleSheet, View } from 'react-native';

import { Barra } from '@/components/together/challenge-parts';
import { AppText, ColorDot } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { MarcadorVs, Medidor } from '@/lib/together/progress';
import type { ChallengeUnit } from '@/types/domain';

const MARCAS = [0.25, 0.5, 0.75] as const;
const pct = (f: number) => Math.round(f * 100);

/**
 * Medidor compartido del modo Juntos (spec 14, RF-TG20): una barra que se llena con lo que suman los dos, el aporte
 * de cada quien en su color de persona (RF-S15) y marcas al 25, 50 y 75 % (el 100 % es el final). El color no es la
 * única pista: debajo va cada nombre con su aporte.
 */
export function SharedMeter({
  medidor,
  unit,
  nombre,
  colorDe,
  compacto = false,
}: {
  medidor: Medidor;
  unit: ChallengeUnit;
  nombre: (id: string) => string;
  colorDe: (id: string) => string;
  /** En la tarjeta: sin la regla de porcentajes. */
  compacto?: boolean;
}) {
  const theme = useTheme();
  const tx = useT();
  const mt = tx.together.meter;
  const u = tx.together.units[unit];
  // Lo que pasa de la meta no cabe en la barra: se reparte en proporción a lo que puso cada quien.
  const escala = Math.max(medidor.total, medidor.meta);
  const aportes = medidor.aportes.map((a) => `${nombre(a.user_id)}: ${u(a.valor)}`).join(', ');
  const lleno = medidor.total >= medidor.meta;

  return (
    <View style={styles.medidor} accessible accessibilityLabel={mt.a11y(u(medidor.total), u(medidor.meta), pct(medidor.fraccion), aportes)}>
      <View style={styles.renglon}>
        <AppText variant="label" tabular>
          {mt.filled(u(medidor.total), u(medidor.meta))}
        </AppText>
        <AppText variant="label" color={lleno ? 'text' : 'textSecondary'} tabular>
          {lleno ? mt.full : mt.percent(pct(medidor.fraccion))}
        </AppText>
      </View>
      <View style={[styles.pista, { backgroundColor: theme.surfaceAlt }]}>
        {medidor.aportes.map((a) =>
          a.valor > 0 ? <View key={a.user_id} style={[styles.tramo, { flexGrow: a.valor, backgroundColor: colorDe(a.user_id) }]} /> : null,
        )}
        {escala > medidor.total ? <View style={[styles.tramo, { flexGrow: escala - medidor.total }]} /> : null}
        {MARCAS.map((m) => (
          <View key={m} style={[styles.marca, { left: `${m * 100}%`, backgroundColor: theme.surface }]} />
        ))}
      </View>
      {compacto ? null : (
        <View style={styles.regla}>
          {MARCAS.map((m) => (
            <AppText key={m} variant="caption" color="textTertiary" tabular style={[styles.etiqueta, { left: `${m * 100}%` }]}>
              {mt.percent(pct(m))}
            </AppText>
          ))}
        </View>
      )}
      <View style={styles.leyenda}>
        {medidor.aportes.map((a) => (
          <View key={a.user_id} style={styles.persona}>
            <ColorDot hex={colorDe(a.user_id)} background={theme.surface} />
            <AppText variant="caption" color="textSecondary" tabular>
              {nombre(a.user_id)} · {u(a.valor)}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Marcador del VS (RF-TG6): qué porcentaje de **su propia** meta lleva cada quien, nunca quién hizo más. Dice quién va
 * arriba o si van parejo.
 */
export function VsBoard({
  marcador,
  yo,
  nombre,
  colorDe,
}: {
  marcador: MarcadorVs;
  yo: string;
  nombre: (id: string) => string;
  colorDe: (id: string) => string;
}) {
  const tx = useT();
  const b = tx.together.board;
  const [a, z] = marcador;
  let lider: string | null = null;
  if (a && z) {
    const pa = pct(a.puntos);
    const pz = pct(z.puntos);
    if (pa === pz) lider = b.tie;
    else {
      const arriba = pa > pz ? a : z;
      lider = arriba.user_id === yo ? b.youLead : b.leads(nombre(arriba.user_id));
    }
  }
  return (
    <View style={styles.medidor}>
      {lider ? (
        <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
          {lider}
        </AppText>
      ) : null}
      {marcador.map((m) => (
        <View key={m.user_id} style={styles.fila} accessible accessibilityLabel={b.score(nombre(m.user_id), pct(m.puntos))}>
          <View style={styles.renglon}>
            <AppText variant="label" numberOfLines={1} style={styles.flex}>
              {nombre(m.user_id)}
            </AppText>
            <AppText variant="caption" color="textSecondary" tabular>
              {tx.together.meter.percent(pct(m.puntos))}
            </AppText>
          </View>
          <Barra fraccion={m.puntos} color={colorDe(m.user_id)} />
        </View>
      ))}
      <AppText variant="caption" color="textTertiary">
        {tx.together.vsHint}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  medidor: { gap: Spacing.sm },
  renglon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  pista: { flexDirection: 'row', height: 16, borderRadius: Radius.full, borderCurve: 'continuous', overflow: 'hidden' },
  tramo: { flexBasis: 0, height: '100%' },
  marca: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1 },
  regla: { height: 16 },
  etiqueta: { position: 'absolute', top: 0, width: 48, marginLeft: -24, textAlign: 'center' },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.lg, rowGap: Spacing.xs },
  persona: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  fila: { gap: Spacing.xs },
  flex: { flex: 1 },
});
