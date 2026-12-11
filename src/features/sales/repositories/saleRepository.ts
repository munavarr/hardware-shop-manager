import type { SQLiteDatabase } from 'expo-sqlite';

export type SalePaymentMethod =
  | 'cash'
  | 'upi'
  | 'card'
  | 'bank_transfer'
  | 'other';

export interface SaleItemInput {
  productId: number;
  quantity: number;
  sellingPrice: number;
}

export interface CreateSaleInput {
  customerId?: number | null;
  customerName?: string | null;
  saleDate?: string;
  discount?: number;
  notes?: string | null;
  transactionKey: string;
  items: SaleItemInput[];
  initialPayment?: number;
  paymentMethod?: SalePaymentMethod;
  paymentNotes?: string | null;
}

export interface Sale {
  id: number;
  customer_id: number | null;
  customer_name: string;
  sale_date: string;
  subtotal: number;
  discount: number;
  total_amount: number;
  paid_amount: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
  status: 'completed' | 'cancelled';
  transaction_key: string;
  notes: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  selling_price: number;
  cost_price: number;
  line_total: number;
}

export interface SalePayment {
  id: number;
  sale_id: number;
  amount: number;
  payment_method: SalePaymentMethod;
  payment_date: string;
  notes: string | null;
}

const paymentMethods: SalePaymentMethod[] = [
  'cash',
  'upi',
  'card',
  'bank_transfer',
  'other',
];

