import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Bell,
  BookOpen,
  BellOff,
  CalendarSearch,
  ChartNoAxesColumn,
  Info,
  Languages,
  KeyRound,
  LogOut,
  Clock,
  Cake,
  Flag,
  Dumbbell,
  Eye,
  Palette,
  Pencil,
  Repeat2,
  SunMoon,
  Users,
  ShieldCheck,
  UserX,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';

import { DeleteAccountSheet } from '@/components/account/delete-account-sheet';
import { usePreferencesStore } from '@/store/preferences-store';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Chip,
  DateInputSheet,
  ErrorState,
  LoadingState,
  Screen,
  Segmented,
  SettingsGroup,
  SettingsRow,
  Sheet,
  TextField,
  Toggle,
} from '@/components/ui';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useActivitiesRange } from '@/hooks/use-activities-range';
import { useChangePassword, useHasPassword, useSignIn, useSignOut } from '@/hooks/use-auth-actions';
import { useColorVision, useSaveColorVision } from '@/hooks/use-color-vision';
import { useContacts } from '@/hooks/use-connections';
import { useMyProfile, useUpdateMyProfile } from '@/hooks/use-profile';
import { useIsAdmin } from '@/hooks/use-admin';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';
import { useThemes } from '@/hooks/use-themes';
import { useWorkouts } from '@/hooks/use-workouts';
import { NOBIS, nobiIdDesde, nobiUrl } from '@/constants/nobi';
import { formatDayAndMonth, fromDayKey, rangeForView, toDayKey } from '@/lib/dates';
import { env } from '@/lib/env';
import { notificationPermissionGranted } from '@/lib/notifications';
import { changePasswordSchema, type ChangePasswordValues, profileSchema, type ProfileValues } from '@/lib/schemas/auth';
import { useAuth, useConfirm, useSnackbar } from '@/providers';
import { StackedModuleBack } from '@/components/navigation/stacked-module';
import { useModuleNav } from '@/hooks/use-modules';
import { useLanguage, useT } from '@/i18n';

const PROFILE_MAX_WIDTH = 560;

const DEMO_SWITCH = [
  { email: 'demo@kavi.app', label: 'Demo' },
  { email: 'ana@kavi.app', label: 'Ana Torres' },
  { email: 'luis@kavi.app', label: 'Luis Mena' },
  { email: 'maria@kavi.app', label: 'María García' },
];

