
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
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

import { createProduct } from '@/src/features/inventory/repositories/productRepository';
import { colors, spacing } from '@/src/theme';

type SelectionField = 'unit' | 'category' | 'supplier';

function parseMoney(value: string): number | null {
  const normalized = value.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const paise = Math.round(Number(normalized) * 100);

  return Number.isSafeInteger(paise) ? paise : null;
}

function parseQuantity(value: string): number | null {
  if (!/^\d+(\.\d+)?$/.test(value.trim())) {
    return null;
  }

  const quantity = Number(value);

  return Number.isFinite(quantity) ? quantity : null;
}

export default function AddProductScreen() {
  const db = useSQLiteContext();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('0');
  const [description, setDescription] = useState('');

  const [units, setUnits] = useState<ProductFormOption[]>([]);
  const [categories, setCategories] = useState<ProductFormOption[]>([]);
  const [suppliers, setSuppliers] = useState<ProductFormOption[]>([]);

  const [unitId, setUnitId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState<number | null>(null);

  const [expandedField, setExpandedField] = useState<SelectionField | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function loadOptions() {
      try {
        const result = await getProductFormOptions(db);

        if (!mounted) return;

        setUnits(result.units);
        setCategories(result.categories);
        setSuppliers(result.suppliers);

        if (result.units.length > 0) {
          setUnitId(result.units[0].id);
        }
      } catch (error) {
        console.error('Failed to load product options:', error);
        if (mounted) {
          setFormError('Unable to load units and other product options.');
        }
      } finally {
        if (mounted) setLoadingOptions(false);
      }
    }

    loadOptions();

    return () => {
      mounted = false;
    };
  }, [db]);

  const selectedUnit = units.find((item) => item.id === unitId);
  const selectedCategory = categories.find((item) => item.id === categoryId);
  const selectedSupplier = suppliers.find((item) => item.id === supplierId);

  function toggleField(field: SelectionField) {
    setExpandedField((current) => current === field ? null : field);
  }

  function selectOption(field: SelectionField, option: ProductFormOption) {
    if (field === 'unit') setUnitId(option.id);
    if (field === 'category') setCategoryId(option.id);
    if (field === 'supplier') setSupplierId(option.id);

    setExpandedField(null);
  }

  async function handleSave() {
    setFormError('');

    if (!name.trim()) {
      setFormError('Enter a product name.');
      return;
    }

    if (unitId === null) {
      setFormError('Select a unit of measurement.');
      return;
    }

    const purchasePricePaise = parseMoney(purchasePrice);
    const sellingPricePaise = parseMoney(sellingPrice);
    const openingStockValue = parseQuantity(openingStock);
    const reorderLevelValue = parseQuantity(reorderLevel);

    if (purchasePricePaise === null) {
      setFormError('Enter a valid purchase price (maximum 2 decimal places).');
      return;
    }

    if (sellingPricePaise === null) {
      setFormError('Enter a valid selling price (maximum 2 decimal places).');
      return;
    }

    if (openingStockValue === null) {
      setFormError('Enter a valid opening stock quantity.');
      return;
    }

    if (reorderLevelValue === null) {
      setFormError('Enter a valid reorder level.');
      return;
    }

    setSaving(true);

    try {
      await createProduct(db, {
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        categoryId,
        unitId,
        supplierId,
        purchasePrice: purchasePricePaise,
        sellingPrice: sellingPricePaise,
        openingStock: openingStockValue,
        reorderLevel: reorderLevelValue,
        description: description.trim() || null,
      });

      Alert.alert('Product added', `${name.trim()} was added to inventory.`, [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Failed to create product:', error);

      const message = error instanceof Error ? error.message : '';

      if (message.includes('products.sku')) {
        setFormError('This SKU already exists. Enter a different SKU.');
      } else if (message.includes('products.barcode')) {
        setFormError('This barcode already exists. Enter a different barcode.');
      } else {
        setFormError(message || 'Unable to save the product. Please try again.');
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
    required = false,
  ) {
    const isExpanded = expandedField === field;

    return (
      <View style={styles.selectorWrapper}>
        <Text style={styles.label}>
          {label}{required ? ' *' : ''}
        </Text>

        <Pressable
          style={styles.selector}
          onPress={() => toggleField(field)}
          disabled={loadingOptions}
        >
          <Text style={selected ? styles.selectorValue : styles.placeholder}>
            {selected
              ? `${selected.name}${selected.abbreviation ? ` (${selected.abbreviation})` : ''}`
              : `Select ${label.toLowerCase()}`}
          </Text>
          <ChevronDown size={19} color={colors.textSecondary} />
        </Pressable>

        {isExpanded && (
          <View style={styles.optionsList}>
            {field !== 'unit' && (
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
            )}

            {options.map((option) => {
              const isSelected = selected?.id === option.id;

              return (
                <Pressable
                  key={option.id}
                  style={styles.option}
                  onPress={() => selectOption(field, option)}
                >
                  <Text style={styles.optionText}>
                    {option.name}
                    {option.abbreviation ? ` (${option.abbreviation})` : ''}
                  </Text>
                  {isSelected && <Check size={17} color={colors.primary} />}
                </Pressable>
              );
            })}

            {options.length === 0 && (
              <Text style={styles.noOptions}>
                No {label.toLowerCase()} available yet.
              </Text>
            )}
          </View>
        )}
      </View>
    );
  }

  if (loadingOptions) {
    return (
      <ScreenContainer>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading product options...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={10}
          >
            <ChevronLeft size={23} color={colors.text} />
          </Pressable>

          <ScreenHeader
            title="Add Product"
            subtitle="Enter the product details"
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
              placeholder="e.g. PVC Pipe 1 inch"
              autoCapitalize="words"
              returnKeyType="next"
            />

            <Input
              label="SKU"
              value={sku}
              onChangeText={setSku}
              placeholder="Enter product SKU (optional)"
              autoCapitalize="characters"
            />

            <Input
              label="Barcode"
              value={barcode}
              onChangeText={setBarcode}
              placeholder="Enter barcode (optional)"
              keyboardType="numeric"
            />

            {renderSelector('category', 'Category', selectedCategory, categories)}
            {renderSelector('unit', 'Unit', selectedUnit, units, true)}
            {renderSelector('supplier', 'Default supplier', selectedSupplier, suppliers)}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pricing</Text>

            <Input
              label="Purchase price (₹) *"
              value={purchasePrice}
              onChangeText={setPurchasePrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />

            <Input
              label="Selling price (₹) *"
              value={sellingPrice}
              onChangeText={setSellingPrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <Text style={styles.helperText}>
              Prices are entered in rupees and stored internally as paise.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Stock information</Text>

            <Input
              label="Opening stock"
              value={openingStock}
              onChangeText={setOpeningStock}
              placeholder="0"
              keyboardType="decimal-pad"
            />

            <Input
              label="Low stock alert level"
              value={reorderLevel}
              onChangeText={setReorderLevel}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Additional information</Text>

            <Input
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="Optional product description"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={styles.descriptionInput}
            />
          </View>

          {!!formError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          )}

          <Button
            title="Save product"
            onPress={handleSave}
            loading={saving}
            disabled={saving || units.length === 0}
            fullWidth
          />

          <Button
            title="Cancel"
            variant="outline"
            onPress={() => router.back()}
            disabled={saving}
            fullWidth
            style={styles.cancelButton}
          />

          <Text style={styles.requiredNote}>
            * Required fields
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  backButton: {
    width: 38,
    height: 44,
    justifyContent: 'center',
  },
  content: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  selectorWrapper: {
    gap: spacing.xs,
    zIndex: 1,
  },
  selector: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorValue: {
    color: colors.text,
    fontSize: 15,
  },
  placeholder: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  optionsList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  option: {
    minHeight: 45,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontSize: 14,
  },
  noOptions: {
    padding: spacing.md,
    color: colors.textSecondary,
    fontSize: 13,
  },
  helperText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descriptionInput: {
    minHeight: 100,
    paddingTop: spacing.md,
  },
  errorBox: {
    backgroundColor: '#FDECEC',
    borderRadius: 10,
    padding: spacing.md,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
  cancelButton: {
    marginTop: spacing.xs,
  },
  requiredNote: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
});
