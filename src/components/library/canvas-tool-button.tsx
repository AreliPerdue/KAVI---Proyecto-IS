import { type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Un botón de la barra del lienzo con su nombre debajo (spec 13h, RF-CC31; T391): el icono solo no dice qué hace.
 * `label` es lo que se lee en voz alta (puede ser más largo que `caption`, lo que se ve).
 */
export function ToolButton({
  label,
  caption,
  icon,
  onPress,
  disabled,
  selected,
  danger,
}: {
  label: string;
  caption: string;
  icon: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.base,
        selected || pressed || hovered ? { backgroundColor: theme.surfaceAlt } : null,
        disabled ? styles.disabled : null,
      ]}>
      {icon}
      <AppText variant="caption" numberOfLines={1} style={{ color: danger ? theme.danger : selected ? theme.text : theme.textSecondary }}>
        {caption}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: 60,
    minHeight: MinTouchTarget + Spacing.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  disabled: { opacity: 0.4 },
});
