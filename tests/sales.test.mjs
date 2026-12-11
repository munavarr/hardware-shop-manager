import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';

import {
  addSalePayment,
  cancelSale,
  createSale,
} from '../src/features/sales/repositories/saleRepository.ts';

class SQLiteAdapter {
  constructor() {
    this.database = new DatabaseSync(':memory:');
    this.exec('PRAGMA foreign_keys = ON');
    this.exec(`
      CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE units (id INTEGER PRIMARY KEY, abbreviation TEXT NOT NULL);
      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        unit_id INTEGER NOT NULL,
        purchase_price INTEGER NOT NULL,
        current_stock REAL NOT NULL,
        is_active INTEGER NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER,
        customer_name TEXT NOT NULL,
        sale_date TEXT NOT NULL,
        subtotal INTEGER NOT NULL,
        discount INTEGER NOT NULL,
        total_amount INTEGER NOT NULL,
        paid_amount INTEGER NOT NULL,
        payment_status TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed',
        transaction_key TEXT NOT NULL UNIQUE,
        notes TEXT,
        cancelled_at TEXT,
        cancellation_reason TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity REAL NOT NULL,
        selling_price INTEGER NOT NULL,
        cost_price INTEGER NOT NULL,
        line_total INTEGER NOT NULL
      );
      CREATE TABLE sale_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        payment_method TEXT NOT NULL,
        payment_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
      INSERT INTO customers (id, name) VALUES (1, 'Test Customer');
      INSERT INTO units (id, abbreviation) VALUES (1, 'pcs');
      INSERT INTO products (id, name, unit_id, purchase_price, current_stock, is_active)
        VALUES (1, 'Test Product', 1, 500, 5, 1);
    `);
  }

  exec(sql) {
    this.database.exec(sql);
  }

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
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  close() {
    this.database.close();
  }
}

test('sale creation, payment, and reversal stay consistent', async () => {
  const db = new SQLiteAdapter();

  const saleId = await createSale(db, {
    customerId: 1,
    transactionKey: 'sale-1',
    items: [{ productId: 1, quantity: 2, sellingPrice: 1000 }],
    initialPayment: 500,
    paymentMethod: 'cash',
  });

  assert.equal(saleId, 1);
  assert.equal((await db.getFirstAsync('SELECT current_stock FROM products WHERE id = 1')).current_stock, 3);
  assert.equal((await db.getFirstAsync('SELECT quantity_delta FROM stock_movements WHERE movement_type = \'sale\'')).quantity_delta, -2);

  await addSalePayment(db, {
    saleId,
    amount: 1500,
    paymentMethod: 'upi',
  });
  assert.equal((await db.getFirstAsync('SELECT payment_status FROM sales WHERE id = 1')).payment_status, 'paid');

  await cancelSale(db, saleId, 'Customer returned the goods');
  assert.equal((await db.getFirstAsync('SELECT current_stock FROM products WHERE id = 1')).current_stock, 5);
  assert.equal((await db.getFirstAsync('SELECT status FROM sales WHERE id = 1')).status, 'cancelled');
  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM stock_movements')).count, 2);

  db.close();
});

test('insufficient stock rolls back the complete sale', async () => {
  const db = new SQLiteAdapter();

  await assert.rejects(
    createSale(db, {
      customerId: 1,
      transactionKey: 'sale-stock-failure',
      items: [{ productId: 1, quantity: 6, sellingPrice: 1000 }],
    }),
    /Insufficient stock/,
  );

  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM sales')).count, 0);
  assert.equal((await db.getFirstAsync('SELECT current_stock FROM products WHERE id = 1')).current_stock, 5);
  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM stock_movements')).count, 0);

  db.close();
});

test('duplicate transaction keys are rejected', async () => {
  const db = new SQLiteAdapter();
  const input = {
    customerId: 1,
    transactionKey: 'sale-duplicate',
    items: [{ productId: 1, quantity: 1, sellingPrice: 1000 }],
  };

  await createSale(db, input);
  await assert.rejects(createSale(db, input), /already been recorded/);
  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM sales')).count, 1);

  db.close();
});
