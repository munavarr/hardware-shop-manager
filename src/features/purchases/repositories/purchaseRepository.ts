
import type { SQLiteDatabase } from 'expo-sqlite';

export interface PurchaseItemInput {
  productId: number;
  quantity: number;
  purchasePrice: number; // Integer paise
}

export type PurchasePaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'card'
  | 'upi'
  | 'other';

export interface CreatePurchaseInput {
  supplierId: number;
  invoiceNumber?: string | null;
  purchaseDate?: string;
  discount?: number; // Integer paise
  notes?: string | null;
  items: PurchaseItemInput[];
  initialPayment?: number; // Integer paise
  paymentMethod?: 'cash' | 'bank_transfer' | 'card' | 'upi' | 'other';
  paymentNotes?: string | null;
}

export interface Purchase {
  id: number;
  supplier_id: number;
  supplier_name: string;
  invoice_number: string | null;
  purchase_date: string;
  subtotal: number;
  discount: number;
  total_amount: number;
  paid_amount: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PurchaseItem {
  id: number;
  purchase_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  purchase_price: number;
  line_total: number;
}

export interface PurchasePayment {
  id: number;
  purchase_id: number;
  amount: number;
  payment_method: PurchasePaymentMethod;
  payment_date: string;
  notes: string | null;
}

function validateMoney(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer paise value`);
  }
}

function calculateLineTotal(
  quantity: number,
  price: number
): number {
  const total = Math.round(quantity * price);

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error('Purchase item total is invalid');
  }

  return total;
}

export async function createPurchase(
  db: SQLiteDatabase,
  input: CreatePurchaseInput
): Promise<number> {
  if (!Number.isInteger(input.supplierId) || input.supplierId <= 0) {
    throw new Error('A valid supplier is required');
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Add at least one product to the purchase');
  }

  const discount = input.discount ?? 0;
  const initialPayment = input.initialPayment ?? 0;

  validateMoney(discount, 'Discount');
  validateMoney(initialPayment, 'Initial payment');

  const paymentMethod = input.paymentMethod ?? 'cash';

  const validPaymentMethods = [
    'cash',
    'bank_transfer',
    'card',
    'upi',
    'other',
  ];

  if (!validPaymentMethods.includes(paymentMethod)) {
    throw new Error('Invalid payment method');
  }

  for (const item of input.items) {
    if (!Number.isInteger(item.productId) || item.productId <= 0) {
      throw new Error('Invalid product in purchase');
    }

    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('Purchase quantity must be greater than zero');
    }

    validateMoney(item.purchasePrice, 'Purchase price');
  }

  const seenProductIds = new Set<number>();

  for (const item of input.items) {
    if (seenProductIds.has(item.productId)) {
      throw new Error('A product can only appear once in a purchase');
    }

    seenProductIds.add(item.productId);
  }

  let purchaseId = 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const supplier = await tx.getFirstAsync<{ id: number }>(
      `SELECT id FROM suppliers WHERE id = ?`,
      input.supplierId
    );

    if (!supplier) {
      throw new Error('Supplier not found');
    }

    const purchaseItems: {
      productId: number;
      productName: string;
      quantity: number;
      purchasePrice: number;
      lineTotal: number;
      stockBefore: number;
      stockAfter: number;
    }[] = [];

    let subtotal = 0;

    for (const item of input.items) {
      const product = await tx.getFirstAsync<{
        id: number;
        name: string;
        current_stock: number;
        is_active: number;
      }>(
        `SELECT id, name, current_stock, is_active
         FROM products
         WHERE id = ?`,
        item.productId
      );

      if (!product || !product.is_active) {
        throw new Error(`Product not found or inactive: ${item.productId}`);
      }

      const lineTotal = calculateLineTotal(
        item.quantity,
        item.purchasePrice
      );

      if (!Number.isSafeInteger(subtotal + lineTotal)) {
        throw new Error('Purchase subtotal is too large');
      }

      subtotal += lineTotal;

      purchaseItems.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        purchasePrice: item.purchasePrice,
        lineTotal,
        stockBefore: product.current_stock,
        stockAfter: product.current_stock + item.quantity,
      });
    }

    if (discount > subtotal) {
      throw new Error('Discount cannot exceed purchase subtotal');
    }

    const totalAmount = subtotal - discount;

    if (initialPayment > totalAmount) {
      throw new Error('Initial payment cannot exceed purchase total');
    }

    const paymentStatus =
      totalAmount === 0 || initialPayment === totalAmount
        ? 'paid'
        : initialPayment === 0
          ? 'unpaid'
          : 'partial';

    const purchaseResult = await tx.runAsync(
      `INSERT INTO purchases (
        supplier_id,
        invoice_number,
        purchase_date,
        subtotal,
        discount,
        total_amount,
        paid_amount,
        payment_status,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.supplierId,
      input.invoiceNumber?.trim() || null,
      input.purchaseDate ?? new Date().toISOString(),
      subtotal,
      discount,
      totalAmount,
      initialPayment,
      paymentStatus,
      input.notes?.trim() || null
    );

    purchaseId = purchaseResult.lastInsertRowId;

    for (const item of purchaseItems) {
      await tx.runAsync(
        `INSERT INTO purchase_items (
          purchase_id,
          product_id,
          quantity,
          purchase_price,
          line_total
        ) VALUES (?, ?, ?, ?, ?)`,
        purchaseId,
        item.productId,
        item.quantity,
        item.purchasePrice,
        item.lineTotal
      );

      await tx.runAsync(
        `UPDATE products
         SET current_stock = ?,
             purchase_price = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        item.stockAfter,
        item.purchasePrice,
        item.productId
      );

      await tx.runAsync(
        `INSERT INTO stock_movements (
          product_id,
          movement_type,
          quantity,
          quantity_delta,
          stock_before,
          stock_after,
          reference_type,
          reference_id,
          note
        ) VALUES (?, 'purchase', ?, ?, ?, ?, 'purchase', ?, ?)`,
        item.productId,
        item.quantity,
        item.quantity,
        item.stockBefore,
        item.stockAfter,
        purchaseId,
        `Purchase #${purchaseId}`
      );
    }

    if (initialPayment > 0) {
      await tx.runAsync(
        `INSERT INTO purchase_payments (
          purchase_id,
          amount,
          payment_method,
          notes
        ) VALUES (?, ?, ?, ?)`,
        purchaseId,
        initialPayment,
        paymentMethod,
        input.paymentNotes?.trim() || null
      );
    }
  });

  return purchaseId;
}

