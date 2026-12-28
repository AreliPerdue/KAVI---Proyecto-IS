import { Check, Crown, Flame, Minus, Plus, Trophy, Undo2, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Barra } from '@/components/together/challenge-parts';
import { AppText, Avatar, Button, IconButton } from '@/components/ui';
import { ICONO_DE_MOVIMIENTO, esTipoDeCheckin } from '@/constants/together-moves';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Persona } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { textOn } from '@/lib/color';
import { formatDayTitle, fromDayKey, weekdayLabels } from '@/lib/dates';
import type { DiaDelReto, DiaEnCirculo, MinutosDelDia, RegistrosDeAlguien, ResumenDeRacha } from '@/lib/together/progress';
import type { ChallengeCheckin } from '@/types/domain';

/**
 * Cómo se ve el avance de un reto (spec 14, RF-TG32 – RF-TG37). Solo dibujan: los números salen de
 * `lib/together/progress`. Nada aquí regaña: un día vacío es solo un círculo vacío.
 */

/** "Día 22 de 60" con su barra; sin fin, solo "Día 22" (RF-TG34). */
export function DayOfChallenge({ dia }: { dia: DiaDelReto }) {
  const theme = useTheme();
  const p = useT().together.progress;
  return (
    <View style={styles.dia}>
      <AppText variant="bodyStrong" tabular>
        {dia.total ? p.dayOf(dia.dia, dia.total) : p.day(dia.dia)}
      </AppText>
      {dia.fraccion !== null ? <Barra fraccion={dia.fraccion} color={theme.ink} /> : null}
    </View>
  );
}

