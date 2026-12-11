
import { useEffect, useMemo, useState } from 'react';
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
import { colors, spacing } from '@/src/theme';

import { getProducts } from '@/src/features/inventory/repositories/productRepository';
import {
  getProductFormOptions,
  type ProductFormOption,
} from '@/src/features/inventory/repositories/productFormRepository';
import type { Product } from '@/src/features/inventory/types/product';

import { createPurchase } from '@/src/features/purchases/repositories/purchaseRepository';

type DraftItem = {
  product: Product;
  quantity: string;
  purchasePrice: string;
};

function toPaise(value: string): number {
  return Math.round(Number(value) * 100);
}

function formatMoney(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function AddPurchaseScreen() {
  const db = useSQLiteContext();

  const [suppliers, setSuppliers] = useState<ProductFormOption[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(
    null
  );

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [discount, setDiscount] = useState('0');
  const [initialPayment, setInitialPayment] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<
    'cash' | 'bank_transfer' | 'card' | 'upi' | 'other'
  >('cash');

  const [items, setItems] = useState<DraftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadOptions() {
      try {
        const [formOptions, productList] = await Promise.all([
          getProductFormOptions(db),
          getProducts(db),
        ]);

        if (!mounted) return;

        setSuppliers(formOptions.suppliers);
        setProducts(productList);
      } catch (error) {
        Alert.alert(
          'Error',
          error instanceof Error ? error.message : 'Could not load purchase data.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadOptions();

    return () => {
      mounted = false;
    };
  }, [db]);

  const subtotal = useMemo(() => {
    return items.reduce((total, item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.purchasePrice);

      if (!Number.isFinite(quantity) || !Number.isFinite(price)) {
        return total;
      }

      return total + Math.round(quantity * price * 100);
    }, 0);
  }, [items]);

  const discountPaise = toPaise(discount || '0');
  const totalAmount = Math.max(0, subtotal - discountPaise);
  const initialPaymentPaise = toPaise(initialPayment || '0');
  const remainingAmount = Math.max(0, totalAmount - initialPaymentPaise);

  function addProduct(product: Product) {
    const alreadyAdded = items.some(
      (item) => item.product.id === product.id
    );

    if (alreadyAdded) {
      Alert.alert('Already added', 'This product is already in the purchase.');
      return;
    }

    setItems((current) => [
      ...current,
      {
        product,
        quantity: '1',
        purchasePrice: (product.purchase_price / 100).toFixed(2),
      },
    ]);
  }

  function updateItem(
    productId: number,
    field: 'quantity' | 'purchasePrice',
    value: string
  ) {
    setItems((current) =>
      current.map((item) =>
        item.product.id === productId
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  function removeItem(productId: number) {
    setItems((current) =>
      current.filter((item) => item.product.id !== productId)
    );
  }

  async function handleSave() {
    if (!selectedSupplierId) {
      Alert.alert('Select supplier', 'Please select a supplier.');
      return;
    }

    if (items.length === 0) {
      Alert.alert('Add products', 'Please add at least one product.');
      return;
    }

    const hasInvalidItem = items.some((item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.purchasePrice);

      return (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(price) ||
        price < 0
      );
    });

    if (hasInvalidItem) {
      Alert.alert(
        'Invalid product details',
        'Check the quantity and purchase price of each product.'
      );
      return;
    }

    if (!Number.isFinite(discountPaise) || discountPaise < 0) {
      Alert.alert('Invalid discount', 'Enter a valid discount.');
      return;
    }

    if (discountPaise > subtotal) {
      Alert.alert('Invalid discount', 'Discount cannot exceed the subtotal.');
      return;
    }

    if (
      !Number.isFinite(initialPaymentPaise) ||
      initialPaymentPaise < 0 ||
      initialPaymentPaise > totalAmount
    ) {
      Alert.alert(
        'Invalid payment',
        'Initial payment cannot exceed the purchase total.'
      );
      return;
    }

    setSaving(true);

    try {
      await createPurchase(db, {
        supplierId: selectedSupplierId,
        invoiceNumber: invoiceNumber.trim() || null,
        purchaseDate: new Date().toISOString(),
        discount: discountPaise,
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: Number(item.quantity),
          purchasePrice: toPaise(item.purchasePrice),
        })),
        initialPayment: initialPaymentPaise,
        paymentMethod,
      });

      Alert.alert('Purchase saved', 'Purchase and stock have been updated.', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      Alert.alert(
        'Could not save purchase',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <ScreenContainer style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading purchase data...</Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
        >
          <ChevronLeft size={24} color={colors.text} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.title}>New Purchase</Text>
          <Text style={styles.subtitle}>Record stock received from supplier</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Supplier details</Text>

          {suppliers.length === 0 ? (
            <Text style={styles.helperText}>
              No suppliers found. Add a supplier before recording a purchase.
            </Text>
          ) : (
            <View style={styles.options}>
              {suppliers.map((supplier) => {
                const selected = selectedSupplierId === supplier.id;

                return (
                  <Pressable
                    key={supplier.id}
                    onPress={() => setSelectedSupplierId(supplier.id)}
                    style={[
                      styles.option,
                      selected && styles.selectedOption,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selected && styles.selectedOptionText,
                      ]}
                    >
                      {supplier.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Input
            label="Supplier invoice number (optional)"
            value={invoiceNumber}
            onChangeText={setInvoiceNumber}
            placeholder="e.g. INV-001"
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Add products</Text>

          {products.length === 0 ? (
            <Text style={styles.helperText}>
              No products found. Add products to your inventory first.
            </Text>
          ) : (
            <View style={styles.productList}>
              {products.map((product) => {
                const alreadyAdded = items.some(
                  (item) => item.product.id === product.id
                );

                return (
                  <View key={product.id} style={styles.productRow}>
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productMeta}>
                        Current stock: {product.current_stock} ·{' '}
                        {product.unit_abbreviation}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => addProduct(product)}
                      disabled={alreadyAdded}
                      style={[
                        styles.addButton,
                        alreadyAdded && styles.disabledButton,
                      ]}
                    >
                      <Plus
                        size={16}
                        color={alreadyAdded ? colors.textSecondary : '#FFFFFF'}
                      />
                      <Text
                        style={[
                          styles.addButtonText,
                          alreadyAdded && styles.disabledButtonText,
                        ]}
                      >
                        {alreadyAdded ? 'Added' : 'Add'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Purchase items</Text>

          {items.length === 0 ? (
            <Text style={styles.helperText}>
              No products added yet. Select products above.
            </Text>
          ) : (
            items.map((item) => {
              const lineTotal =
                Number(item.quantity) * Number(item.purchasePrice);

              return (
                <View key={item.product.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemTitleContainer}>
                      <Text style={styles.itemName}>{item.product.name}</Text>
                      <Text style={styles.itemMeta}>
                        Current stock: {item.product.current_stock}{' '}
                        {item.product.unit_abbreviation}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => removeItem(item.product.id)}
                      hitSlop={8}
                    >
                      <Trash2 size={19} color={colors.danger} />
                    </Pressable>
                  </View>

                  <View style={styles.itemInputs}>
                    <View style={styles.halfInput}>
                      <Input
                        label={`Quantity (${item.product.unit_abbreviation})`}
                        value={item.quantity}
                        onChangeText={(value) =>
                          updateItem(item.product.id, 'quantity', value)
                        }
                        keyboardType="decimal-pad"
                      />
                    </View>

                    <View style={styles.halfInput}>
                      <Input
                        label="Unit price (₹)"
                        value={item.purchasePrice}
                        onChangeText={(value) =>
                          updateItem(item.product.id, 'purchasePrice', value)
                        }
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <Text style={styles.lineTotal}>
                    Line total:{' '}
                    {Number.isFinite(lineTotal)
                      ? `₹${lineTotal.toFixed(2)}`
                      : '₹0.00'}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment details</Text>

          <Input
            label="Discount (₹)"
            value={discount}
            onChangeText={setDiscount}
            keyboardType="decimal-pad"
          />

          <Input
            label="Initial payment (₹)"
            value={initialPayment}
            onChangeText={setInitialPayment}
            keyboardType="decimal-pad"
          />

          <Text style={styles.fieldLabel}>Payment method</Text>
          <View style={styles.options}>
            {(['cash', 'upi', 'card', 'bank_transfer', 'other'] as const).map(
              (method) => (
                <Pressable
                  key={method}
                  onPress={() => setPaymentMethod(method)}
                  style={[
                    styles.option,
                    paymentMethod === method && styles.selectedOption,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      paymentMethod === method && styles.selectedOptionText,
                    ]}
                  >
                    {method === 'bank_transfer'
                      ? 'Bank transfer'
                      : method.toUpperCase()}
                  </Text>
                </Pressable>
              )
            )}
          </View>
        </View>

        <View style={styles.summary}>
          <Text style={styles.sectionTitle}>Purchase summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatMoney(subtotal)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Discount</Text>
            <Text style={styles.summaryValue}>
              {formatMoney(discountPaise)}
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatMoney(totalAmount)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Paid now</Text>
            <Text style={styles.summaryValue}>
              {formatMoney(initialPaymentPaise)}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Remaining</Text>
            <Text style={styles.remainingValue}>
              {formatMoney(remainingAmount)}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleSave}
          disabled={saving || suppliers.length === 0 || products.length === 0}
          style={[
            styles.saveButton,
            (saving || suppliers.length === 0 || products.length === 0) &&
              styles.saveButtonDisabled,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>Save purchase</Text>
          )}
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  content: {
    paddingBottom: 36,
    gap: spacing.lg,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  selectedOption: {
    borderColor: colors.primary,
    backgroundColor: '#EAF2FF',
  },
  optionText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  selectedOptionText: {
    color: colors.primary,
    fontWeight: '700',
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  productList: {
    gap: spacing.sm,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  productInfo: {
    flex: 1,
    gap: 4,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  productMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 9,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  disabledButtonText: {
    color: colors.textSecondary,
  },
  itemCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemTitleContainer: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  itemMeta: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  itemInputs: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfInput: {
    flex: 1,
  },
  lineTotal: {
    color: colors.text,
    fontWeight: '700',
    textAlign: 'right',
    fontSize: 13,
  },
  summary: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  totalLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  totalValue: {
    color: colors.primary,
    fontSize: 19,
    fontWeight: '700',
  },
  remainingValue: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  saveButton: {
    minHeight: 52,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
