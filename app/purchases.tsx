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
import { ShoppingCart } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import EmptyState from '@/src/components/shared/EmptyState';
import Badge from '@/src/components/ui/Badge';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';
import { getPurchases, type Purchase } from '@/src/features/purchases/repositories/purchaseRepository';
import { colors, spacing } from '@/src/theme';

function money(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function statusVariant(status: Purchase['payment_status']) {
  return status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'danger';
}

export default function PurchasesScreen() {
  const db = useSQLiteContext();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadPurchases = useCallback(async () => {
    try {
      setError('');
      setPurchases(await getPurchases(db));
    } catch {
      setError('Unable to load purchase history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadPurchases();
    }, [loadPurchases]),
  );

  const renderItem = ({ item }: { item: Purchase }) => (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/purchase-details', params: { id: String(item.id) } })
      }
      accessibilityRole="button"
    >
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.icon}>
            <ShoppingCart size={19} color={colors.primary} />
          </View>
          <View style={styles.main}>
            <Text style={styles.supplier}>{item.supplier_name}</Text>
            <Text style={styles.meta}>
              {item.invoice_number || 'No invoice'} · {dateLabel(item.purchase_date)}
            </Text>
          </View>
          <Badge label={item.payment_status} variant={statusVariant(item.payment_status)} />
        </View>
        <View style={styles.footer}>
          <Text style={styles.total}>{money(item.total_amount)}</Text>
          <Text style={styles.outstanding}>
            {item.total_amount > item.paid_amount
              ? `${money(item.total_amount - item.paid_amount)} outstanding`
              : 'Paid in full'}
          </Text>
        </View>
      </Card>
    </Pressable>
  );

  return (
    <ScreenContainer>
      <FlatList
        data={purchases}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={purchases.length === 0 ? styles.emptyList : styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadPurchases();
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <ScreenHeader
            title="Purchases"
            subtitle="Track stock received and supplier balances"
            rightElement={<Button title="New purchase" onPress={() => router.push('/add-purchase')} />}
          />
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : error ? (
            <View style={styles.center}><Text style={styles.error}>{error}</Text></View>
          ) : (
            <EmptyState
              icon={ShoppingCart}
              title="No purchases yet"
              description="Record your first supplier purchase to update stock."
              actionLabel="New purchase"
              onAction={() => router.push('/add-purchase')}
            />
          )
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: spacing.md, paddingBottom: spacing.xxl },
  emptyList: { flexGrow: 1, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  card: { marginBottom: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { flex: 1, gap: 4 },
  supplier: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  total: { color: colors.text, fontSize: 16, fontWeight: '700' },
  outstanding: { color: colors.textSecondary, fontSize: 12 },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  error: { color: colors.danger, textAlign: 'center' },
});
