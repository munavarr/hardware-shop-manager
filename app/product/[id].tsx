
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useFocusEffect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Card from '@/src/components/ui/Card';
import Button from '@/src/components/ui/Button';

import { getProductById } from '@/src/features/inventory/repositories/productRepository';
import type { Product } from '@/src/features/inventory/types/product';
import { colors } from '@/src/theme';

function formatPrice(amountInPaise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amountInPaise / 100);
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '—'}</Text>
    </View>
  );
}

export default function ProductDetailsScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();

  const productId = Number(id);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProduct = useCallback(async () => {
    if (!Number.isInteger(productId) || productId <= 0) {
      setError('Invalid product ID.');
      setProduct(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await getProductById(db, productId);
      setProduct(result);

      if (!result) {
        setError('This product could not be found.');
      }
    } catch (err) {
      console.error('Failed to load product:', err);
      setError('Unable to load product details. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [db, productId]);

  useFocusEffect(
    useCallback(() => {
      loadProduct();
    }, [loadProduct])
  );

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

  if (!product) {
    return (
      <ScreenContainer>
        <View style={styles.topBar}>
          <Button
            title="Back"
            variant="outline"
            onPress={() => router.back()}
          />
        </View>

        <View style={styles.center}>
          <Text style={styles.errorText}>
            {error || 'Product not found.'}
          </Text>
          <Button title="Try again" onPress={loadProduct} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <Button
          title="Back"
          variant="outline"
          onPress={() => router.back()}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title={product.name}
          subtitle={product.sku ? `SKU: ${product.sku}` : 'Product details'}
        />

        {/* Stock overview */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Stock overview</Text>

          <View style={styles.stockOverview}>
            <Text style={styles.stockNumber}>
              {product.current_stock}
            </Text>
            <Text style={styles.stockUnit}>
              {product.unit_name} ({product.unit_abbreviation})
            </Text>
          </View>

          <DetailRow
            label="Low stock alert level"
            value={`${product.reorder_level} ${product.unit_abbreviation}`}
          />

          <DetailRow
            label="Product status"
            value={product.is_active ? 'Active' : 'Inactive'}
          />
        </Card>

        {/* Basic information */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Basic information</Text>

          <DetailRow label="Product name" value={product.name} />
          <DetailRow label="SKU" value={product.sku ?? ''} />
          <DetailRow label="Barcode" value={product.barcode ?? ''} />
          <DetailRow label="Category" value={product.category_name ?? ''} />
          <DetailRow label="Unit" value={product.unit_name} />

          <DetailRow
            label="Default supplier ID"
            value={product.default_supplier_id?.toString() ?? ''}
          />
        </Card>

        {/* Pricing */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Pricing</Text>

          <DetailRow
            label="Purchase price"
            value={formatPrice(product.purchase_price)}
          />

          <DetailRow
            label="Selling price"
            value={formatPrice(product.selling_price)}
          />
        </Card>

        {/* Additional information */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Additional information</Text>

          <DetailRow
            label="Description"
            value={product.description ?? ''}
          />

          <DetailRow label="Created" value={product.created_at} />
          <DetailRow label="Last updated" value={product.updated_at} />
        </Card>

        {/* Actions */}
        <View style={styles.footer}>
          <Button
            title="Edit Product"
            fullWidth
            onPress={() =>
              router.push({
                pathname: '/edit-product',
                params: { id: String(product.id) },
              })
            }
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
    gap: 16,
  },
  topBar: {
    marginBottom: 12,
  },
  card: {
    padding: 16,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  stockOverview: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  stockNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.primary,
  },
  stockUnit: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  label: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  value: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'right',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  errorText: {
    color: colors.text,
    fontSize: 15,
    textAlign: 'center',
  },
  footer: {
    marginTop: 8,
    gap: 12,
  },
});
