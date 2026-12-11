
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronLeft, History } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Card from '@/src/components/ui/Card';
import Badge from '@/src/components/ui/Badge';

import { getStockMovements } from '@/src/features/inventory/repositories/stockRepository';
import type { StockMovement } from '@/src/features/inventory/repositories/stockRepository';
import { colors, spacing } from '@/src/theme';

function getMovementLabel(type: string): string {
  const labels: Record<string, string> = {
    opening_stock: 'Opening Stock',
    purchase: 'Purchase',
    sale: 'Sale',
    sale_return: 'Sale Return',
    purchase_return: 'Purchase Return',
    adjustment_in: 'Adjustment In',
    adjustment_out: 'Adjustment Out',
  };

  return labels[type] ?? type;
}

function getMovementColor(type: string): string {
  if (
    type === 'adjustment_in' ||
    type === 'purchase' ||
    type === 'sale_return' ||
    type === 'opening_stock'
  ) {
    return '#15803D';
  }

  return '#DC2626';
}

export default function StockHistoryScreen() {
  const db = useSQLiteContext();

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMovements = useCallback(async () => {
    try {
      setError('');
      const result = await getStockMovements(db);
      setMovements(result);
    } catch {
      setError('Unable to load stock movement history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadMovements();
    }, [loadMovements])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadMovements();
  }, [loadMovements]);

  const renderItem = ({ item }: { item: StockMovement }) => {
    const isIncrease = item.quantity_delta > 0;

    return (
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.productInfo}>
            <Text style={styles.productName}>
              {item.product_name}
            </Text>
            <Text style={styles.date}>
              {new Date(item.created_at).toLocaleString()}
            </Text>
          </View>

          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor: `${getMovementColor(item.movement_type)}15`,
              },
            ]}
          >
            <Text
              style={[
                styles.typeText,
                { color: getMovementColor(item.movement_type) },
              ]}
            >
              {getMovementLabel(item.movement_type)}
            </Text>
          </View>
        </View>

        <View style={styles.stockRow}>
          <View>
            <Text style={styles.label}>Quantity</Text>
            <Text
              style={[
                styles.quantity,
                { color: isIncrease ? '#15803D' : '#DC2626' },
              ]}
            >
              {isIncrease ? '+' : '-'}
              {item.quantity}
            </Text>
          </View>

          <View style={styles.stockInfo}>
            <Text style={styles.label}>Stock change</Text>
            <Text style={styles.stockValue}>
              {item.stock_before} → {item.stock_after}
            </Text>
          </View>
        </View>

        {item.note ? (
          <Text style={styles.note}>
            Reason: {item.note}
          </Text>
        ) : null}
      </Card>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.backButton}>
          <Text
            style={styles.backText}
            onPress={() => router.back()}
          >
            ‹ Back
          </Text>
        </View>

        <Text style={styles.title}>Stock History</Text>
        <Text style={styles.subtitle}>
          Track every change in your inventory stock.
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={movements}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={
            movements.length === 0
              ? styles.emptyContainer
              : styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <History size={36} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>
                No stock movements yet
              </Text>
              <Text style={styles.emptyText}>
                Stock changes will appear here.
              </Text>
            </View>
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  backButton: {
    marginBottom: spacing.md,
  },
  backText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    marginTop: 5,
    fontSize: 14,
    color: colors.textSecondary,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  card: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  date: {
    marginTop: 5,
    fontSize: 12,
    color: colors.textSecondary,
  },
  typeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  stockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  stockInfo: {
    alignItems: 'flex-end',
  },
  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  quantity: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '700',
  },
  stockValue: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  note: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    fontSize: 13,
    color: colors.textSecondary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  emptyTitle: {
    marginTop: spacing.md,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  emptyText: {
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  error: {
    color: '#DC2626',
    textAlign: 'center',
  },
});
