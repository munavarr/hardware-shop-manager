
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Search, TrendingDown, TrendingUp } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Button from '@/src/components/ui/Button';

import { getProducts } from '@/src/features/inventory/repositories/productRepository';
import { adjustStock } from '@/src/features/inventory/repositories/stockRepository';
import type { Product } from '@/src/features/inventory/types/product';
import { colors } from '@/src/theme';

type AdjustmentType = 'adjustment_in' | 'adjustment_out';

export default function StockAdjustmentScreen() {
  const db = useSQLiteContext();

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<AdjustmentType>('adjustment_in');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const result = await getProducts(db);
      setProducts(result);
    } catch (error) {
      console.error('Failed to load products:', error);
      Alert.alert('Error', 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadProducts();
    }, [loadProducts])
  );

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return products;

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        (product.sku ?? '').toLowerCase().includes(term)
    );
  }, [products, search]);

  const handleSave = async () => {
    if (!selectedProduct) {
      Alert.alert('Select product', 'Please select a product first.');
      return;
    }

    const parsedQuantity = Number(quantity);

    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      Alert.alert('Invalid quantity', 'Enter a quantity greater than zero.');
      return;
    }

    if (!note.trim()) {
      Alert.alert('Reason required', 'Please enter a reason for this adjustment.');
      return;
    }

    setSaving(true);

    try {
      await adjustStock(db, {
        productId: selectedProduct.id,
        type,
        quantity: parsedQuantity,
        note: note.trim(),
      });

      Alert.alert('Success', 'Stock adjusted successfully.', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Stock adjustment failed:', error);

      Alert.alert(
        'Adjustment failed',
        error instanceof Error
          ? error.message
          : 'Unable to adjust stock.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Stock Adjustment"
          subtitle="Increase or decrease product stock"
        />

        <Text style={styles.sectionTitle}>Select product</Text>

        <View style={styles.searchContainer}>
          <Search size={18} color={colors.textSecondary} />

          <TextInput
            style={styles.searchInput}
            placeholder="Search product name or SKU..."
            placeholderTextColor={colors.textSecondary}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
          />
        ) : (
          <View style={styles.productList}>
            {filteredProducts.map((product) => {
              const selected = selectedProduct?.id === product.id;

              return (
                <Pressable
                  key={product.id}
                  onPress={() => setSelectedProduct(product)}
                  style={[
                    styles.productItem,
                    selected && styles.selectedProduct,
                  ]}
                >
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productMeta}>
                      {product.sku ? `SKU: ${product.sku} • ` : ''}
                      Stock: {product.current_stock} {product.unit_abbreviation}
                    </Text>
                  </View>

                  <View style={styles.radioOuter}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}

            {filteredProducts.length === 0 && (
              <Text style={styles.emptyText}>No products found.</Text>
            )}
          </View>
        )}

        {selectedProduct && (
          <>
            <View style={styles.selectedInfo}>
              <Text style={styles.selectedLabel}>Selected product</Text>
              <Text style={styles.selectedName}>
                {selectedProduct.name}
              </Text>
              <Text style={styles.currentStock}>
                Current stock: {selectedProduct.current_stock}{' '}
                {selectedProduct.unit_abbreviation}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Adjustment type</Text>

            <View style={styles.typeContainer}>
              <Pressable
                onPress={() => setType('adjustment_in')}
                style={[
                  styles.typeButton,
                  type === 'adjustment_in' && styles.increaseSelected,
                ]}
              >
                <TrendingUp
                  size={19}
                  color={type === 'adjustment_in' ? '#15803D' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.typeText,
                    type === 'adjustment_in' && styles.increaseText,
                  ]}
                >
                  Increase
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setType('adjustment_out')}
                style={[
                  styles.typeButton,
                  type === 'adjustment_out' && styles.decreaseSelected,
                ]}
              >
                <TrendingDown
                  size={19}
                  color={type === 'adjustment_out' ? '#DC2626' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.typeText,
                    type === 'adjustment_out' && styles.decreaseText,
                  ]}
                >
                  Decrease
                </Text>
              </Pressable>
            </View>

            <Text style={styles.sectionTitle}>Quantity</Text>

            <TextInput
              style={styles.input}
              placeholder={`Quantity (${selectedProduct.unit_abbreviation})`}
              placeholderTextColor={colors.textSecondary}
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
            />

            <Text style={styles.sectionTitle}>Reason for adjustment</Text>

            <TextInput
              style={[styles.input, styles.noteInput]}
              placeholder="e.g. Damaged goods, physical stock correction..."
              placeholderTextColor={colors.textSecondary}
              value={note}
              onChangeText={setNote}
              multiline
              textAlignVertical="top"
            />

            <Button
              title={saving ? 'Saving...' : 'Save Adjustment'}
              fullWidth
              disabled={saving}
              onPress={handleSave}
            />
          </>
        )}

        <Button
          title="Cancel"
          variant="outline"
          fullWidth
          onPress={() => router.back()}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  loader: {
    marginVertical: 20,
  },
  productList: {
    gap: 8,
    maxHeight: 260,
  },
  productItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
  },
  selectedProduct: {
    borderColor: colors.primary,
    backgroundColor: `${colors.primary}10`,
  },
  productInfo: {
    flex: 1,
    gap: 4,
  },
  productName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  productMeta: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: 'center',
    padding: 16,
  },
  selectedInfo: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 14,
    gap: 5,
  },
  selectedLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  selectedName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  currentStock: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  typeContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  increaseSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  decreaseSelected: {
    backgroundColor: '#FEE2E2',
    borderColor: '#DC2626',
  },
  typeText: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  increaseText: {
    color: '#15803D',
  },
  decreaseText: {
    color: '#DC2626',
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
  },
  noteInput: {
    minHeight: 90,
    paddingTop: 12,
  },
});
