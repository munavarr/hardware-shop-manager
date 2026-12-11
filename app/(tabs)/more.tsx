
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ChevronRight,
  FolderOpen,
  Building2,
  ShoppingCart,
  Users,
} from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Card from '@/src/components/ui/Card';
import { colors, spacing } from '@/src/theme';

const sections = [
  {
    title: 'Categories',
    subtitle: 'Organize products into categories',
    icon: FolderOpen,
    route: '/categories' as const,
  },
  {
    title: 'Suppliers',
    subtitle: 'Manage your supplier information',
    icon: Building2,
    route: '/suppliers' as const,
  },
  {
    title: 'Purchases',
    subtitle: 'Track stock received and supplier balances',
    icon: ShoppingCart,
    route: '/purchases' as const,
  },
  {
    title: 'Customers',
    subtitle: 'Manage customer contacts and balances',
    icon: Users,
    route: '/customers' as const,
  },
];

export default function MoreScreen() {
  return (
    <ScreenContainer>
      <View style={styles.content}>
        <ScreenHeader
          title="More"
          subtitle="Manage your shop"
        />

        <Text style={styles.sectionTitle}>Master data</Text>

        {sections.map((section) => {
          const Icon = section.icon;

          return (
            <Pressable
              key={section.title}
              onPress={() => router.push(section.route)}
            >
              <Card style={styles.menuCard}>
                <View style={styles.icon}>
                  <Icon size={21} color={colors.primary} />
                </View>

                <View style={styles.menuText}>
                  <Text style={styles.menuTitle}>{section.title}</Text>
                  <Text style={styles.menuSubtitle}>{section.subtitle}</Text>
                </View>

                <ChevronRight size={20} color={colors.textSecondary} />
              </Card>
            </Pressable>
          );
        })}

      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  menuSubtitle: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 3,
  },
});
