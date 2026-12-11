import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';

import {
  addPurchasePayment,
  createPurchase,
} from '../src/features/purchases/repositories/purchaseRepository.ts';

class SQLiteAdapter {
  constructor() {
    this.database = new DatabaseSync(':memory:');
    this.exec('PRAGMA foreign_keys = ON');
    this.exec(`
      CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        purchase_price INTEGER NOT NULL,
        current_stock REAL NOT NULL,
        is_active INTEGER NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER NOT NULL,
        invoice_number TEXT,
        purchase_date TEXT NOT NULL,
        subtotal INTEGER NOT NULL,
        discount INTEGER NOT NULL,
        total_amount INTEGER NOT NULL,
        paid_amount INTEGER NOT NULL,
        payment_status TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE purchase_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity REAL NOT NULL,
        purchase_price INTEGER NOT NULL,
        line_total INTEGER NOT NULL
      );
      CREATE TABLE purchase_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        payment_method TEXT NOT NULL,
        notes TEXT
      );
      CREATE TABLE stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        movement_type TEXT NOT NULL,
        quantity REAL NOT NULL,
        quantity_delta REAL NOT NULL,
        stock_before REAL NOT NULL,
        stock_after REAL NOT NULL,
        reference_type TEXT,
        reference_id INTEGER,
        note TEXT
      );
      INSERT INTO suppliers (id, name) VALUES (1, 'Test Supplier');
      INSERT INTO products (id, name, purchase_price, current_stock, is_active)
        VALUES (1, 'Test Product', 500, 5, 1);
    `);
  }

  exec(sql) { this.database.exec(sql); }

  async withExclusiveTransactionAsync(callback) {
    this.exec('BEGIN IMMEDIATE');
    try {
      const result = await callback(this);
      this.exec('COMMIT');
      return result;
    } catch (error) {
      this.exec('ROLLBACK');
      throw error;
    }
  }

  async getFirstAsync(sql, ...params) {
    return this.database.prepare(sql).get(...params) ?? null;
  }

  async getAllAsync(sql, ...params) {
    return this.database.prepare(sql).all(...params);
  }

  async runAsync(sql, ...params) {
    const result = this.database.prepare(sql).run(...params);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  }

  close() { this.database.close(); }
}

test('purchase creation and later payment update stock and balance atomically', async () => {
  const db = new SQLiteAdapter();
  const purchaseId = await createPurchase(db, {
    supplierId: 1,
    invoiceNumber: 'INV-1',
    items: [{ productId: 1, quantity: 3, purchasePrice: 600 }],
    initialPayment: 500,
    paymentMethod: 'cash',
  });

  assert.equal(purchaseId, 1);
  assert.equal((await db.getFirstAsync('SELECT current_stock FROM products WHERE id = 1')).current_stock, 8);
  assert.equal((await db.getFirstAsync('SELECT total_amount FROM purchases WHERE id = 1')).total_amount, 1800);
  assert.equal((await db.getFirstAsync('SELECT payment_status FROM purchases WHERE id = 1')).payment_status, 'partial');
  assert.equal((await db.getFirstAsync('SELECT movement_type FROM stock_movements WHERE id = 1')).movement_type, 'purchase');

  await addPurchasePayment(db, { purchaseId, amount: 1300, paymentMethod: 'upi' });
  assert.equal((await db.getFirstAsync('SELECT payment_status FROM purchases WHERE id = 1')).payment_status, 'paid');
  assert.equal((await db.getFirstAsync('SELECT paid_amount FROM purchases WHERE id = 1')).paid_amount, 1800);

  db.close();
});

test('invalid purchase discount leaves no persisted purchase or stock change', async () => {
  const db = new SQLiteAdapter();

  await assert.rejects(
    createPurchase(db, {
      supplierId: 1,
      items: [{ productId: 1, quantity: 2, purchasePrice: 500 }],
      discount: 1001,
    }),
    /Discount cannot exceed purchase subtotal/,
  );

  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM purchases')).count, 0);
  assert.equal((await db.getFirstAsync('SELECT current_stock FROM products WHERE id = 1')).current_stock, 5);
  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM stock_movements')).count, 0);

  db.close();
});