function validateMoney(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer paise value`);
  }
}

function lineTotal(quantity: number, price: number): number {
  const total = Math.round(quantity * price);

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error('Sale item total is invalid');
  }

  return total;
}

function validatePaymentMethod(method: SalePaymentMethod): void {
  if (!paymentMethods.includes(method)) {
    throw new Error('Invalid payment method');
  }
}

export async function createSale(
  db: SQLiteDatabase,
  input: CreateSaleInput,
): Promise<number> {
  if (
    input.customerId !== undefined &&
    input.customerId !== null &&
    (!Number.isInteger(input.customerId) || input.customerId <= 0)
  ) {
    throw new Error('Invalid customer');
  }

  const transactionKey = input.transactionKey.trim();
  if (!transactionKey) {
    throw new Error('A transaction key is required');
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Add at least one product to the sale');
  }

  const discount = input.discount ?? 0;
  const initialPayment = input.initialPayment ?? 0;
  validateMoney(discount, 'Discount');
  validateMoney(initialPayment, 'Initial payment');

  const paymentMethod = input.paymentMethod ?? 'cash';
  validatePaymentMethod(paymentMethod);

  const seenProductIds = new Set<number>();
  for (const item of input.items) {
    if (!Number.isInteger(item.productId) || item.productId <= 0) {
      throw new Error('Invalid product in sale');
    }

    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('Sale quantity must be greater than zero');
    }

    validateMoney(item.sellingPrice, 'Selling price');

    if (seenProductIds.has(item.productId)) {
      throw new Error('A product can only appear once in a sale');
    }
    seenProductIds.add(item.productId);
  }

  let saleId = 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const duplicate = await tx.getFirstAsync<{ id: number }>(
      `SELECT id FROM sales WHERE transaction_key = ?`,
      transactionKey,
    );

    if (duplicate) {
      throw new Error('This sale has already been recorded');
    }

    let customerName = input.customerName?.trim() || 'Walk-in Customer';

    if (input.customerId !== undefined && input.customerId !== null) {
      const customer = await tx.getFirstAsync<{ id: number; name: string }>(
        `SELECT id, name FROM customers WHERE id = ?`,
        input.customerId,
      );

      if (!customer) {
        throw new Error('Customer not found');
      }

      customerName = customer.name;
    }

    const saleItems: Array<{
      productId: number;
      productName: string;
      quantity: number;
      sellingPrice: number;
      costPrice: number;
      lineTotal: number;
      stockBefore: number;
      stockAfter: number;
    }> = [];

    let subtotal = 0;

    for (const item of input.items) {
      const product = await tx.getFirstAsync<{
        id: number;
        name: string;
        current_stock: number;
        purchase_price: number;
        is_active: number;
      }>(
        `SELECT id, name, current_stock, purchase_price, is_active
         FROM products
         WHERE id = ?`,
        item.productId,
      );

      if (!product || !product.is_active) {
        throw new Error(`Product not found or inactive: ${item.productId}`);
      }

      if (product.current_stock < item.quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      const total = lineTotal(item.quantity, item.sellingPrice);
      if (!Number.isSafeInteger(subtotal + total)) {
        throw new Error('Sale subtotal is too large');
      }
      subtotal += total;

      saleItems.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        sellingPrice: item.sellingPrice,
        costPrice: product.purchase_price,
        lineTotal: total,
        stockBefore: product.current_stock,
        stockAfter: product.current_stock - item.quantity,
      });
    }

    if (discount > subtotal) {
      throw new Error('Discount cannot exceed sale subtotal');
    }

    const totalAmount = subtotal - discount;
    if (initialPayment > totalAmount) {
      throw new Error('Initial payment cannot exceed sale total');
    }

    const paymentStatus =
      totalAmount === 0 || initialPayment === totalAmount
        ? 'paid'
        : initialPayment === 0
          ? 'unpaid'
          : 'partial';

    const result = await tx.runAsync(
      `INSERT INTO sales (
        customer_id,
        customer_name,
        sale_date,
        subtotal,
        discount,
        total_amount,
        paid_amount,
        payment_status,
        transaction_key,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.customerId ?? null,
      customerName,
      input.saleDate ?? new Date().toISOString(),
      subtotal,
      discount,
      totalAmount,
      initialPayment,
      paymentStatus,
      transactionKey,
      input.notes?.trim() || null,
    );

    saleId = result.lastInsertRowId;

    for (const item of saleItems) {
      await tx.runAsync(
        `INSERT INTO sale_items (
          sale_id,
          product_id,
          quantity,
          selling_price,
          cost_price,
          line_total
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        saleId,
        item.productId,
        item.quantity,
        item.sellingPrice,
        item.costPrice,
        item.lineTotal,
      );

      await tx.runAsync(
        `UPDATE products
         SET current_stock = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        item.stockAfter,
        item.productId,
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
        ) VALUES (?, 'sale', ?, ?, ?, ?, 'sale', ?, ?)`,
        item.productId,
        item.quantity,
        -item.quantity,
        item.stockBefore,
        item.stockAfter,
        saleId,
        `Sale #${saleId}`,
      );
    }

    if (initialPayment > 0) {
      await tx.runAsync(
        `INSERT INTO sale_payments (
          sale_id,
          amount,
          payment_method,
          notes
        ) VALUES (?, ?, ?, ?)`,
        saleId,
        initialPayment,
        paymentMethod,
        input.paymentNotes?.trim() || null,
      );
    }
  });

  return saleId;
}

