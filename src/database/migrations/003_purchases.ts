
import type { SQLiteDatabase } from 'expo-sqlite';

export async function up(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      supplier_id INTEGER NOT NULL,

      invoice_number TEXT,

      purchase_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      subtotal INTEGER NOT NULL CHECK (subtotal >= 0),

      discount INTEGER NOT NULL DEFAULT 0
        CHECK (discount >= 0),

      total_amount INTEGER NOT NULL
        CHECK (total_amount >= 0),

      paid_amount INTEGER NOT NULL DEFAULT 0
        CHECK (paid_amount >= 0),

      payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'partial', 'paid')),

      notes TEXT,

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (supplier_id)
        REFERENCES suppliers(id) ON DELETE RESTRICT,

      CHECK (paid_amount <= total_amount)
    );

    CREATE TABLE purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      purchase_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,

      quantity REAL NOT NULL CHECK (quantity > 0),

      purchase_price INTEGER NOT NULL
        CHECK (purchase_price >= 0),

      line_total INTEGER NOT NULL
        CHECK (line_total >= 0),

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (purchase_id)
        REFERENCES purchases(id) ON DELETE RESTRICT,

      FOREIGN KEY (product_id)
        REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE purchase_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      purchase_id INTEGER NOT NULL,

      amount INTEGER NOT NULL CHECK (amount > 0),

      payment_method TEXT NOT NULL DEFAULT 'cash'
        CHECK (
          payment_method IN (
            'cash',
            'bank_transfer',
            'card',
            'upi',
            'other'
          )
        ),

      payment_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      notes TEXT,

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (purchase_id)
        REFERENCES purchases(id) ON DELETE RESTRICT
    );

    CREATE INDEX idx_purchases_supplier
      ON purchases(supplier_id);

    CREATE INDEX idx_purchases_date
      ON purchases(purchase_date DESC);

    CREATE INDEX idx_purchase_items_purchase
      ON purchase_items(purchase_id);

    CREATE INDEX idx_purchase_items_product
      ON purchase_items(product_id);

    CREATE INDEX idx_purchase_payments_purchase
      ON purchase_payments(purchase_id);
  `);
}
