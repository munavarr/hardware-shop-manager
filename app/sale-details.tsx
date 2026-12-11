import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Badge from '@/src/components/ui/Badge';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';
import Input from '@/src/components/ui/Input';
import {
  addSalePayment,
  cancelSale,
  getSaleById,
  getSaleItems,
  getSalePayments,
  type Sale,
  type SaleItem,
  type SalePayment,
} from '@/src/features/sales/repositories/saleRepository';
import { colors, spacing } from '@/src/theme';

function money(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusVariant(status: Sale['payment_status']) {
  return status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'danger';
}

export default function SaleDetailsScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const saleId = Number(id);
  const [sale, setSale] = useState<Sale | null>(null);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [payments, setPayments] = useState<SalePayment[]>([]);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<SalePayment['payment_method']>('cash');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!Number.isInteger(saleId) || saleId <= 0) {
      setError('Invalid sale ID.');
      setLoading(false);
      return;
    }
    try {
      setError('');
      const [saleResult, itemResult, paymentResult] = await Promise.all([
        getSaleById(db, saleId),
        getSaleItems(db, saleId),
        getSalePayments(db, saleId),
      ]);
      if (!saleResult) throw new Error('Sale not found.');
      setSale(saleResult);
      setItems(itemResult);
      setPayments(paymentResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sale.');
    } finally {
      setLoading(false);
    }
  }, [db, saleId]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    loadData();
  }, [loadData]));

  async function handlePayment() {
    if (!sale) return;
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      Alert.alert('Invalid payment', 'Enter a payment amount greater than zero.');
      return;
    }
    setSaving(true);
    try {
      await addSalePayment(db, { saleId: sale.id, amount: amountPaise, paymentMethod });
      setAmount('');
      await loadData();
    } catch (err) {
      Alert.alert('Payment failed', err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  }

  function requestCancellation() {
    if (!sale || sale.status === 'cancelled') return;
    setShowCancelForm(true);
  }

  function handleCancellation() {
    if (!sale) return;
    const cancellationReason = reason.trim();
    if (!cancellationReason) {
      Alert.alert('Reason required', 'Enter a cancellation reason.');
      return;
    }

    Alert.alert(
      'Reverse sale?',
      'Stock will be restored and the sale will remain in history.',
      [
        { text: 'Keep sale', style: 'cancel' },
        {
          text: 'Reverse sale',
          style: 'destructive',
          onPress: () => {
            setSaving(true);
            cancelSale(db, sale.id, cancellationReason)
              .then(() => {
                setReason('');
                setShowCancelForm(false);
                return loadData();
              })
              .catch((err) => Alert.alert('Could not reverse sale', err instanceof Error ? err.message : 'Unable to reverse sale.'))
              .finally(() => setSaving(false));
          },
        },
      ],
    );
  }

  if (loading) return <ScreenContainer><View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View></ScreenContainer>;
  if (!sale) return <ScreenContainer><View style={styles.center}><Text style={styles.error}>{error || 'Sale not found.'}</Text><Button title="Go back" variant="outline" onPress={() => router.back()} /></View></ScreenContainer>;

  const outstanding = sale.total_amount - sale.paid_amount;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.back}><Pressable onPress={() => router.back()}><Text style={styles.backText}>‹ Back to sales</Text></Pressable></View>
        <ScreenHeader title={sale.customer_name} subtitle={sale.status === 'cancelled' ? 'Cancelled sale' : 'Sale details'} />
        <Card style={styles.card}>
          <View style={styles.summaryHeader}><View><Text style={styles.label}>Total</Text><Text style={styles.total}>{money(sale.total_amount)}</Text></View><Badge label={sale.status === 'cancelled' ? 'cancelled' : sale.payment_status} variant={sale.status === 'cancelled' ? 'neutral' : statusVariant(sale.payment_status)} /></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Subtotal</Text><Text style={styles.value}>{money(sale.subtotal)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Discount</Text><Text style={styles.value}>{money(sale.discount)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Paid</Text><Text style={styles.value}>{money(sale.paid_amount)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Outstanding</Text><Text style={[styles.value, outstanding > 0 && styles.danger]}>{money(outstanding)}</Text></View>
        </Card>

        <Text style={styles.sectionTitle}>Items</Text>
        <Card style={styles.card}>{items.map((item) => <View key={item.id} style={styles.itemRow}><View style={styles.itemMain}><Text style={styles.itemName}>{item.product_name}</Text><Text style={styles.label}>{item.quantity} × {money(item.selling_price)}</Text></View><Text style={styles.value}>{money(item.line_total)}</Text></View>)}</Card>

        {sale.status === 'completed' && outstanding > 0 && <Card style={styles.card}><Text style={styles.sectionTitle}>Record payment</Text><Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={money(outstanding)} /><Text style={styles.methodLabel}>Payment method</Text><View style={styles.methods}>{(['cash', 'upi', 'card', 'bank_transfer', 'other'] as const).map((method) => <Pressable key={method} onPress={() => setPaymentMethod(method)} style={[styles.method, paymentMethod === method && styles.methodSelected]}><Text style={[styles.methodText, paymentMethod === method && styles.methodTextSelected]}>{method === 'bank_transfer' ? 'Bank transfer' : method.toUpperCase()}</Text></Pressable>)}</View><Button title={saving ? 'Saving...' : 'Record payment'} loading={saving} disabled={saving} fullWidth onPress={handlePayment} /></Card>}

        <Text style={styles.sectionTitle}>Payment history</Text>
        <Card style={styles.card}>{payments.length === 0 ? <Text style={styles.label}>No payments recorded.</Text> : payments.map((payment) => <View key={payment.id} style={styles.itemRow}><View><Text style={styles.itemName}>{money(payment.amount)}</Text><Text style={styles.label}>{payment.payment_method} · {new Date(payment.payment_date).toLocaleDateString('en-IN')}</Text></View></View>)}</Card>

        {sale.status === 'completed' && (showCancelForm ? <Card style={styles.card}><Text style={styles.sectionTitle}>Reverse sale</Text><Input label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Customer returned the goods" multiline /><View style={styles.cancelActions}><Button title="Keep sale" variant="outline" onPress={() => setShowCancelForm(false)} /><Button title={saving ? 'Processing...' : 'Continue'} variant="danger" disabled={saving} onPress={handleCancellation} /></View></Card> : <Button title="Reverse sale" variant="danger" disabled={saving} onPress={requestCancellation} />)}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  back: { marginBottom: spacing.sm },
  backText: { color: colors.primary, fontWeight: '600' },
  card: { gap: spacing.md },
  summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 4 },
  value: { color: colors.text, fontSize: 14, fontWeight: '600' },
  label: { color: colors.textSecondary, fontSize: 13 },
  danger: { color: colors.danger },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  itemMain: { flex: 1, gap: 4 },
  itemName: { color: colors.text, fontSize: 14, fontWeight: '600' },
  methodLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  method: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  methodSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  methodText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  methodTextSelected: { color: colors.primary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  error: { color: colors.danger, textAlign: 'center' },
  cancelActions: { flexDirection: 'row', gap: spacing.sm },
});
