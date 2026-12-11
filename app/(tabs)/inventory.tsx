
import { useCallback, useState } from 'react';

import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { AlertTriangle, Package, RefreshCw } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import SearchBar from '@/src/components/shared/SearchBar';
import Card from '@/src/components/ui/Card';

import { getProducts } from '@/src/features/inventory/repositories/productRepository';
import type { Product } from '@/src/features/inventory/types/product';
import { colors, spacing } from '@/src/theme';

import { router, useFocusEffect } from 'expo-router';
import { Plus } from 'lucide-react-native';
import Button from '@/src/components/ui/Button';

function formatPrice(paise: number) {
    return `₹${(paise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function getStockStatus(product: Product) {
    if (product.current_stock <= 0) {
        return { label: 'Out of stock', color: colors.danger };
    }

    if (product.current_stock <= product.reorder_level) {
        return { label: 'Low stock', color: colors.warning };
    }

    return { label: 'In stock', color: colors.success };
}

export default function InventoryScreen() {
    const db = useSQLiteContext();

    const [products, setProducts] = useState<Product[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadProducts = useCallback(async () => {
        try {
            setError(null);
            const result = await getProducts(db, search);
            setProducts(result);
        } catch (err) {
            console.error('Failed to load products:', err);
            setError('Unable to load inventory. Please try again.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [db, search]);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            loadProducts();
        }, [loadProducts])
    );

    const handleRefresh = () => {
        setRefreshing(true);
        loadProducts();
    };

    const lowStockCount = products.filter(
        (product) =>
            product.reorder_level > 0 &&
            product.current_stock <= product.reorder_level
    ).length;


    const renderProduct = ({ item }: { item: Product }) => {
        const status = getStockStatus(item);

        return (
            <Pressable
                onPress={() =>
                    router.push({
                        pathname: '/product/[id]',
                        params: { id: String(item.id) },
                    })
                }
                accessibilityRole="button"
            >
                <Card style={styles.productCard}>
                    <View style={styles.productTop}>
                        <View style={styles.productInfo}>
                            <Text style={styles.productName}>{item.name}</Text>

                            <Text style={styles.productMeta}>
                                {item.sku ? `SKU: ${item.sku}` : 'No SKU'}
                                {item.category_name ? `  •  ${item.category_name}` : ''}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.statusBadge,
                                { backgroundColor: `${status.color}18` },
                            ]}
                        >
                            <View
                                style={[
                                    styles.statusDot,
                                    { backgroundColor: status.color },
                                ]}
                            />
                            <Text style={[styles.statusText, { color: status.color }]}>
                                {status.label}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.productDivider} />

                    <View style={styles.productBottom}>
                        <View>
                            <Text style={styles.detailLabel}>Selling price</Text>
                            <Text style={styles.price}>
                                {formatPrice(item.selling_price)}
                            </Text>
                        </View>

                        <View style={styles.stockInfo}>
                            <Text style={styles.detailLabel}>Available stock</Text>
                            <Text style={styles.stock}>
                                {item.current_stock} {item.unit_abbreviation}
                            </Text>
                        </View>
                    </View>
                </Card>
            </Pressable>
        );
    };


    return (
        <ScreenContainer>
            <FlatList
                data={products}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderProduct}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                    />
                }
                ListHeaderComponent={
                    <View>

                        <ScreenHeader
                            title="Inventory"
                            subtitle="Manage your products and stock"
                            rightElement={
                                <Button
                                    title="Add"
                                    onPress={() => router.push('/add-product')}
                                />
                            }
                        />

                        <View style={styles.headerActions}>
                            <Button
                                title="Adjust stock"
                                variant="outline"
                                onPress={() => router.push('/stock-adjustment')}
                                style={styles.actionButton}
                            />
                            <Button
                                title="History"
                                variant="outline"
                                onPress={() => router.push('/stock-history')}
                                style={styles.actionButton}
                            />
                            <Button
                                title="Low stock"
                                variant="outline"
                                onPress={() => router.push('/low-stock')}
                                style={styles.actionButton}
                            />
                        </View>


                        <SearchBar
                            placeholder="Search name, SKU or barcode..."
                            onChangeText={setSearch}
                        />

                        <View style={styles.summaryRow}>
                            <View style={styles.summaryCard}>
                                <Package size={20} color={colors.primary} />
                                <Text style={styles.summaryValue}>{products.length}</Text>
                                <Text style={styles.summaryLabel}>Products</Text>
                            </View>

                            <View style={styles.summaryCard}>
                                <AlertTriangle size={20} color={colors.warning} />
                                <Text style={styles.summaryValue}>{lowStockCount}</Text>
                                <Text style={styles.summaryLabel}>Low stock</Text>
                            </View>
                        </View>

                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>All products</Text>
                            <Text style={styles.resultCount}>
                                {products.length} items
                            </Text>
                        </View>
                    </View>
                }
                ListEmptyComponent={
                    loading ? (
                        <View style={styles.centerState}>
                            <ActivityIndicator size="large" color={colors.primary} />
                            <Text style={styles.stateText}>Loading inventory...</Text>
                        </View>
                    ) : error ? (
                        <View style={styles.centerState}>
                            <Text style={styles.errorText}>{error}</Text>
                            <Pressable onPress={handleRefresh} style={styles.retryButton}>
                                <RefreshCw size={16} color={colors.primary} />
                                <Text style={styles.retryText}>Try again</Text>
                            </Pressable>
                        </View>
                    ) : (
                        <View style={styles.centerState}>
                            <Package size={36} color={colors.textSecondary} />
                            <Text style={styles.emptyTitle}>
                                {search ? 'No matching products' : 'No products yet'}
                            </Text>
                            <Text style={styles.stateText}>
                                {search
                                    ? 'Try searching with another name or SKU.'
                                    : 'Your products will appear here once added.'}
                            </Text>
                        </View>
                    )
                }
            />
        </ScreenContainer>
    );
}

const styles = StyleSheet.create({
    listContent: {
        paddingTop: spacing.md,
        paddingBottom: spacing.xxl,
        flexGrow: 1,
    },
    summaryRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.lg,
    },
    summaryCard: {
        flex: 1,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        padding: spacing.md,
        gap: spacing.xs,
    },
    summaryValue: {
        fontSize: 23,
        fontWeight: '700',
        color: colors.text,
    },
    summaryLabel: {
        fontSize: 13,
        color: colors.textSecondary,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: spacing.xl,
        marginBottom: spacing.md,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: colors.text,
    },
    resultCount: {
        fontSize: 13,
        color: colors.textSecondary,
    },
    productCard: {
        marginBottom: spacing.md,
    },
    productTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    productInfo: {
        flex: 1,
    },
    productName: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.text,
    },
    headerActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: spacing.md,
    },
    actionButton: {
        flexGrow: 1,
    },
    productMeta: {
        fontSize: 12,
        color: colors.textSecondary,
        marginTop: spacing.xs,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 20,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '600',
    },
    productDivider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.md,
    },
    productBottom: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    stockInfo: {
        alignItems: 'flex-end',
    },
    detailLabel: {
        fontSize: 12,
        color: colors.textSecondary,
    },
    price: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.text,
        marginTop: 4,
    },
    stock: {
        fontSize: 15,
        fontWeight: '600',
        color: colors.text,
        marginTop: 4,
    },
    centerState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.xxl,
        gap: spacing.sm,
    },
    stateText: {
        fontSize: 13,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.text,
    },
    errorText: {
        color: colors.danger,
        fontSize: 14,
        textAlign: 'center',
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        padding: spacing.sm,
    },
    retryText: {
        color: colors.primary,
        fontWeight: '600',
    },
});
