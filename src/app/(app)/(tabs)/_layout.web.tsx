import { ErrorFallback } from '@/components/error-fallback';
import { type ErrorBoundaryProps, useRouter } from 'expo-router';
import { TabList, type TabListProps, TabSlot, TabTrigger, type TabTriggerSlotProps, Tabs } from 'expo-router/ui';
import { CalendarDays, Dumbbell, LibraryBig, UserRound, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText, Wordmark } from '@/components/ui';
import { IconSize, IconStroke, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useModuleBadges } from '@/hooks/use-shared-badge';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

const TABS = [
  { name: 'calendar', href: '/(app)/(tabs)/calendar', Icon: CalendarDays },
  { name: 'shared', href: '/(app)/(tabs)/shared', Icon: Users },
  { name: 'fitness', href: '/(app)/(tabs)/fitness', Icon: Dumbbell },
  { name: 'profile', href: '/(app)/(tabs)/profile', Icon: UserRound },
] as const;

type TabButtonProps = TabTriggerSlotProps & { label: string; Icon: typeof CalendarDays; badge?: number };

function TabButton({ label, Icon, isFocused, badge = 0, ...props }: TabButtonProps) {
  const theme = useTheme();
  const tx = useT();
  const { width } = useWindowDimensions();
  const showLabel = width >= 720;
  const color = isFocused ? theme.ink : theme.textSecondary;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={badge > 0 ? `${label}, ${tx.common.pendingCount(badge)}` : label}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [
        styles.tab,
        // Solo íconos en pantallas angostas: con Biblioteca son cinco y a 375 px no cabían (T302).
        showLabel ? null : styles.tabCompacta,
        isFocused ? { backgroundColor: theme.surfaceAlt } : null,
        pressed ? styles.pressed : null,
      ]}>
      <Icon size={showLabel ? IconSize.inline : IconSize.action} strokeWidth={IconStroke} color={color} />
      {showLabel ? (
        <AppText variant="label" color={isFocused ? 'ink' : 'textSecondary'}>
          {label}
        </AppText>
      ) : null}
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: theme.today }]}>
          <AppText variant="caption" color="onInk">
            {badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Sin esto, Expo Router elige por su cuenta qué pestaña abre y no siempre es la
 * primera declarada: la app arrancaba en Perfil o en Compartido. El calendario es
 * la pantalla principal del producto y es donde debe abrir (RF-C1).
 */
export const unstable_settings = { initialRouteName: 'calendar' };

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ErrorFallback {...props} />;
}

type TopBarProps = TabListProps;

/** Barra superior web: marca + triggers (TabList con asChild exige un solo hijo). */
function TopBar({ children, ...props }: TopBarProps) {
  const theme = useTheme();
  // El eslogan lleva el tracking muy abierto del logo: en barras estrechas
  // competiria con las pestanas, asi que solo aparece con espacio de sobra.
  const wide = useWindowDimensions().width >= 720;
  return (
    <View {...props} style={[styles.bar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
      <View style={styles.barInner}>
        <View style={styles.brand}>
          <Wordmark size={26} slogan={wide} sloganInline sloganColor="textSecondary" />
        </View>
        <View style={styles.tabList}>{children}</View>
      </View>
    </View>
  );
}

/** Tabs web: barra superior con ancho máximo (NFR-9). */
export default function TabsLayoutWeb() {
  const tx = useT();
  const router = useRouter();
  const badgeDe = useModuleBadges();
  return (
    <Tabs>
      <TabList asChild>
        <TopBar>
          {TABS.map(({ name, href, Icon }) => [
            // Biblioteca tiene ruta propia fuera de las pestañas, como Listas: un botón la abre, antes de Perfil (RF-N5, T302).
            name === 'profile' ? (
              <TabButton key="library" label={tx.nav.modules.library} Icon={LibraryBig} onPress={() => router.push('/(app)/library')} />
            ) : null,
            <TabTrigger key={name} name={name} href={href} asChild>
              <TabButton label={name === 'calendar' ? tx.nav.calendar : tx.nav.modules[name]} Icon={Icon} badge={name === 'calendar' ? 0 : badgeDe(name)} />
            </TabTrigger>,
          ])}
        </TopBar>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, alignItems: 'center' },
  barInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tabList: { flexDirection: 'row', gap: Spacing.xs },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
  },
  tabCompacta: { paddingHorizontal: 0 },
  pressed: { opacity: 0.7 },
  slot: { flex: 1 },
  badge: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