export async function addPurchasePayment(
  db: SQLiteDatabase,
  input: {
    purchaseId: number;
    amount: number;
    paymentMethod: 'cash' | 'bank_transfer' | 'card' | 'upi' | 'other';
    notes?: string | null;
  }
): Promise<void> {
  if (!Number.isInteger(input.purchaseId) || input.purchaseId <= 0) {
    throw new Error('Invalid purchase');
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const validPaymentMethods = [
    'cash',
    'bank_transfer',
    'card',
    'upi',
    'other',
  ];

  if (!validPaymentMethods.includes(input.paymentMethod)) {
    throw new Error('Invalid payment method');
  }

  await db.withExclusiveTransactionAsync(async (tx) => {
    const purchase = await tx.getFirstAsync<{
      id: number;
      total_amount: number;
      paid_amount: number;
    }>(
      `SELECT id, total_amount, paid_amount
       FROM purchases
       WHERE id = ?`,
      input.purchaseId
    );

    if (!purchase) {
      throw new Error('Purchase not found');
    }

    const newPaidAmount = purchase.paid_amount + input.amount;

    if (newPaidAmount > purchase.total_amount) {
      throw new Error('Payment exceeds the outstanding balance');
    }

    const paymentStatus =
      newPaidAmount === purchase.total_amount ? 'paid' : 'partial';

    await tx.runAsync(
      `INSERT INTO purchase_payments (
        purchase_id,
        amount,
        payment_method,
        notes
      ) VALUES (?, ?, ?, ?)`,
      input.purchaseId,
      input.amount,
      input.paymentMethod,
      input.notes?.trim() || null
    );

    await tx.runAsync(
      `UPDATE purchases
       SET paid_amount = ?,
           payment_status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      newPaidAmount,
      paymentStatus,
      input.purchaseId
    );
  });
}

export async function getPurchases(
  db: SQLiteDatabase
): Promise<Purchase[]> {
  return db.getAllAsync<Purchase>(
    `SELECT
      p.*,
      s.name AS supplier_name
    FROM purchases p
    INNER JOIN suppliers s ON s.id = p.supplier_id
    ORDER BY p.purchase_date DESC, p.id DESC`
  );
}

export async function getPurchaseById(
  db: SQLiteDatabase,
  purchaseId: number
): Promise<Purchase | null> {
  return db.getFirstAsync<Purchase>(
    `SELECT
      p.*,
      s.name AS supplier_name
    FROM purchases p
    INNER JOIN suppliers s ON s.id = p.supplier_id
    WHERE p.id = ?`,
    purchaseId
  );
}

export async function getPurchaseItems(
  db: SQLiteDatabase,
  purchaseId: number
): Promise<PurchaseItem[]> {
  return db.getAllAsync<PurchaseItem>(
    `SELECT
      pi.*,
      p.name AS product_name
    FROM purchase_items pi
    INNER JOIN products p ON p.id = pi.product_id
    WHERE pi.purchase_id = ?
    ORDER BY pi.id ASC`,
    purchaseId
  );
}

export async function getPurchasePayments(
  db: SQLiteDatabase,
  purchaseId: number
): Promise<PurchasePayment[]> {
  return db.getAllAsync<PurchasePayment>(
    `SELECT *
     FROM purchase_payments
     WHERE purchase_id = ?
     ORDER BY payment_date DESC, id DESC`,
    purchaseId
  );
}
