import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Receipt } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import EmptyState from '@/src/components/shared/EmptyState';
import Badge from '@/src/components/ui/Badge';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';
import { getSales, type Sale } from '@/src/features/sales/repositories/saleRepository';
import { colors, spacing } from '@/src/theme';

function money(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusVariant(status: Sale['payment_status']) {
  return status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'danger';
}

export default function SalesScreen() {
  const db = useSQLiteContext();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadSales = useCallback(async () => {
    try {
      setError('');
      setSales(await getSales(db));
    } catch {
      setError('Unable to load sales history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    loadSales();
  }, [loadSales]));

  const renderItem = ({ item }: { item: Sale }) => (
    <Pressable onPress={() => router.push({ pathname: '/sale-details', params: { id: String(item.id) } })} accessibilityRole="button">
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.icon}><Receipt size={19} color={colors.primary} /></View>
          <View style={styles.main}><Text style={styles.customer}>{item.customer_name}</Text><Text style={styles.meta}>{new Date(item.sale_date).toLocaleString('en-IN')}</Text></View>
          <Badge label={item.status === 'cancelled' ? 'cancelled' : item.payment_status} variant={item.status === 'cancelled' ? 'neutral' : statusVariant(item.payment_status)} />
        </View>
        <View style={styles.footer}><Text style={styles.total}>{money(item.total_amount)}</Text><Text style={styles.outstanding}>{item.total_amount > item.paid_amount ? `${money(item.total_amount - item.paid_amount)} outstanding` : 'Paid in full'}</Text></View>
      </Card>
    </Pressable>
  );

  return (
    <ScreenContainer>
      <FlatList
        data={sales}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={sales.length === 0 ? styles.emptyList : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadSales(); }} tintColor={colors.primary} />}
        ListHeaderComponent={<ScreenHeader title="Sales" subtitle="Record sales and manage customer balances" rightElement={<Button title="New sale" onPress={() => router.push('/add-sale')} />} />}
        ListEmptyComponent={loading ? <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View> : error ? <View style={styles.center}><Text style={styles.error}>{error}</Text></View> : <EmptyState icon={Receipt} title="No sales yet" description="Record your first sale to start tracking revenue and balances." actionLabel="New sale" onAction={() => router.push('/add-sale')} />}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: spacing.md, paddingBottom: spacing.xxl },
  emptyList: { flexGrow: 1, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  card: { marginBottom: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 4 },
  customer: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { color: colors.text, fontSize: 16, fontWeight: '700' },
  outstanding: { color: colors.textSecondary, fontSize: 12 },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  error: { color: colors.danger, textAlign: 'center' },
});
