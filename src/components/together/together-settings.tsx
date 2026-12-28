import { BellOff, BellRing, HandHeart, Moon, Sunrise, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { SettingsGroup, SettingsRow, TimePickerSheet, Toggle } from '@/components/ui';
import { IconSize, IconStroke } from '@/constants/theme';
import { useEnablePush } from '@/hooks/use-push';
import { useTheme } from '@/hooks/use-theme';
import { useChallenges, usePeopleInChallenges, useSaveTogetherSettings, useTogetherSettings } from '@/hooks/use-together';
import { useLanguage, useT } from '@/i18n';
import { formatClock } from '@/lib/dates';
import { notificationPermissionGranted, notificationsAvailable } from '@/lib/notifications';
import { aHora, aMinutos, ajustesDeOmision, alternar, zonaDelDispositivo } from '@/lib/together/notifications';
import { useAuth, useSnackbar } from '@/providers';
import type { TogetherSettings as Ajustes } from '@/types/domain';

/**
 * Fitness → Ajustes → Together (spec 14, RF-TG28): empujoncitos sí o no, horas de silencio en mi zona y silenciar a
 * un pal o un reto sin salirse. Se guarda en la cuenta, no en el dispositivo: el servidor lo lee al crear avisos.
 */
export function TogetherSettings() {
  const theme = useTheme();
  const tx = useT();
  const lang = useLanguage();
  const s = tx.together.settings;
  const { userId } = useAuth();
  const ajustes = useTogetherSettings();
  const guardar = useSaveTogetherSettings();
  const retos = useChallenges();
  const persona = usePeopleInChallenges();
  const [hora, setHora] = useState<'quiet_start' | 'quiet_end' | null>(null);
  const a: Ajustes = ajustes.data ?? ajustesDeOmision();
  const icono = (Icono: typeof Moon) => <Icono size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />;

  const { pals, vivos } = useMemo(() => {
    const todos = retos.data ?? [];
    const ids = new Set<string>();
    for (const r of todos) for (const p of r.participants) if (p.user_id !== userId) ids.add(p.user_id);
    return { pals: [...ids], vivos: todos.filter((r) => r.status === 'active') };
  }, [retos.data, userId]);

  const cambiar = (cambios: Partial<Ajustes>) => guardar.mutate(cambios);
  // Las horas de silencio son de mi zona: al tocarlas se toma la del dispositivo.
  const ponerHora = (campo: 'quiet_start' | 'quiet_end', minutos: number) => cambiar({ [campo]: aHora(minutos), time_zone: zonaDelDispositivo() });

  return (
    <>
      <PushRow />
      <SettingsGroup title={s.title} footer={s.quietHint(a.time_zone)}>
        <SettingsRow
          icon={icono(HandHeart)}
          label={s.nudges}
          hint={s.nudgesHint}
          right={<Toggle label={s.nudges} value={a.nudges} onValueChange={(v) => cambiar({ nudges: v })} />}
        />
        <SettingsRow icon={icono(Moon)} label={s.quietFrom} value={formatClock(a.quiet_start, lang)} onPress={() => setHora('quiet_start')} />
        <SettingsRow icon={icono(Sunrise)} label={s.quietTo} value={formatClock(a.quiet_end, lang)} onPress={() => setHora('quiet_end')} />
      </SettingsGroup>

      <SettingsGroup title={s.mutedPals} footer={pals.length + vivos.length > 0 ? s.muteFooter : undefined}>
        {pals.length === 0 ? (
          <SettingsRow icon={icono(Users)} label={s.noPals} />
        ) : (
          pals.map((id) => {
            const nombre = persona(id).nombre;
            return (
              <SettingsRow
                key={id}
                icon={icono(Users)}
                label={nombre}
                right={
                  <Toggle
                    label={s.mutedA11y(nombre)}
                    value={a.muted_pals.includes(id)}
                    onValueChange={() => cambiar({ muted_pals: alternar(a.muted_pals, id) })}
                  />
                }
              />
            );
          })
        )}
      </SettingsGroup>

      {vivos.length > 0 ? (
        <SettingsGroup title={s.mutedChallenges}>
          {vivos.map((r) => (
            <SettingsRow
              key={r.id}
              icon={icono(BellOff)}
              label={r.name}
              right={
                <Toggle
                  label={s.mutedChallengeA11y(r.name)}
                  value={a.muted_challenges.includes(r.id)}
                  onValueChange={() => cambiar({ muted_challenges: alternar(a.muted_challenges, r.id) })}
                />
              }
            />
          ))}
        </SettingsGroup>
      ) : null}

      <TimePickerSheet
        visible={hora !== null}
        value={aMinutos(hora === 'quiet_end' ? a.quiet_end : a.quiet_start)}
        title={hora === 'quiet_end' ? s.quietTo : s.quietFrom}
        onClose={() => setHora(null)}
        onSelect={(minutos) => {
          if (hora) ponerHora(hora, minutos);
          setHora(null);
        }}
      />
    </>
  );
}

/**
 * "Avisos en el teléfono" (RF-TG26): por ahora solo en Android. El permiso se pide aquí, cuando la persona lo decide,
 * no por sorpresa. En web y iOS los avisos se quedan en la lista, así que la fila no aparece.
 */
function PushRow() {
  const theme = useTheme();
  const tx = useT();
  const p = tx.together.push;
  const showSnackbar = useSnackbar();
  const activar = useEnablePush();
  const disponible = Platform.OS === 'android' && notificationsAvailable();
  const [activo, setActivo] = useState<boolean | null>(null);
  const [pidiendo, setPidiendo] = useState(false);

  useEffect(() => {
    if (!disponible) return;
    let vivo = true;
    void notificationPermissionGranted().then((ok) => {
      if (vivo) setActivo(ok === true);
    });
    return () => {
      vivo = false;
    };
  }, [disponible]);

  if (!disponible) return null;

  const encender = async () => {
    setPidiendo(true);
    const ok = await activar();
    setPidiendo(false);
    setActivo(ok);
    showSnackbar({ message: ok ? p.enabled : p.denied });
  };

  return (
    <SettingsGroup footer={p.phoneHint}>
      <SettingsRow
        icon={<BellRing size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
        label={p.phone}
        value={activo ? p.on : activo === false ? p.enable : undefined}
        onPress={activo === false && !pidiendo ? encender : undefined}
      />
    </SettingsGroup>
  );
}

