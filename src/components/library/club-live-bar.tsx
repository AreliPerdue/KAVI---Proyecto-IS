import { ChevronDown, LogOut, Radio, UserRound, UserRoundCog, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionRow, AppText, Sheet } from '@/components/ui';
import { IconSize, IconStroke, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { luminance } from '@/lib/color';
import { enLaSesion } from '@/lib/library/club-live';
import type { Autor } from '@/lib/library/club-annotations';
import type { PresenteEnVivo } from '@/types/domain';

type Vivo = {
  presentes: readonly PresenteEnVivo[];
  hay: boolean;
  enSesion: boolean;
  siguiendo: boolean;
  lider: PresenteEnVivo | null;
  yoDirijo: boolean;
  unirme: () => void;
  salir: () => void;
  pasarMando: (para: string) => void;
  soltarme: () => void;
  seguir: () => void;
};

/**
 * La sesión en vivo del club, en una pastilla arriba a la derecha del libro (spec 13f, RF-BC10 – RF-BC14; T309).
 * Es chica para no tapar la página: si alguien lee en vivo y yo no, tocarla me une; dentro, dice quién está (sus
 * iniciales en su color) y quién dirige, y tocarla abre las opciones: seguir o leer por mi cuenta, pasar el mando
 * (si dirijo) y salir.
 */
export function ClubLiveBar({ vivo, autores, yo }: { vivo: Vivo; autores: ReadonlyMap<string, Autor>; yo: string | null }) {
  const theme = useTheme();
  const t = useT().library.clubs.live;
  const [hoja, setHoja] = useState<'opciones' | 'mando' | null>(null);
  if (!vivo.hay) return null;
  const dentro = enLaSesion(vivo.presentes);
  const nombreDe = (p: PresenteEnVivo) => autores.get(p.id)?.nombre ?? p.nombre;
  const lider = vivo.lider;
  const pastilla = (pressed: boolean) => [styles.pastilla, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface, borderColor: theme.border }];

  if (!vivo.enSesion) {
    const quien = lider ? t.someoneLive(nombreDe(lider)) : t.inSession;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${quien}. ${t.join}`} onPress={vivo.unirme} style={({ pressed }) => pastilla(pressed)}>
        <Radio size={IconSize.inline} strokeWidth={IconStroke} color={theme.today} />
        <AppText variant="label" style={styles.texto} numberOfLines={1}>
          {quien}
        </AppText>
        <View style={[styles.unirme, { backgroundColor: theme.ink }]}>
          <AppText variant="label" color="onInk">
            {t.join}
          </AppText>
        </View>
      </Pressable>
    );
  }

  const estado = vivo.yoDirijo ? t.youLead : lider ? t.leads(nombreDe(lider)) : t.inSession;
  const cerrar = () => setHoja(null);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${estado}. ${t.people(dentro.map(nombreDe).join(', '))}`}
        accessibilityHint={t.options}
        onPress={() => setHoja('opciones')}
        style={({ pressed }) => pastilla(pressed)}>
        <View style={styles.caras}>
          {dentro.slice(0, 3).map((p) => {
            const color = autores.get(p.id)?.color ?? theme.textSecondary;
            return (
              <View key={p.id} style={[styles.cara, { backgroundColor: color, borderColor: p.id === lider?.id ? theme.today : theme.surface }]}>
                <Text style={[styles.inicial, { color: luminance(color) > 0.18 ? '#131313' : '#F2F2F2' }]}>{(nombreDe(p) || '?').slice(0, 1).toUpperCase()}</Text>
              </View>
            );
          })}
        </View>
        <AppText variant="label" style={styles.texto} numberOfLines={1}>
          {estado}
        </AppText>
        <ChevronDown size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
      </Pressable>
      <Sheet visible={hoja === 'opciones'} onClose={cerrar} title={estado}>
        <AppText variant="label" color="textSecondary" style={styles.quienes}>
          {t.people(dentro.map(nombreDe).join(', '))}
        </AppText>
        {!vivo.yoDirijo && lider ? (
          <ActionRow
            icon={vivo.siguiendo ? <UserRound size={IconSize.action} strokeWidth={IconStroke} color={theme.text} /> : <Users size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />}
            label={vivo.siguiendo ? t.own : t.follow(nombreDe(lider))}
            onPress={() => {
              cerrar();
              if (vivo.siguiendo) vivo.soltarme();
              else vivo.seguir();
            }}
          />
        ) : null}
        {vivo.yoDirijo && dentro.length > 1 ? (
          <ActionRow icon={<UserRoundCog size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />} label={t.handOff} onPress={() => setHoja('mando')} />
        ) : null}
        <ActionRow
          icon={<LogOut size={IconSize.action} strokeWidth={IconStroke} color={theme.danger} />}
          label={t.leave}
          color="danger"
          onPress={() => {
            cerrar();
            vivo.salir();
          }}
        />
      </Sheet>
      <Sheet visible={hoja === 'mando'} onClose={cerrar} title={t.handOffTitle}>
        {dentro
          .filter((p) => p.id !== yo)
          .map((p) => (
            <ActionRow
              key={p.id}
              icon={<View style={[styles.punto, { backgroundColor: autores.get(p.id)?.color ?? theme.textSecondary }]} />}
              label={nombreDe(p)}
              onPress={() => {
                cerrar();
                vivo.pasarMando(p.id);
              }}
            />
          ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  pastilla: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: MinTouchTarget,
    maxWidth: 320,
    borderWidth: 1,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    boxShadow: '0 4px 16px rgba(22,23,26,0.08)',
  },
  texto: { flexShrink: 1 },
  unirme: { borderRadius: Radius.full, borderCurve: 'continuous', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  quienes: { paddingBottom: Spacing.sm },
  caras: { flexDirection: 'row', paddingLeft: 6 },
  cara: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, marginLeft: -6, alignItems: 'center', justifyContent: 'center' },
  inicial: { fontSize: 12, fontWeight: '700' },
  punto: { width: 16, height: 16, borderRadius: 8 },
});