export async function addSalePayment(
  db: SQLiteDatabase,
  input: {
    saleId: number;
    amount: number;
    paymentMethod: SalePaymentMethod;
    notes?: string | null;
  },
): Promise<void> {
  if (!Number.isInteger(input.saleId) || input.saleId <= 0) {
    throw new Error('Invalid sale');
  }
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }
  validatePaymentMethod(input.paymentMethod);

  await db.withExclusiveTransactionAsync(async (tx) => {
    const sale = await tx.getFirstAsync<{
      id: number;
      total_amount: number;
      paid_amount: number;
      status: 'completed' | 'cancelled';
    }>(
      `SELECT id, total_amount, paid_amount, status
       FROM sales WHERE id = ?`,
      input.saleId,
    );

    if (!sale) throw new Error('Sale not found');
    if (sale.status === 'cancelled') throw new Error('Cancelled sales cannot receive payments');

    const newPaidAmount = sale.paid_amount + input.amount;
    if (newPaidAmount > sale.total_amount) {
      throw new Error('Payment exceeds the outstanding balance');
    }

    await tx.runAsync(
      `INSERT INTO sale_payments (sale_id, amount, payment_method, notes)
       VALUES (?, ?, ?, ?)`,
      input.saleId,
      input.amount,
      input.paymentMethod,
      input.notes?.trim() || null,
    );

    await tx.runAsync(
      `UPDATE sales
       SET paid_amount = ?,
           payment_status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      newPaidAmount,
      newPaidAmount === sale.total_amount ? 'paid' : 'partial',
      input.saleId,
    );
  });
}

export async function getSales(db: SQLiteDatabase): Promise<Sale[]> {
  return db.getAllAsync<Sale>(
    `SELECT * FROM sales
     ORDER BY sale_date DESC, id DESC`,
  );
}

export async function getSaleById(
  db: SQLiteDatabase,
  saleId: number,
): Promise<Sale | null> {
  return db.getFirstAsync<Sale>(
    `SELECT * FROM sales WHERE id = ?`,
    saleId,
  );
}

export async function getSaleItems(
  db: SQLiteDatabase,
  saleId: number,
): Promise<SaleItem[]> {
  return db.getAllAsync<SaleItem>(
    `SELECT si.*, p.name AS product_name
     FROM sale_items si
     INNER JOIN products p ON p.id = si.product_id
     WHERE si.sale_id = ?
     ORDER BY si.id ASC`,
    saleId,
  );
}

export async function getSalePayments(
  db: SQLiteDatabase,
  saleId: number,
): Promise<SalePayment[]> {
  return db.getAllAsync<SalePayment>(
    `SELECT * FROM sale_payments
     WHERE sale_id = ?
     ORDER BY payment_date DESC, id DESC`,
    saleId,
  );
}

export async function cancelSale(
  db: SQLiteDatabase,
  saleId: number,
  reason: string,
): Promise<void> {
  if (!Number.isInteger(saleId) || saleId <= 0) {
    throw new Error('Invalid sale');
  }

  const cancellationReason = reason.trim();
  if (!cancellationReason) {
    throw new Error('A cancellation reason is required');
  }

  await db.withExclusiveTransactionAsync(async (tx) => {
    const sale = await tx.getFirstAsync<{
      id: number;
      status: 'completed' | 'cancelled';
    }>(
      `SELECT id, status FROM sales WHERE id = ?`,
      saleId,
    );

    if (!sale) throw new Error('Sale not found');
    if (sale.status === 'cancelled') throw new Error('Sale is already cancelled');

    const items = await tx.getAllAsync<{
      product_id: number;
      quantity: number;
    }>(
      `SELECT product_id, quantity FROM sale_items WHERE sale_id = ?`,
      saleId,
    );

    for (const item of items) {
      const product = await tx.getFirstAsync<{
        current_stock: number;
      }>(
        `SELECT current_stock FROM products WHERE id = ?`,
        item.product_id,
      );

      if (!product) throw new Error(`Product not found: ${item.product_id}`);

      const stockAfter = product.current_stock + item.quantity;

      await tx.runAsync(
        `UPDATE products
         SET current_stock = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        stockAfter,
        item.product_id,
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
        ) VALUES (?, 'sale_return', ?, ?, ?, ?, 'sale_cancellation', ?, ?)`,
        item.product_id,
        item.quantity,
        item.quantity,
        product.current_stock,
        stockAfter,
        saleId,
        cancellationReason,
      );
    }

    await tx.runAsync(
      `UPDATE sales
       SET status = 'cancelled',
           cancelled_at = CURRENT_TIMESTAMP,
           cancellation_reason = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      cancellationReason,
      saleId,
    );
  });
}
