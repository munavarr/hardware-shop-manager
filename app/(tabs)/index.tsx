import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AlertTriangle, Package, Receipt, ShoppingCart } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import colors from '@/src/theme/colors';
import { getDashboardData, type DashboardData } from '@/src/features/reports/dashboardRepository';

function money(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export default function DashboardScreen() {
  const db = useSQLiteContext();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      setData(await getDashboardData(db));
    } catch {
      setError('Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    loadDashboard();
  }, [loadDashboard]));

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  if (loading && !data) {
    return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color={colors.primary} /><Text style={styles.meta}>Loading dashboard...</Text></SafeAreaView>;
  }

  if (!data) {
    return <SafeAreaView style={styles.center}><Text style={styles.error}>{error}</Text><Pressable onPress={loadDashboard}><Text style={styles.link}>Try again</Text></Pressable></SafeAreaView>;
  }

  const metrics = [
    { title: "Today's Sales", value: money(data.todaySales), subtitle: 'Revenue', accent: colors.primary, background: colors.primaryLight },
    { title: "Today's Purchases", value: money(data.todayPurchases), subtitle: 'Stock received', accent: '#526A91', background: '#EDF1F8' },
    { title: 'Gross Profit', value: money(data.todayProfit), subtitle: 'Revenue less recorded cost', accent: colors.success, background: '#EAF5EE' },
    { title: 'Inventory Value', value: money(data.inventoryValue), subtitle: `${data.totalProducts} active products`, accent: colors.warning, background: '#FFF5E5' },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} tintColor={colors.primary} />} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* <View style={styles.header}><View><Text style={styles.greeting}>Welcome back 👋</Text><Text style={styles.heading}>Dashboard</Text><Text style={styles.date}>{today}</Text></View><View style={styles.profile}><Text style={styles.profileText}>M</Text></View></View> */}

        {!!error && <Text style={styles.error}>{error}</Text>}
        <Text style={styles.sectionTitle}>Business overview</Text>
        <View style={styles.metricsGrid}>{metrics.map((metric) => <View key={metric.title} style={styles.metricCard}><View style={[styles.metricIndicator, { backgroundColor: metric.background }]}><View style={[styles.metricDot, { backgroundColor: metric.accent }]} /></View><Text style={styles.metricTitle}>{metric.title}</Text><Text style={styles.metricValue}>{metric.value}</Text><Text style={styles.metricSubtitle}>{metric.subtitle}</Text></View>)}</View>

        <Text style={styles.sectionTitle}>Quick actions</Text>
        <View style={styles.actionsRow}><Pressable style={styles.actionButton} onPress={() => router.push('/add-product')}><Package size={20} color="#FFFFFF" /><Text style={styles.actionText}>Add product</Text></Pressable><Pressable style={styles.actionButton} onPress={() => router.push('/add-sale')}><Receipt size={20} color="#FFFFFF" /><Text style={styles.actionText}>New sale</Text></Pressable><Pressable style={styles.actionButton} onPress={() => router.push('/add-purchase')}><ShoppingCart size={20} color="#FFFFFF" /><Text style={styles.actionText}>New purchase</Text></Pressable></View>

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Stock alerts</Text><Pressable onPress={() => router.push('/low-stock')}><Text style={styles.link}>View all →</Text></Pressable></View>
        <View style={styles.listCard}>{data.lowStockAlerts.length === 0 ? <Text style={styles.meta}>No products need restocking.</Text> : data.lowStockAlerts.map((product, index) => <Pressable key={product.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })} style={[styles.listItem, index < data.lowStockAlerts.length - 1 && styles.listDivider]}><View style={styles.alertIcon}><AlertTriangle size={18} color={colors.warning} /></View><View style={styles.listContent}><Text style={styles.itemTitle}>{product.name}</Text><Text style={styles.itemSubtitle}>{product.current_stock} {product.unit_abbreviation} remaining · reorder at {product.reorder_level}</Text></View></Pressable>)}</View>

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent sales</Text><Pressable onPress={() => router.push('/sales')}><Text style={styles.link}>View all →</Text></Pressable></View>
        <View style={styles.listCard}>{data.recentSales.length === 0 ? <Text style={styles.meta}>No sales recorded yet.</Text> : data.recentSales.map((sale, index) => <Pressable key={sale.id} onPress={() => router.push({ pathname: '/sale-details', params: { id: String(sale.id) } })} style={[styles.listItem, index < data.recentSales.length - 1 && styles.listDivider]}><View style={styles.receiptIcon}><Receipt size={18} color={colors.primary} /></View><View style={styles.listContent}><Text style={styles.itemTitle}>{sale.customer_name}</Text><Text style={styles.itemSubtitle}>{dateLabel(sale.sale_date)}</Text></View><Text style={styles.transactionAmount}>{sale.status === 'cancelled' ? 'Cancelled' : money(sale.total_amount)}</Text></Pressable>)}</View>

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent purchases</Text><Pressable onPress={() => router.push('/purchases')}><Text style={styles.link}>View all →</Text></Pressable></View>
        <View style={styles.listCard}>{data.recentPurchases.length === 0 ? <Text style={styles.meta}>No purchases recorded yet.</Text> : data.recentPurchases.map((purchase, index) => <Pressable key={purchase.id} onPress={() => router.push({ pathname: '/purchase-details', params: { id: String(purchase.id) } })} style={[styles.listItem, index < data.recentPurchases.length - 1 && styles.listDivider]}><View style={styles.receiptIcon}><ShoppingCart size={18} color={colors.primary} /></View><View style={styles.listContent}><Text style={styles.itemTitle}>{purchase.supplier_name}</Text><Text style={styles.itemSubtitle}>{dateLabel(purchase.purchase_date)}</Text></View><Text style={styles.transactionAmount}>{money(purchase.total_amount)}</Text></Pressable>)}</View>

        <View style={styles.balanceRow}><View style={styles.balanceCard}><Text style={styles.meta}>Customer balances</Text><Text style={styles.balance}>{money(data.outstandingCustomerBalance)}</Text></View><View style={styles.balanceCard}><Text style={styles.meta}>Supplier balances</Text><Text style={styles.balance}>{money(data.outstandingSupplierBalance)}</Text></View></View>
        <Text style={styles.footer}>Low stock: {data.lowStockProducts} · Out of stock: {data.outOfStockProducts}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 36 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  greeting: { fontSize: 14, color: colors.textSecondary, marginBottom: 5 },
  heading: { fontSize: 27, fontWeight: '700', color: colors.text },
  date: { fontSize: 13, color: colors.textSecondary, marginTop: 5 },
  profile: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  profileText: { fontSize: 18, fontWeight: '700', color: colors.primary },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 13, marginBottom: 24 },
  metricCard: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 15, padding: 15, borderWidth: 1, borderColor: colors.border, minHeight: 145 },
  metricIndicator: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  metricDot: { width: 9, height: 9, borderRadius: 5 },
  metricTitle: { fontSize: 13, color: colors.textSecondary, marginBottom: 6 },
  metricValue: { fontSize: 21, fontWeight: '700', color: colors.text },
  metricSubtitle: { fontSize: 11, color: colors.textSecondary, marginTop: 5 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 13, marginBottom: 22 },
  actionButton: { flex: 1, minHeight: 82, borderRadius: 13, padding: 10, gap: 7, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 13 },
  link: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  listCard: { backgroundColor: colors.surface, borderRadius: 15, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, marginBottom: 22 },
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, gap: 11 },
  listDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  alertIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#FFF5E5', justifyContent: 'center', alignItems: 'center' },
  receiptIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  listContent: { flex: 1 },
  itemTitle: { fontSize: 13, fontWeight: '600', color: colors.text },
  itemSubtitle: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  transactionAmount: { fontSize: 13, fontWeight: '700', color: colors.success },
  balanceRow: { flexDirection: 'row', gap: 12 },
  balanceCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, gap: 7 },
  balance: { fontSize: 18, color: colors.text, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 13 },
  footer: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 22 },
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  error: { color: colors.danger, textAlign: 'center' },
});
