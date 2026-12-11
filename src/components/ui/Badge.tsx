import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/src/theme';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const variants = {
  success: { backgroundColor: '#E8F5EE', color: '#18794E' },
  warning: { backgroundColor: '#FFF4DD', color: '#A66A00' },
  danger: { backgroundColor: '#FDECEC', color: '#C43838' },
  neutral: { backgroundColor: '#F0F2F1', color: colors.textSecondary },
};

export default function Badge({
  label,
  variant = 'neutral',
}: BadgeProps) {
  const appearance = variants[variant];

  return (
    <View style={[styles.container, { backgroundColor: appearance.backgroundColor }]}>
      <Text style={[styles.label, { color: appearance.color }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});