
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AlertTriangle, PackageX } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import Badge from '@/src/components/ui/Badge';
import Card from '@/src/components/ui/Card';

import { getLowStockProducts } from '@/src/features/inventory/repositories/productRepository';
import type { Product } from '@/src/features/inventory/types/product';
import { colors, spacing } from '@/src/theme';

export default function LowStockScreen() {
  const db = useSQLiteContext();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadProducts = useCallback(async () => {
    try {
      setError('');
      const result = await getLowStockProducts(db);
      setProducts(result);
    } catch {
      setError('Unable to load low-stock products.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadProducts();
    }, [loadProducts])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadProducts();
  }, [loadProducts]);

  const renderItem = ({ item }: { item: Product }) => {
    const isOutOfStock = item.current_stock <= 0;
    const shortage = Math.max(
      0,
      item.reorder_level - item.current_stock
    );

    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/product/[id]',
            params: { id: String(item.id) },
          })
        }
        accessibilityRole="button"
      >
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>{item.name}</Text>
              <Text style={styles.productMeta}>
                {item.sku ? `SKU: ${item.sku}` : 'No SKU'}
                {item.category_name ? ` · ${item.category_name}` : ''}
              </Text>
            </View>

            <Badge
              label={isOutOfStock ? 'Out of stock' : 'Low stock'}
              variant={isOutOfStock ? 'danger' : 'warning'}
            />
          </View>

          <View style={styles.stockDetails}>
            <View>
              <Text style={styles.label}>Current stock</Text>
              <Text
                style={[
                  styles.stockValue,
                  { color: isOutOfStock ? '#C43838' : '#A66A00' },
                ]}
              >
                {item.current_stock} {item.unit_abbreviation}
              </Text>
            </View>

            <View>
              <Text style={styles.label}>Reorder level</Text>
              <Text style={styles.stockValue}>
                {item.reorder_level} {item.unit_abbreviation}
              </Text>
            </View>

            <View>
              <Text style={styles.label}>Shortage</Text>
              <Text style={styles.stockValue}>
                {shortage} {item.unit_abbreviation}
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>Low Stock</Text>
        <Text style={styles.subtitle}>
          Products that need restocking.
        </Text>
      </View>

      {!loading && !error && (
        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{products.length}</Text>
            <Text style={styles.summaryLabel}>Needs attention</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryNumber, styles.outNumber]}>
              {products.filter((p) => p.current_stock <= 0).length}
            </Text>
            <Text style={styles.summaryLabel}>Out of stock</Text>
          </View>
        </View>
      )}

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
          data={products}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={
            products.length === 0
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
              <PackageX size={38} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>
                No low-stock products
              </Text>
              <Text style={styles.emptyText}>
                Products that reach their reorder level will appear here.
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
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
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
  summary: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  summaryItem: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 12,
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  outNumber: {
    color: '#C43838',
  },
  summaryLabel: {
    marginTop: 4,
    fontSize: 12,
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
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
  productMeta: {
    marginTop: 5,
    fontSize: 12,
    color: colors.textSecondary,
  },
  stockDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  label: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  stockValue: {
    marginTop: 5,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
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
    color: '#C43838',
    textAlign: 'center',
  },
});
