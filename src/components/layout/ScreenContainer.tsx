import { ReactNode } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  ViewStyle,
} from 'react-native';

import { colors, spacing } from '@/src/theme';

interface ScreenContainerProps {
  children: ReactNode;
  style?: ViewStyle;
}

export default function ScreenContainer({
  children,
  style,
}: ScreenContainerProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <SafeAreaView style={[styles.container, style]}>
        {children}
      </SafeAreaView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
});