/** Permiso de notificaciones: `undefined` mientras se consulta, `null` si no aplica. */
function useNotificationPermission(): boolean | null | undefined {
  const [granted, setGranted] = useState<boolean | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void notificationPermissionGranted().then((value) => {
      if (alive) setGranted(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return granted;
}

function StatTile({ value, label }: { value: number; label: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label}`}
      style={[styles.stat, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <AppText variant="title" tabular>
        {value}
      </AppText>
      <AppText variant="caption" color="textSecondary" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

/** Perfil y ajustes: identidad, resumen y accesos agrupados (RF-A6). */
export default function ProfileScreen() {
  const theme = useTheme();
  // Los Nobis traen el fondo pintado: la versión que se pinta depende del esquema.
  const scheme = useResolvedScheme();
  const timeFormat = usePreferencesStore((s) => s.timeFormat);
  const setTimeFormat = usePreferencesStore((s) => s.setTimeFormat);
  const appearance = usePreferencesStore((s) => s.appearance);
  const setAppearance = usePreferencesStore((s) => s.setAppearance);
  // El daltonismo vive en la cuenta (T387): el interruptor lo guarda ahí.
  const ajusteDeVision = useColorVision();
  const guardarVision = useSaveColorVision();
  const colorblind = ajusteDeVision.activo;
  const setColorblind = (activo: boolean) => guardarVision.mutate({ ...ajusteDeVision, activo });
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const readingLanguages = usePreferencesStore((s) => s.readingLanguages);
  const setReadingLanguages = usePreferencesStore((s) => s.setReadingLanguages);
  const tx = useT();
  const lang = useLanguage();
  const showWorkouts = usePreferencesStore((s) => s.showWorkouts);
  const setShowWorkouts = usePreferencesStore((s) => s.setShowWorkouts);
  const showBirthdays = usePreferencesStore((s) => s.showBirthdays);
  const setShowBirthdays = usePreferencesStore((s) => s.setShowBirthdays);
  const holidaysMx = usePreferencesStore((s) => s.holidaysMx);
  const holidaysUs = usePreferencesStore((s) => s.holidaysUs);
  const setHolidays = usePreferencesStore((s) => s.setHolidays);
  const [pickingBirthday, setPickingBirthday] = useState(false);
  const router = useRouter();
  const { abrir: abrirModulo } = useModuleNav();
  const confirm = useConfirm();
  const showSnackbar = useSnackbar();
  const { user } = useAuth();
  const [eliminando, setEliminando] = useState(false);
  const profile = useMyProfile();
  const isAdmin = useIsAdmin();
  const update = useUpdateMyProfile();
  const signOut = useSignOut();
  const signIn = useSignIn();
  const themes = useThemes();
  const contacts = useContacts();
  const workouts = useWorkouts();
  const notifications = useNotificationPermission();
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const changePassword = useChangePassword();
  // Quien solo entra con Google no tiene contraseña que cambiar (RF-A14): se le dice cómo crear una.
  const tieneContrasena = useHasPassword();

  const monthRange = useMemo(() => rangeForView('month', new Date()), []);
  const monthActivities = useActivitiesRange(monthRange);

  const ownThemes = (themes.data ?? []).filter((t) => !t.is_system).length;
  const acceptedContacts = (contacts.data ?? []).filter((c) => c.kind === 'accepted').length;
  const monthCount = monthActivities.data?.length ?? 0;
  const workoutCount = workouts.data?.length ?? 0;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const { control, handleSubmit, reset, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: '', username: '' },
  });

  useEffect(() => {
    if (profile.data) reset({ displayName: profile.data.display_name ?? '', username: profile.data.username });
  }, [profile.data, reset]);

  const onSubmit = handleSubmit((values) =>
    update.mutate(
      { display_name: values.displayName, username: values.username },
      {
        onSuccess: () => {
          setEditing(false);
          showSnackbar({ message: tx.profile.updated });
        },
      },
    ),
  );

  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  });

  const submitPassword = passwordForm.handleSubmit((values) =>
    changePassword.mutate(
      { email: user?.email ?? '', currentPassword: values.currentPassword, newPassword: values.password },
      {
        onSuccess: () => {
          setChangingPassword(false);
          passwordForm.reset();
          showSnackbar({ message: tx.profile.passwordUpdated });
        },
      },
    ),
  );

  const openPasswordSheet = () => {
    changePassword.reset();
    passwordForm.reset();
    setEditing(false);
    setChangingPassword(true);
  };

  const confirmSignOut = async () => {
    const ok = await confirm({
      title: tx.profile.signOut,
      message: tx.profile.signOutMessage,
      confirmLabel: tx.profile.signOut,
      destructive: true,
    });
    if (ok) signOut.mutate();
  };

  const notificationsRow = () => {
    if (notifications === null) {
      return (
        <SettingsRow
          icon={<BellOff size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />}
          label={tx.profile.reminders}
          hint={tx.profile.remindersWebHint}
          disabled
        />
      );
    }
    if (notifications === undefined) {
      return (
        <SettingsRow
          icon={<Bell size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.reminders}
          value="…"
          disabled
        />
      );
    }
    return (
      <SettingsRow
        icon={
          notifications ? (
            <Bell size={IconSize.inline} strokeWidth={IconStroke} color={theme.success} />
          ) : (
            <BellOff size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
          )
        }
        label={tx.profile.reminders}
        hint={notifications ? undefined : tx.profile.remindersOffHint}
        value={notifications ? tx.profile.on : tx.profile.off}
      />
    );
  };

  return (
    <Screen scroll maxWidth={PROFILE_MAX_WIDTH} contentStyle={styles.content}>
      <StackedModuleBack />
      <AppText variant="title" accessibilityRole="header">
        {tx.profile.title}
      </AppText>

      {profile.isPending ? <LoadingState label={tx.profile.loading} /> : null}
      {profile.isError ? <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} /> : null}

      {profile.data ? (
        <>
          {/* La identidad y todo lo editable de la cuenta viven en esta tarjeta. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx.profile.editProfileOf(profile.data.display_name ?? user?.email ?? '')}
            onPress={() => setEditing(true)}
            style={({ pressed }) => [
              styles.hero,
              { backgroundColor: theme.surface, borderColor: theme.border },
              pressed ? { backgroundColor: theme.surfaceAlt } : null,
            ]}>
            <Avatar profile={profile.data} size={64} />
            <View style={styles.heroText}>
              <AppText variant="heading" numberOfLines={1}>
                {profile.data.display_name ?? tx.profile.noName}
              </AppText>
              <AppText color="textSecondary" numberOfLines={1}>
                @{profile.data.username}
              </AppText>
              <AppText variant="caption" color="textTertiary" numberOfLines={1}>
                {user?.email}
              </AppText>
            </View>
            <View style={[styles.editBadge, { borderColor: theme.border }]}>
              <Pencil size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
            </View>
          </Pressable>

          <View style={styles.stats}>
            <StatTile value={monthCount} label={tx.profile.stats.month} />
            <StatTile value={acceptedContacts} label={tx.profile.stats.friends} />
            <StatTile value={ownThemes} label={tx.profile.stats.themes} />
            <StatTile value={workoutCount} label={tx.profile.stats.workouts} />
          </View>
        </>
      ) : null}

      <SettingsGroup title={tx.profile.calendarSection}>
        <SettingsRow
          icon={<Palette size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.myThemes}
          hint={tx.profile.myThemesHint}
          value={String(ownThemes)}
          onPress={() => router.push('/(app)/themes')}
        />
        <SettingsRow
          icon={<Users size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.friendsShared}
          value={String(acceptedContacts)}
          onPress={() => abrirModulo('shared')}
        />
        <SettingsRow
          icon={<CalendarSearch size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.availability}
          hint={tx.profile.availabilityHint}
          onPress={() => router.push('/(app)/shared/availability')}
        />
      </SettingsGroup>

      <SettingsGroup title={tx.profile.nobiSection} footer={tx.profile.nobiFooter}>
        <View style={styles.nobis}>
          {NOBIS.map((nobi) => {
            const elegido = nobiIdDesde(profile.data?.avatar_url) === nobi.id;
            return (
              <Pressable
                key={nobi.id}
                accessibilityRole="button"
                accessibilityLabel={tx.profile.nobiA11y(tx.colors[nobi.id] ?? nobi.label)}
                accessibilityState={{ selected: elegido }}
                disabled={update.isPending}
                onPress={() => {
                  // Volver a tocar el elegido lo quita y devuelve las iniciales.
                  update.mutate(
                    { avatar_url: elegido ? null : nobiUrl(nobi.id) },
                    { onSuccess: () => showSnackbar({ message: elegido ? tx.profile.nobiRemoved : tx.profile.nobiChosen((tx.colors[nobi.id] ?? nobi.label).toLowerCase()) }) },
                  );
                }}
                style={({ pressed }) => [
                  styles.nobi,
                  { borderColor: elegido ? theme.ink : 'transparent', backgroundColor: theme.surfaceAlt },
                  pressed ? { opacity: 0.75 } : null,
                ]}>
                <Image source={nobi.sources[scheme]} style={styles.nobiImagen} contentFit="cover" />
              </Pressable>
            );
          })}
        </View>
      </SettingsGroup>

      <SettingsGroup title={tx.profile.calendarShows}>
        <SettingsRow
          icon={<Dumbbell size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.workouts}
          hint={tx.profile.workoutsHint}
          right={<Toggle label={tx.profile.workoutsToggle} value={showWorkouts} onValueChange={setShowWorkouts} />}
        />
        <SettingsRow
          icon={<Cake size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.birthdays}
          hint={tx.profile.birthdaysHint}
          right={<Toggle label={tx.profile.birthdaysToggle} value={showBirthdays} onValueChange={setShowBirthdays} />}
        />
        {/* Días festivos (spec 04, RF-C22; T408). */}
        <SettingsRow
          icon={<Flag size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.holidaysMx}
          hint={tx.profile.holidaysMxHint}
          right={<Toggle label={tx.profile.holidaysMxToggle} value={holidaysMx} onValueChange={(v) => setHolidays('mx', v)} />}
        />
        <SettingsRow
          icon={<Flag size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.holidaysUs}
          hint={tx.profile.holidaysUsHint}
          right={<Toggle label={tx.profile.holidaysUsToggle} value={holidaysUs} onValueChange={(v) => setHolidays('us', v)} />}
        />
        <SettingsRow
          icon={<Cake size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.myBirthday}
          hint={profile.data?.birthday ? tx.profile.birthdaySetHint : tx.profile.birthdayUnsetHint}
          value={profile.data?.birthday ? formatDayAndMonth(fromDayKey(profile.data.birthday), lang) : tx.profile.choose}
          onPress={() => setPickingBirthday(true)}
        />
      </SettingsGroup>

      {/* Se escribe en vez de navegar el calendario: una fecha de nacimiento está a
          cientos de meses de hoy, y cada mes es un toque. */}
      <DateInputSheet
        visible={pickingBirthday}
        value={profile.data?.birthday ? fromDayKey(profile.data.birthday) : null}
        title={tx.profile.yourBirthday}
        maxDate={new Date()}
        onClose={() => setPickingBirthday(false)}
        onSelect={(fecha) => {
          setPickingBirthday(false);
          update.mutate(
            { birthday: toDayKey(fecha) },
            { onSuccess: () => showSnackbar({ message: tx.profile.birthdaySaved }) },
          );
        }}
      />

      <SettingsGroup title={tx.profile.presentation} footer={tx.profile.presentationFooter}>
        <SettingsRow
          icon={<SunMoon size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.appearance}
          hint={tx.profile.appearanceHint}
          below={
            <Segmented
              fullWidth
              label={tx.profile.appearance}
              options={[
                { value: 'system', label: tx.profile.appearanceOptions.system },
                { value: 'light', label: tx.profile.appearanceOptions.light },
                { value: 'dark', label: tx.profile.appearanceOptions.dark },
              ]}
              value={appearance}
              onChange={setAppearance}
            />
          }
        />
        <SettingsRow
          icon={<Eye size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.colorblind}
          hint={tx.profile.colorblindHint}
          right={<Toggle label={tx.profile.colorblindToggle} value={colorblind} onValueChange={setColorblind} />}
        />
        {colorblind ? (
          <SettingsRow
            icon={<Palette size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
            label={tx.profile.colorblindAdjust}
            hint={tx.profile.colorblindAdjustHint}
            onPress={() => router.push('/(app)/color-vision')}
          />
        ) : null}
        <SettingsRow
          icon={<Clock size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.timeFormat}
          right={
            <Segmented
              options={[
                { value: '24h', label: '24 h' },
                { value: '12h', label: '12 h' },
              ]}
              value={timeFormat}
              onChange={setTimeFormat}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title={tx.profile.notices}>{notificationsRow()}</SettingsGroup>

      {/* Solo existe para cuentas `adminkavi` (RF-AD3). Ocultarlo no es el control de
          acceso: las funciones del panel comprueban el rol en la base (RF-AD6). */}
      {isAdmin ? (
        <SettingsGroup title={tx.profile.admin} footer={tx.profile.adminFooter}>
          <SettingsRow
            icon={<ChartNoAxesColumn size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
            label={tx.profile.adminStats}
            hint={tx.profile.adminStatsHint}
            onPress={() => router.push('/(app)/admin')}
          />
        </SettingsGroup>
      ) : null}

      {env.isDemoMode ? (
        <SettingsGroup title={tx.profile.demoSection} footer={tx.profile.demoFooter}>
          {DEMO_SWITCH.filter((d) => d.email !== user?.email).map((d) => (
            <SettingsRow
              key={d.email}
              icon={<Repeat2 size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
              label={tx.profile.signInAs(d.label)}
              onPress={() => signIn.mutate({ email: d.email, password: 'demo1234' })}
              disabled={signIn.isPending}
            />
          ))}
        </SettingsGroup>
      ) : null}

      <SettingsGroup title={tx.profile.about}>
        <SettingsRow
          icon={<Languages size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.language}
          hint={tx.profile.languageHint}
          below={
            <Segmented
              fullWidth
              label={tx.profile.language}
              options={[
                { value: 'system', label: tx.profile.languageSystem },
                { value: 'es', label: tx.profile.languageSpanish },
                { value: 'en', label: tx.profile.languageEnglish },
              ]}
              value={language}
              onChange={setLanguage}
            />
          }
        />
        {/* Debajo y no a la derecha: tres opciones no caben junto a la etiqueta en 375 px. */}
        <SettingsRow
          icon={<BookOpen size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.readingLanguages}
          hint={tx.profile.readingLanguagesHint}
          below={
            // T339: el de la app va siempre marcado; tocarlo no lo quita.
            <View style={styles.idiomas} accessibilityLabel={tx.profile.readingLanguages}>
              {(['es', 'en'] as const).map((l) => {
                const nombre = l === 'es' ? tx.profile.languageSpanish : tx.profile.languageEnglish;
                const marcado = readingLanguages.includes(l);
                return (
                  <Chip
                    key={l}
                    label={nombre}
                    accessibilityLabel={l === lang ? tx.profile.readingLanguageAppOne(nombre) : nombre}
                    selected={l === lang || marcado}
                    onPress={() => l !== lang && setReadingLanguages(marcado ? readingLanguages.filter((x) => x !== l) : [...readingLanguages, l])}
                    compact
                  />
                );
              })}
            </View>
          }
        />
        <SettingsRow
          icon={<Info size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.version}
          value={env.isDemoMode ? `${version} · demo` : version}
        />
        <SettingsRow
          icon={<ShieldCheck size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />}
          label={tx.profile.privacy}
          onPress={() => router.push('/privacidad')}
        />
      </SettingsGroup>

      {signOut.error ? <Banner tone="error" message={signOut.error.message} /> : null}
      <SettingsGroup>
        <SettingsRow
          icon={<LogOut size={IconSize.inline} strokeWidth={IconStroke} color={theme.danger} />}
          label={tx.profile.signOut}
          destructive
          disabled={signOut.isPending}
          onPress={confirmSignOut}
        />
      </SettingsGroup>

      {/* RF-A12: aparte y al final, para que no se toque por error junto a "Cerrar sesión". */}
      <SettingsGroup footer={tx.profile.deleteFooter}>
        <SettingsRow
          icon={<UserX size={IconSize.inline} strokeWidth={IconStroke} color={theme.danger} />}
          label={tx.profile.deleteAccount}
          destructive
          onPress={() => setEliminando(true)}
        />
      </SettingsGroup>
      <DeleteAccountSheet visible={eliminando} email={user?.email ?? ''} onClose={() => setEliminando(false)} />

      <Sheet visible={editing} onClose={() => setEditing(false)} title={tx.profile.editProfile}>
        {update.error ? <Banner tone="error" message={update.error.message} /> : null}
        <Controller
          control={control}
          name="displayName"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField
              label={tx.profile.name}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={error?.message}
              hint={tx.profile.nameHint}
              autoComplete="name"
              textContentType="name"
              maxLength={60}
            />
          )}
        />
        {/* El correo identifica la cuenta: se muestra, pero no se edita (RF-A1). */}
        <Controller
          control={control}
          name="username"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField
              label={tx.profile.username}
              value={value}
              onChangeText={(text) => onChange(text.replace(/^@+/, '').toLowerCase())}
              onBlur={onBlur}
              error={error?.message}
              hint={tx.profile.usernameHint}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
            />
          )}
        />
        <TextField
          label={tx.profile.email}
          value={user?.email ?? ''}
          editable={false}
          hint={tx.profile.emailHint}
        />
        <Button title={tx.profile.saveChanges} onPress={onSubmit} loading={update.isPending} disabled={!formState.isDirty} />
        <Button
          title={tx.profile.changePassword}
          variant="secondary"
          onPress={openPasswordSheet}
          icon={<KeyRound size={IconSize.inline} strokeWidth={IconStroke} color={theme.text} />}
        />
      </Sheet>

      <Sheet visible={changingPassword} onClose={() => setChangingPassword(false)} title={tx.profile.changePassword}>
        {tieneContrasena === false ? <Banner tone="info" message={tx.profile.noPasswordYet} /> : null}
        {changePassword.error ? <Banner tone="error" message={changePassword.error.message} /> : null}
        {tieneContrasena === false ? null : (
          <>
          <Controller
            control={passwordForm.control}
            name="currentPassword"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <TextField
                label={tx.profile.currentPassword}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                secure
                autoComplete="current-password"
                textContentType="password"
              />
            )}
          />
          <Controller
            control={passwordForm.control}
            name="password"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <TextField
                label={tx.profile.newPassword}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                hint={tx.profile.newPasswordHint}
                secure
                autoComplete="new-password"
                textContentType="newPassword"
              />
            )}
          />
          <Controller
            control={passwordForm.control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <TextField
                label={tx.profile.confirmNewPassword}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                secure
                autoComplete="new-password"
                textContentType="newPassword"
              />
            )}
          />
          <Button title={tx.profile.updatePassword} onPress={submitPassword} loading={changePassword.isPending} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nobis: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.md },
  idiomas: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  nobi: { width: 60, height: 60, borderRadius: Radius.full, borderWidth: 2, overflow: 'hidden' },
  nobiImagen: { width: '100%', height: '100%' },
  content: { gap: Spacing.xl },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
  },
  heroText: { flex: 1, gap: 2 },
  editBadge: { width: 32, height: 32, borderRadius: Radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stat: {
    // Dos por fila: con cuatro tarjetas en una sola fila los números quedaban ilegibles.
    flexBasis: '47%',
    flexGrow: 1,
    gap: 2,
    padding: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
  },
});
