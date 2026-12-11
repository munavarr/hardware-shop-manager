
import type { SQLiteDatabase } from 'expo-sqlite';

import type {
    CreateProductInput,
    Product,
    UpdateProductInput,
} from '../types/product';

function validateProduct(input: {
    name: string;
    unitId: number;
    purchasePrice: number;
    sellingPrice: number;
    reorderLevel?: number;
}) {
    if (!input.name.trim()) {
        throw new Error('Product name is required');
    }

    if (!Number.isInteger(input.unitId) || input.unitId <= 0) {
        throw new Error('A valid unit is required');
    }

    if (
        !Number.isSafeInteger(input.purchasePrice) ||
        input.purchasePrice < 0 ||
        !Number.isSafeInteger(input.sellingPrice) ||
        input.sellingPrice < 0
    ) {
        throw new Error('Prices must be non-negative integer paise values');
    }

    if (
        input.reorderLevel !== undefined &&
        (!Number.isFinite(input.reorderLevel) || input.reorderLevel < 0)
    ) {
        throw new Error('Reorder level must be a non-negative number');
    }
}


export async function createProduct(
    db: SQLiteDatabase,
    input: CreateProductInput
): Promise<number> {
    validateProduct(input);

    const openingStock = input.openingStock ?? 0;

    if (!Number.isFinite(openingStock) || openingStock < 0) {
        throw new Error('Opening stock must be a non-negative number');
    }

    let productId = 0;

    await db.withExclusiveTransactionAsync(async (tx) => {
        const result = await tx.runAsync(
            `INSERT INTO products (
        name,
        sku,
        barcode,
        category_id,
        unit_id,
        default_supplier_id,
        purchase_price,
        selling_price,
        current_stock,
        reorder_level,
        description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            input.name.trim(),
            input.sku?.trim() || null,
            input.barcode?.trim() || null,
            input.categoryId ?? null,
            input.unitId,
            input.supplierId ?? null,
            input.purchasePrice,
            input.sellingPrice,
            openingStock,
            input.reorderLevel ?? 0,
            input.description?.trim() || null
        );

        productId = result.lastInsertRowId;

        if (openingStock > 0) {
            await tx.runAsync(
                `INSERT INTO stock_movements (
          product_id,
          movement_type,
          quantity,
          quantity_delta,
          stock_before,
          stock_after,
          note
        ) VALUES (?, 'opening_stock', ?, ?, 0, ?, ?)`,
                productId,
                openingStock,
                openingStock,
                openingStock,
                'Initial opening stock'
            );
        }
    });

    return productId;
}


export async function getProducts(
    db: SQLiteDatabase,
    search = ''
): Promise<Product[]> {
    const searchTerm = `%${search.trim()}%`;

    return db.getAllAsync<Product>(
        `SELECT
      p.*,
      c.name AS category_name,
      u.name AS unit_name,
      u.abbreviation AS unit_abbreviation
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    INNER JOIN units u ON u.id = p.unit_id
    WHERE p.is_active = 1
      AND (
        p.name LIKE ? COLLATE NOCASE
        OR p.sku LIKE ? COLLATE NOCASE
        OR p.barcode LIKE ? COLLATE NOCASE
      )
    ORDER BY p.name COLLATE NOCASE ASC`,
        searchTerm,
        searchTerm,
        searchTerm
    );
}

export async function getProductById(
    db: SQLiteDatabase,
    productId: number
): Promise<Product | null> {
    return db.getFirstAsync<Product>(
        `SELECT
      p.*,
      c.name AS category_name,
      u.name AS unit_name,
      u.abbreviation AS unit_abbreviation
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    INNER JOIN units u ON u.id = p.unit_id
    WHERE p.id = ?`,
        productId
    );
}

export async function updateProduct(
    db: SQLiteDatabase,
    productId: number,
    input: UpdateProductInput
): Promise<void> {
    validateProduct(input);

    await db.runAsync(
        `UPDATE products SET
      name = ?,
      sku = ?,
      barcode = ?,
      category_id = ?,
      unit_id = ?,
      default_supplier_id = ?,
      purchase_price = ?,
      selling_price = ?,
      reorder_level = ?,
      description = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND is_active = 1`,
        input.name.trim(),
        input.sku?.trim() || null,
        input.barcode?.trim() || null,
        input.categoryId ?? null,
        input.unitId,
        input.supplierId ?? null,
        input.purchasePrice,
        input.sellingPrice,
        input.reorderLevel ?? 0,
        input.description?.trim() || null,
        productId
    );
}

export async function deactivateProduct(
    db: SQLiteDatabase,
    productId: number
): Promise<void> {
    await db.runAsync(
        `UPDATE products
     SET is_active = 0,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND is_active = 1`,
        productId
    );
}


export async function getLowStockProducts(
    db: SQLiteDatabase
): Promise<Product[]> {
    return db.getAllAsync<Product>(
        `SELECT
            p.*,
            c.name AS category_name,
            u.name AS unit_name,
            u.abbreviation AS unit_abbreviation
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        INNER JOIN units u ON u.id = p.unit_id
        WHERE p.is_active = 1
          AND p.reorder_level > 0
          AND p.current_stock <= p.reorder_level
        ORDER BY
            p.current_stock ASC,
            p.name COLLATE NOCASE ASC`
    );
}

