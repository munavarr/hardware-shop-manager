
import type { SQLiteDatabase } from 'expo-sqlite';

export type StockAdjustmentInput = {
  productId: number;
  type: 'adjustment_in' | 'adjustment_out';
  quantity: number;
  note: string;
};

export interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  movement_type: string;
  quantity: number;
  quantity_delta: number;
  stock_before: number;
  stock_after: number;
  note: string | null;
  created_at: string;
}

export async function adjustStock(
  db: SQLiteDatabase,
  input: StockAdjustmentInput
): Promise<void> {
  const { productId, type, quantity, note } = input;

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new Error('Invalid product');
  }

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Quantity must be greater than zero');
  }

  if (!note.trim()) {
    throw new Error('Please provide a reason for the adjustment');
  }

  await db.withExclusiveTransactionAsync(async (tx) => {
    const product = await tx.getFirstAsync<{
      current_stock: number;
      is_active: number;
    }>(
      `SELECT current_stock, is_active
       FROM products
       WHERE id = ?`,
      productId
    );

    if (!product || !product.is_active) {
      throw new Error('Product not found or inactive');
    }

    const stockBefore = product.current_stock;
    const quantityDelta =
      type === 'adjustment_in' ? quantity : -quantity;

    const stockAfter = stockBefore + quantityDelta;

    if (stockAfter < 0) {
      throw new Error('Insufficient stock for this adjustment');
    }

    await tx.runAsync(
      `UPDATE products
       SET current_stock = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      stockAfter,
      productId
    );

    await tx.runAsync(
      `INSERT INTO stock_movements (
        product_id,
        movement_type,
        quantity,
        quantity_delta,
        stock_before,
        stock_after,
        note
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      productId,
      type,
      quantity,
      quantityDelta,
      stockBefore,
      stockAfter,
      note.trim()
    );
  });
}

export async function getStockMovements(
  db: SQLiteDatabase,
  productId?: number
): Promise<StockMovement[]> {
  if (
    productId !== undefined &&
    (!Number.isInteger(productId) || productId <= 0)
  ) {
    throw new Error('Invalid product ID');
  }

  if (productId !== undefined) {
    return db.getAllAsync<StockMovement>(
      `SELECT
        sm.*,
        p.name AS product_name
      FROM stock_movements sm
      INNER JOIN products p ON p.id = sm.product_id
      WHERE sm.product_id = ?
      ORDER BY sm.id DESC`,
      productId
    );
  }

  return db.getAllAsync<StockMovement>(
    `SELECT
      sm.*,
      p.name AS product_name
    FROM stock_movements sm
    INNER JOIN products p ON p.id = sm.product_id
    ORDER BY sm.id DESC`
  );
}
