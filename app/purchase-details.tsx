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
  addPurchasePayment,
  getPurchaseById,
  getPurchaseItems,
  getPurchasePayments,
  type Purchase,
  type PurchaseItem,
  type PurchasePayment,
} from '@/src/features/purchases/repositories/purchaseRepository';
import { colors, spacing } from '@/src/theme';

function money(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusVariant(status: Purchase['payment_status']) {
  return status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'danger';
}

export default function PurchaseDetailsScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const purchaseId = Number(id);

  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [payments, setPayments] = useState<PurchasePayment[]>([]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PurchasePayment['payment_method']>('cash');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!Number.isInteger(purchaseId) || purchaseId <= 0) {
      setError('Invalid purchase ID.');
      setLoading(false);
      return;
    }

    try {
      setError('');
      const [purchaseResult, itemResult, paymentResult] = await Promise.all([
        getPurchaseById(db, purchaseId),
        getPurchaseItems(db, purchaseId),
        getPurchasePayments(db, purchaseId),
      ]);
      if (!purchaseResult) throw new Error('Purchase not found.');
      setPurchase(purchaseResult);
      setItems(itemResult);
      setPayments(paymentResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load purchase.');
    } finally {
      setLoading(false);
    }
  }, [db, purchaseId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadData();
    }, [loadData]),
  );

  async function handlePayment() {
    if (!purchase) return;
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      Alert.alert('Invalid payment', 'Enter a payment amount greater than zero.');
      return;
    }

    setSaving(true);
    try {
      await addPurchasePayment(db, {
        purchaseId: purchase.id,
        amount: amountPaise,
        paymentMethod,
      });
      setAmount('');
      await loadData();
    } catch (err) {
      Alert.alert('Payment failed', err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <ScreenContainer><View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View></ScreenContainer>;
  }

  if (!purchase) {
    return <ScreenContainer><View style={styles.center}><Text style={styles.error}>{error || 'Purchase not found.'}</Text><Button title="Go back" variant="outline" onPress={() => router.back()} /></View></ScreenContainer>;
  }

  const outstanding = purchase.total_amount - purchase.paid_amount;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.back}><Pressable onPress={() => router.back()}><Text style={styles.backText}>‹ Back to purchases</Text></Pressable></View>
        <ScreenHeader title={purchase.supplier_name} subtitle={purchase.invoice_number || 'Purchase details'} />

        <Card style={styles.card}>
          <View style={styles.summaryHeader}>
            <View><Text style={styles.label}>Total</Text><Text style={styles.total}>{money(purchase.total_amount)}</Text></View>
            <Badge label={purchase.payment_status} variant={statusVariant(purchase.payment_status)} />
          </View>
          <View style={styles.summaryRow}><Text style={styles.label}>Subtotal</Text><Text style={styles.value}>{money(purchase.subtotal)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Discount</Text><Text style={styles.value}>{money(purchase.discount)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Paid</Text><Text style={styles.value}>{money(purchase.paid_amount)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.label}>Outstanding</Text><Text style={[styles.value, outstanding > 0 && styles.danger]}>{money(outstanding)}</Text></View>
        </Card>

        <Text style={styles.sectionTitle}>Items</Text>
        <Card style={styles.card}>
          {items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemMain}><Text style={styles.itemName}>{item.product_name}</Text><Text style={styles.label}>{item.quantity} × {money(item.purchase_price)}</Text></View>
              <Text style={styles.value}>{money(item.line_total)}</Text>
            </View>
          ))}
        </Card>

        {outstanding > 0 && (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Record payment</Text>
            <Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={money(outstanding)} />
            <Text style={styles.methodLabel}>Payment method</Text>
            <View style={styles.methods}>
              {(['cash', 'upi', 'card', 'bank_transfer', 'other'] as const).map((method) => (
                <Pressable key={method} onPress={() => setPaymentMethod(method)} style={[styles.method, paymentMethod === method && styles.methodSelected]}>
                  <Text style={[styles.methodText, paymentMethod === method && styles.methodTextSelected]}>{method === 'bank_transfer' ? 'Bank transfer' : method.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            <Button title={saving ? 'Saving...' : 'Record payment'} disabled={saving} loading={saving} fullWidth onPress={handlePayment} />
          </Card>
        )}

        <Text style={styles.sectionTitle}>Payment history</Text>
        <Card style={styles.card}>
          {payments.length === 0 ? <Text style={styles.label}>No payments recorded.</Text> : payments.map((payment) => (
            <View key={payment.id} style={styles.itemRow}><View><Text style={styles.itemName}>{money(payment.amount)}</Text><Text style={styles.label}>{payment.payment_method} · {new Date(payment.payment_date).toLocaleDateString('en-IN')}</Text></View></View>
          ))}
        </Card>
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
});
