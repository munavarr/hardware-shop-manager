import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import Input from '@/src/components/ui/Input';
import Button from '@/src/components/ui/Button';
import { getProducts } from '@/src/features/inventory/repositories/productRepository';
import type { Product } from '@/src/features/inventory/types/product';
import { getCustomers, type Customer } from '@/src/features/customers/repositories/customerRepository';
import { createSale, type SalePaymentMethod } from '@/src/features/sales/repositories/saleRepository';
import { colors, spacing } from '@/src/theme';

type DraftItem = { product: Product; quantity: string; sellingPrice: string };

function paise(value: string) {
  return Math.round(Number(value) * 100);
}

function money(value: number) {
  return `₹${(value / 100).toFixed(2)}`;
}

export default function AddSaleScreen() {
  const db = useSQLiteContext();
  const transactionKey = useRef(`sale-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [initialPayment, setInitialPayment] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<SalePaymentMethod>('cash');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([getCustomers(db), getProducts(db)])
      .then(([customerList, productList]) => {
        if (!mounted) return;
        setCustomers(customerList);
        setProducts(productList);
      })
      .catch((error) => Alert.alert('Error', error instanceof Error ? error.message : 'Unable to load sale options.'))
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [db]);

  const subtotal = useMemo(() => items.reduce((sum, item) => {
    const quantity = Number(item.quantity);
    const price = Number(item.sellingPrice);
    return Number.isFinite(quantity) && Number.isFinite(price) ? sum + paise(String(quantity * price)) : sum;
  }, 0), [items]);
  const discountPaise = paise(discount || '0');
  const total = Math.max(0, subtotal - discountPaise);
  const paidPaise = paise(initialPayment || '0');

  function addProduct(product: Product) {
    if (product.current_stock <= 0) {
      Alert.alert('Out of stock', `${product.name} has no available stock.`);
      return;
    }
    if (items.some((item) => item.product.id === product.id)) return;
    setItems((current) => [...current, {
      product,
      quantity: '1',
      sellingPrice: (product.selling_price / 100).toFixed(2),
    }]);
  }

  function updateItem(productId: number, field: 'quantity' | 'sellingPrice', value: string) {
    setItems((current) => current.map((item) => item.product.id === productId ? { ...item, [field]: value } : item));
  }

  async function handleSave() {
    if (items.length === 0) {
      Alert.alert('Add products', 'Add at least one product to the sale.');
      return;
    }
    const invalidItem = items.some((item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.sellingPrice);
      return !Number.isFinite(quantity) || quantity <= 0 || quantity > item.product.current_stock ||
        !Number.isFinite(price) || price < 0;
    });
    if (invalidItem) {
      Alert.alert('Invalid product details', 'Check each quantity, available stock, and selling price.');
      return;
    }
    if (!Number.isSafeInteger(discountPaise) || discountPaise < 0 || discountPaise > subtotal) {
      Alert.alert('Invalid discount', 'Discount must be between zero and the subtotal.');
      return;
    }
    if (!Number.isSafeInteger(paidPaise) || paidPaise < 0 || paidPaise > total) {
      Alert.alert('Invalid payment', 'Payment cannot exceed the sale total.');
      return;
    }

    setSaving(true);
    try {
      await createSale(db, {
        customerId,
        customerName,
        transactionKey: transactionKey.current,
        discount: discountPaise,
        initialPayment: paidPaise,
        paymentMethod,
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: Number(item.quantity),
          sellingPrice: paise(item.sellingPrice),
        })),
      });
      Alert.alert('Sale saved', 'Stock and payment balances have been updated.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (error) {
      Alert.alert('Could not save sale', error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <ScreenContainer><View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View></ScreenContainer>;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><ChevronLeft size={23} color={colors.text} /></Pressable>
        <View><Text style={styles.title}>New Sale</Text><Text style={styles.subtitle}>Record a customer sale</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer</Text>
          <View style={styles.options}>
            <Pressable onPress={() => { setCustomerId(null); setCustomerName('Walk-in Customer'); }} style={[styles.option, customerId === null && styles.selected]}><Text style={[styles.optionText, customerId === null && styles.selectedText]}>Walk-in</Text></Pressable>
            {customers.map((customer) => <Pressable key={customer.id} onPress={() => { setCustomerId(customer.id); setCustomerName(customer.name); }} style={[styles.option, customerId === customer.id && styles.selected]}><Text style={[styles.optionText, customerId === customer.id && styles.selectedText]}>{customer.name}</Text></Pressable>)}
          </View>
          {customerId === null && <Input label="Customer name (optional)" value={customerName} onChangeText={setCustomerName} placeholder="Walk-in Customer" />}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Add products</Text>
          {products.map((product) => {
            const added = items.some((item) => item.product.id === product.id);
            return <View key={product.id} style={styles.productRow}><View style={styles.itemMain}><Text style={styles.itemName}>{product.name}</Text><Text style={styles.meta}>{product.current_stock} {product.unit_abbreviation} available · {money(product.selling_price)}</Text></View><Pressable disabled={added || product.current_stock <= 0} onPress={() => addProduct(product)} style={[styles.add, (added || product.current_stock <= 0) && styles.disabled]}><Plus size={16} color={added || product.current_stock <= 0 ? colors.textSecondary : '#FFFFFF'} /><Text style={[styles.addText, (added || product.current_stock <= 0) && styles.disabledText]}>{product.current_stock <= 0 ? 'Out' : added ? 'Added' : 'Add'}</Text></Pressable></View>;
          })}
          {products.length === 0 && <Text style={styles.meta}>Add products to inventory before recording a sale.</Text>}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sale items</Text>
          {items.length === 0 ? <Text style={styles.meta}>Select products above.</Text> : items.map((item) => <View key={item.product.id} style={styles.itemCard}><View style={styles.itemHeader}><View style={styles.itemMain}><Text style={styles.itemName}>{item.product.name}</Text><Text style={styles.meta}>{item.product.unit_abbreviation} · {item.product.current_stock} available</Text></View><Pressable onPress={() => setItems((current) => current.filter((entry) => entry.product.id !== item.product.id))}><Trash2 size={18} color={colors.danger} /></Pressable></View><View style={styles.inputs}><View style={styles.half}><Input label="Quantity" value={item.quantity} onChangeText={(value) => updateItem(item.product.id, 'quantity', value)} keyboardType="decimal-pad" /></View><View style={styles.half}><Input label="Unit price (₹)" value={item.sellingPrice} onChangeText={(value) => updateItem(item.product.id, 'sellingPrice', value)} keyboardType="decimal-pad" /></View></View></View>)}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <Input label="Discount (₹)" value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" />
          <Input label="Paid now (₹)" value={initialPayment} onChangeText={setInitialPayment} keyboardType="decimal-pad" />
          <Text style={styles.methodLabel}>Payment method</Text>
          <View style={styles.options}>{(['cash', 'upi', 'card', 'bank_transfer', 'other'] as const).map((method) => <Pressable key={method} onPress={() => setPaymentMethod(method)} style={[styles.option, paymentMethod === method && styles.selected]}><Text style={[styles.optionText, paymentMethod === method && styles.selectedText]}>{method === 'bank_transfer' ? 'Bank transfer' : method.toUpperCase()}</Text></Pressable>)}</View>
        </View>

        <View style={styles.summary}><Text style={styles.sectionTitle}>Summary</Text><View style={styles.summaryRow}><Text style={styles.meta}>Subtotal</Text><Text style={styles.value}>{money(subtotal)}</Text></View><View style={styles.summaryRow}><Text style={styles.meta}>Discount</Text><Text style={styles.value}>{money(discountPaise)}</Text></View><View style={styles.summaryRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{money(total)}</Text></View><View style={styles.summaryRow}><Text style={styles.meta}>Outstanding</Text><Text style={styles.value}>{money(Math.max(0, total - paidPaise))}</Text></View></View>
        <Button title={saving ? 'Saving...' : 'Save sale'} loading={saving} disabled={saving || products.length === 0} fullWidth onPress={handleSave} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 36, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.md },
  back: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  section: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.md, gap: spacing.md },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  optionText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  selectedText: { color: colors.primary },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  itemMain: { flex: 1, gap: 4 },
  itemName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 9 },
  addText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  disabled: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  disabledText: { color: colors.textSecondary },
  itemCard: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: spacing.md, gap: spacing.md },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inputs: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  methodLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  summary: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.md, gap: spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { color: colors.text, fontSize: 14, fontWeight: '600' },
  totalLabel: { color: colors.text, fontSize: 16, fontWeight: '700' },
  totalValue: { color: colors.primary, fontSize: 19, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