/** Racha · Días juntos · Mejor (RF-TG33). Si el pal no ha entrado, solo mis días. */
export function StreakTiles({ resumen }: { resumen: ResumenDeRacha }) {
  const theme = useTheme();
  const tx = useT();
  const p = tx.together.progress;
  // El número va grande y la unidad chica al lado: "3 semanas" entero no cabe en un tercio de teléfono.
  const recuadros = resumen.juntos
    ? [
        { clave: 'racha', Icono: Flame, valor: resumen.racha ?? 0, unidad: p.weeksUnit(resumen.racha ?? 0), etiqueta: p.streak },
        { clave: 'dias', Icono: Users, valor: resumen.dias, unidad: null, etiqueta: p.daysTogether },
        { clave: 'mejor', Icono: Trophy, valor: resumen.mejor ?? 0, unidad: p.weeksUnit(resumen.mejor ?? 0), etiqueta: p.best },
      ]
    : [{ clave: 'dias', Icono: Check, valor: resumen.dias, unidad: null, etiqueta: p.yourDays }];
  return (
    <View style={styles.recuadros}>
      {recuadros.map(({ clave, Icono, valor, unidad, etiqueta }) => (
        <View
          key={clave}
          style={[styles.recuadro, { backgroundColor: theme.surfaceAlt }]}
          accessible
          accessibilityLabel={`${etiqueta}: ${valor}${unidad ? ` ${unidad}` : ''}`}>
          <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
          <View style={styles.cifra}>
            <AppText variant="heading" tabular>
              {valor}
            </AppText>
            {unidad ? (
              <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.encoger}>
                {unidad}
              </AppText>
            ) : null}
          </View>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {etiqueta}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** Los siete días de la semana de una persona (RF-TG32). `compacto` es la versión de la tarjeta del reto. */
export function WeekCircles({ dias, color, nombre, compacto = false }: { dias: readonly DiaEnCirculo[]; color: string; nombre: string; compacto?: boolean }) {
  const theme = useTheme();
  const lang = useLanguage();
  const p = useT().together.progress;
  const letras = weekdayLabels(lang);
  const tam = compacto ? 20 : 32;
  const hechos = dias.filter((d) => d.estado === 'hecho').length;
  return (
    <View style={[styles.circulos, compacto ? styles.circulosCompactos : null]} accessible={compacto} accessibilityLabel={compacto ? p.weekA11y(nombre, hechos) : undefined}>
      {dias.map((d, i) => {
        const lleno = d.estado === 'hecho';
        const estado = `${p.states[d.estado]}${d.hoy ? `, ${p.today}` : ''}`;
        return (
          <View
            key={d.dia}
            style={styles.diaCirculo}
            accessible={!compacto}
            accessibilityLabel={compacto ? undefined : p.circleA11y(formatDayTitle(fromDayKey(d.dia), lang), estado)}>
            <View
              style={[
                styles.circulo,
                { width: tam, height: tam, borderColor: d.hoy ? theme.ink : theme.border, borderWidth: d.hoy ? 2 : 1 },
                lleno ? { backgroundColor: color, borderColor: d.hoy ? theme.ink : color } : null,
                d.estado === 'fuera' ? styles.fuera : null,
              ]}>
              {lleno ? <Check size={compacto ? 12 : 16} strokeWidth={3} color={textOn(color)} /> : null}
              {d.estado === 'pausa' ? <Minus size={compacto ? 12 : 16} strokeWidth={IconStroke} color={theme.textTertiary} /> : null}
            </View>
            {compacto ? null : (
              <AppText variant="caption" color={d.hoy ? 'text' : 'textTertiary'}>
                {letras[i]}
              </AppText>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** "Hoy ya te moviste": lo de hoy, deshacer lo hecho a mano y seguir registrando (RF-TG35). */
export function TodayCard({
  registros,
  onDeshacer,
  onMas,
  ocupado,
}: {
  registros: readonly ChallengeCheckin[];
  onDeshacer: (c: ChallengeCheckin) => void;
  onMas: () => void;
  ocupado: boolean;
}) {
  const theme = useTheme();
  const tx = useT();
  const p = tx.together.progress;
  const lg = tx.together.log;
  return (
    <View style={[styles.hoy, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.renglon}>
        <Check size={IconSize.action} strokeWidth={IconStroke} color={theme.success} />
        <AppText variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {p.todayTitle}
        </AppText>
      </View>
      {registros.map((c) => {
        const tipo = esTipoDeCheckin(c.activity_type) ? c.activity_type : 'other';
        const Icono = ICONO_DE_MOVIMIENTO[tipo];
        const que = [tx.together.moves[tipo], c.minutes ? lg.minutes(c.minutes) : null, c.reps ? lg.reps(c.reps) : null].filter(Boolean).join(' · ');
        return (
          <View key={c.id} style={styles.renglon}>
            <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
            <View style={styles.flex}>
              <AppText variant="label">{que}</AppText>
              {c.source !== 'manual' ? (
                <AppText variant="caption" color="textTertiary">
                  {c.source === 'health' ? p.fromHealth : p.fromKavi}
                </AppText>
              ) : null}
            </View>
            {c.source === 'manual' ? (
              <IconButton label={p.undoA11y(que)} onPress={() => onDeshacer(c)} disabled={ocupado}>
                <Undo2 size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
              </IconButton>
            ) : null}
          </View>
        );
      })}
      <Button
        title={p.moreToday}
        variant="secondary"
        icon={<Plus size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
        onPress={onMas}
        disabled={ocupado}
      />
    </View>
  );
}

/** Cuántos registros lleva cada quien; en VS, corona a quien va arriba por porcentaje (RF-TG36). */
export function CheckinCounts({
  filas,
  lider,
  persona,
  nombre,
}: {
  filas: readonly RegistrosDeAlguien[];
  lider: string | null;
  persona: (id: string) => Persona;
  nombre: (id: string) => string;
}) {
  const theme = useTheme();
  const p = useT().together.progress;
  return (
    <>
      {filas.map((f) => {
        const quien = nombre(f.user_id);
        const per = persona(f.user_id);
        const arriba = lider === f.user_id;
        return (
          <View
            key={f.user_id}
            style={styles.renglon}
            accessible
            accessibilityLabel={`${quien}${arriba ? `, ${p.ahead}` : ''}: ${p.countsRow(f.total, f.semana)}`}>
            <Avatar profile={{ username: per.username ?? quien, display_name: quien, avatar_url: per.avatar_url }} size={32} />
            <View style={styles.flex}>
              <View style={styles.renglon}>
                <AppText variant="label" numberOfLines={1} style={styles.encoger}>
                  {quien}
                </AppText>
                {arriba ? <Crown size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} /> : null}
              </View>
              <AppText variant="caption" color="textSecondary" tabular>
                {p.countsRow(f.total, f.semana)}
              </AppText>
            </View>
          </View>
        );
      })}
    </>
  );
}

const ALTO_BARRAS = 72;

/** Minutos de cada día de la semana, apilados en el color de cada quien (RF-TG37). */
export function WeekBars({ dias, colorDe, nombre }: { dias: readonly MinutosDelDia[]; colorDe: (id: string) => string; nombre: (id: string) => string }) {
  const theme = useTheme();
  const lang = useLanguage();
  const tx = useT();
  const p = tx.together.progress;
  const letras = weekdayLabels(lang);
  const max = Math.max(...dias.map((d) => d.total));
  if (max === 0) return <AppText color="textSecondary">{p.noMinutes}</AppText>;
  return (
    <View style={styles.barras}>
      {dias.map((d, i) => {
        const partes = d.porPersona.map((x) => `${nombre(x.user_id)} ${tx.together.log.minutes(x.minutos)}`).join(', ');
        return (
          <View key={d.dia} style={styles.columnaBarra} accessible accessibilityLabel={p.minutesA11y(formatDayTitle(fromDayKey(d.dia), lang), partes)}>
            <AppText variant="caption" color="textTertiary" tabular>
              {d.total > 0 ? d.total : ' '}
            </AppText>
            <View style={[styles.pistaBarra, { height: ALTO_BARRAS, backgroundColor: theme.surfaceAlt }]}>
              {d.porPersona
                .filter((x) => x.minutos > 0)
                .map((x) => (
                  <View key={x.user_id} style={{ height: (x.minutos / max) * ALTO_BARRAS, backgroundColor: colorDe(x.user_id) }} />
                ))}
            </View>
            <AppText variant="caption" color="textTertiary">
              {letras[i]}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dia: { gap: Spacing.xs },
  recuadros: { flexDirection: 'row', gap: Spacing.sm },
  cifra: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.xs },
  recuadro: { flex: 1, gap: 2, padding: Spacing.md, borderRadius: Radius.md, borderCurve: 'continuous' },
  circulos: { flexDirection: 'row', justifyContent: 'space-between' },
  circulosCompactos: { justifyContent: 'flex-start', gap: Spacing.xs },
  diaCirculo: { alignItems: 'center', gap: Spacing.xs },
  circulo: { borderRadius: Radius.full, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  fuera: { opacity: 0.35 },
  hoy: { gap: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderRadius: Radius.md, borderCurve: 'continuous' },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1, gap: 2 },
  encoger: { flexShrink: 1 },
  barras: { flexDirection: 'row', gap: Spacing.xs },
  columnaBarra: { flex: 1, alignItems: 'center', gap: Spacing.xs },
  // La barra crece desde abajo: los tramos se apilan al fondo de la pista.
  pistaBarra: { width: '100%', maxWidth: 28, justifyContent: 'flex-end', borderRadius: Radius.sm, borderCurve: 'continuous', overflow: 'hidden' },
});
