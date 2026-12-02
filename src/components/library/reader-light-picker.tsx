import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, FieldButton, Segmented, TimePickerSheet } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useLanguage, useT } from '@/i18n';
import { formatMinutes } from '@/lib/dates';
import { BRILLOS, HORARIOS_DE_LUZ, INTENSIDADES_DE_LUZ, type Brillo } from '@/lib/library/reader-light';
import { usePreferencesStore } from '@/store/preferences-store';

/**
 * Brillo y luz cálida al leer (spec 13g, RF-BX5 – RF-BX6; T322), en la hoja "Lectura". El brillo baja solo dentro del
 * libro; la luz cálida pone un tono ámbar encima de cualquier tema, siempre, del atardecer al amanecer o en un horario.
 */
export function ReaderLightPicker() {
  const r = useT().library.reader;
  const idioma = useLanguage();
  const luz = usePreferencesStore((s) => s.readerLight);
  const setLuz = usePreferencesStore((s) => s.setReaderLight);
  const [eligiendo, setEligiendo] = useState<'desde' | 'hasta' | null>(null);
  return (
    <View style={styles.seccion}>
      <AppText variant="label">{r.brightness}</AppText>
      <Segmented
        label={r.brightness}
        options={BRILLOS.map((v) => ({ value: String(v) as `${Brillo}`, label: `${v} %` }))}
        value={String(luz.brillo) as `${Brillo}`}
        onChange={(v) => setLuz({ ...luz, brillo: Number(v) as Brillo })}
        fullWidth
      />
      <AppText variant="label">{r.warmLight}</AppText>
      <Segmented
        label={r.warmLight}
        options={HORARIOS_DE_LUZ.map((v) => ({ value: v, label: r.warmSchedules[v] }))}
        value={luz.horario}
        onChange={(v) => setLuz({ ...luz, horario: v })}
        fullWidth
      />
      {luz.horario !== 'off' ? (
        <Segmented
          label={r.warmIntensity}
          options={INTENSIDADES_DE_LUZ.map((v) => ({ value: v, label: r.warmIntensities[v] }))}
          value={luz.intensidad}
          onChange={(v) => setLuz({ ...luz, intensidad: v })}
          fullWidth
        />
      ) : null}
      {luz.horario === 'custom' ? (
        <View style={styles.horas}>
          <View style={styles.flex}>
            <FieldButton label={r.warmFrom} value={formatMinutes(luz.desde, idioma)} onPress={() => setEligiendo('desde')} />
          </View>
          <View style={styles.flex}>
            <FieldButton label={r.warmTo} value={formatMinutes(luz.hasta, idioma)} onPress={() => setEligiendo('hasta')} />
          </View>
        </View>
      ) : null}
      {luz.horario === 'sunset' ? (
        <AppText variant="caption" color="textSecondary">
          {r.warmSunsetHint}
        </AppText>
      ) : null}
      <TimePickerSheet
        visible={eligiendo !== null}
        title={eligiendo === 'hasta' ? r.warmTo : r.warmFrom}
        value={eligiendo === 'hasta' ? luz.hasta : luz.desde}
        onClose={() => setEligiendo(null)}
        onSelect={(minutos) => {
          if (eligiendo) setLuz({ ...luz, [eligiendo]: minutos });
          setEligiendo(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.sm },
  horas: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
