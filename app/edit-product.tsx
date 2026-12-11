
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronLeft, Check } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Input from '@/src/components/ui/Input';
import Button from '@/src/components/ui/Button';

import {
  getProductFormOptions,
  type ProductFormOption,
} from '@/src/features/inventory/repositories/productFormRepository';

import {
  getProductById,
  updateProduct,
} from '@/src/features/inventory/repositories/productRepository';

import type { Product } from '@/src/features/inventory/types/product';
import { colors, spacing } from '@/src/theme';

type SelectionField = 'category' | 'supplier';

function parseMoney(value: string): number | null {
  const normalized = value.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const amount = Number(normalized) * 100;

  return Number.isSafeInteger(amount) ? amount : null;
}

function parseQuantity(value: string): number | null {
  const normalized = value.trim();

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const amount = Number(normalized);

  return Number.isFinite(amount) ? amount : null;
}

export default function EditProductScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const productId = Number(id);

  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<ProductFormOption[]>([]);
  const [suppliers, setSuppliers] = useState<ProductFormOption[]>([]);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [reorderLevel, setReorderLevel] = useState('');
  const [description, setDescription] = useState('');

  const [expandedField, setExpandedField] =
    useState<SelectionField | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadData() {
        setLoading(true);
        setError('');

        try {
          if (!Number.isInteger(productId) || productId <= 0) {
            throw new Error('Invalid product ID.');
          }

          const [loadedProduct, options] = await Promise.all([
            getProductById(db, productId),
            getProductFormOptions(db),
          ]);

          if (!loadedProduct || loadedProduct.is_active !== 1) {
            throw new Error('Product not found or inactive.');
          }

          if (!active) return;

          setProduct(loadedProduct);
          setCategories(options.categories);
          setSuppliers(options.suppliers);

          setName(loadedProduct.name);
          setSku(loadedProduct.sku ?? '');
          setBarcode(loadedProduct.barcode ?? '');
          setCategoryId(loadedProduct.category_id);
          setSupplierId(loadedProduct.default_supplier_id);
          setPurchasePrice(String(loadedProduct.purchase_price / 100));
          setSellingPrice(String(loadedProduct.selling_price / 100));
          setReorderLevel(String(loadedProduct.reorder_level));
          setDescription(loadedProduct.description ?? '');
        } catch (err) {
          if (active) {
            setError(
              err instanceof Error
                ? err.message
                : 'Unable to load product.',
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      loadData();

      return () => {
        active = false;
      };
    }, [db, productId]),
  );

  const selectedCategory = categories.find(
    (item) => item.id === categoryId,
  );

  const selectedSupplier = suppliers.find(
    (item) => item.id === supplierId,
  );

  function toggleField(field: SelectionField) {
    setExpandedField((current) =>
      current === field ? null : field,
    );
  }

  async function handleSave() {
    setError('');

    if (!product) return;

    if (!name.trim()) {
      setError('Enter a product name.');
      return;
    }

    const purchasePricePaise = parseMoney(purchasePrice);
    const sellingPricePaise = parseMoney(sellingPrice);
    const reorderLevelValue = parseQuantity(reorderLevel);

    if (purchasePricePaise === null) {
      setError('Enter a valid purchase price with up to 2 decimals.');
      return;
    }

    if (sellingPricePaise === null) {
      setError('Enter a valid selling price with up to 2 decimals.');
      return;
    }

    if (reorderLevelValue === null) {
      setError('Enter a valid low-stock alert quantity.');
      return;
    }

    setSaving(true);

    try {
      await updateProduct(db, product.id, {
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        categoryId,
        unitId: product.unit_id,
        supplierId,
        purchasePrice: purchasePricePaise,
        sellingPrice: sellingPricePaise,
        reorderLevel: reorderLevelValue,
        description: description.trim() || null,
      });

      router.back();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';

      if (message.includes('products.sku')) {
        setError('This SKU already exists.');
      } else if (message.includes('products.barcode')) {
        setError('This barcode already exists.');
      } else {
        setError(message || 'Unable to update product.');
      }
    } finally {
      setSaving(false);
    }
  }

  function renderSelector(
    field: SelectionField,
    label: string,
    selected: ProductFormOption | undefined,
    options: ProductFormOption[],
  ) {
    const expanded = expandedField === field;

    return (
      <View style={styles.selectorWrapper}>
        <Text style={styles.label}>{label}</Text>

        <Pressable
          style={styles.selector}
          onPress={() => toggleField(field)}
        >
          <Text style={selected ? styles.selectorValue : styles.placeholder}>
            {selected?.name ?? `Select ${label.toLowerCase()}`}
          </Text>
          <ChevronDown size={19} color={colors.textSecondary} />
        </Pressable>

        {expanded && (
          <View style={styles.optionsList}>
            <Pressable
              style={styles.option}
              onPress={() => {
                if (field === 'category') setCategoryId(null);
                if (field === 'supplier') setSupplierId(null);
                setExpandedField(null);
              }}
            >
              <Text style={styles.optionText}>None</Text>
              {!selected && <Check size={17} color={colors.primary} />}
            </Pressable>

            {options.map((option) => {
              const isSelected = selected?.id === option.id;

              return (
                <Pressable
                  key={option.id}
                  style={styles.option}
                  onPress={() => {
                    if (field === 'category') setCategoryId(option.id);
                    if (field === 'supplier') setSupplierId(option.id);
                    setExpandedField(null);
                  }}
                >
                  <Text style={styles.optionText}>{option.name}</Text>
                  {isSelected && (
                    <Check size={17} color={colors.primary} />
                  )}
                </Pressable>
              );
            })}

            {options.length === 0 && (
              <Text style={styles.helperText}>No options available.</Text>
            )}
          </View>
        )}
      </View>
    );
  }

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading product...</Text>
        </View>
      </ScreenContainer>
    );
  }

  if (!product || error && !name) {
    return (
      <ScreenContainer>
        <ScreenHeader title="Edit Product" />
        <View style={styles.center}>
          <Text style={styles.errorText}>{error || 'Product not found.'}</Text>
          <Button title="Go Back" variant="outline" onPress={() => router.back()} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={23} color={colors.text} />
        </Pressable>
        <ScreenHeader
          title="Edit Product"
          subtitle="Update product information"
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Basic information</Text>

          <Input
            label="Product name *"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />

          <Input
            label="SKU"
            value={sku}
            onChangeText={setSku}
            autoCapitalize="characters"
          />

          <Input
            label="Barcode"
            value={barcode}
            onChangeText={setBarcode}
            keyboardType="numeric"
          />

          {renderSelector('category', 'Category', selectedCategory, categories)}
          {renderSelector('supplier', 'Default supplier', selectedSupplier, suppliers)}

          <View style={styles.readOnlyBox}>
            <Text style={styles.label}>Measurement unit</Text>
            <Text style={styles.readOnlyValue}>
              {product.unit_name} ({product.unit_abbreviation})
            </Text>
            <Text style={styles.helperText}>
              The unit cannot be changed here because the product may have
              existing stock and movement history.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pricing</Text>

          <Input
            label="Purchase price (₹) *"
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            keyboardType="decimal-pad"
          />

          <Input
            label="Selling price (₹) *"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Stock settings</Text>

          <View style={styles.readOnlyBox}>
            <Text style={styles.label}>Current stock</Text>
            <Text style={styles.readOnlyValue}>
              {product.current_stock} {product.unit_abbreviation}
            </Text>
            <Text style={styles.helperText}>
              Current stock is managed separately through stock movements.
            </Text>
          </View>

          <Input
            label="Low stock alert level"
            value={reorderLevel}
            onChangeText={setReorderLevel}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional information</Text>

          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={styles.descriptionInput}
          />
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Button
          title="Save Changes"
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          fullWidth
        />

        <Button
          title="Cancel"
          variant="outline"
          onPress={() => router.back()}
          disabled={saving}
          fullWidth
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  backButton: {
    padding: spacing.xs,
  },
  content: {
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  selectorWrapper: {
    gap: spacing.xs,
  },
  selector: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorValue: {
    color: colors.text,
    fontSize: 14,
  },
  placeholder: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  optionsList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  option: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontSize: 14,
  },
  readOnlyBox: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 10,
    gap: spacing.xs,
  },
  readOnlyValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  helperText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descriptionInput: {
    minHeight: 100,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
});
