import type { SQLiteDatabase } from 'expo-sqlite';

export async function up(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      customer_id INTEGER,
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',

      sale_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      subtotal INTEGER NOT NULL CHECK (subtotal >= 0),

      discount INTEGER NOT NULL DEFAULT 0
        CHECK (discount >= 0),

      total_amount INTEGER NOT NULL
        CHECK (total_amount >= 0),

      paid_amount INTEGER NOT NULL DEFAULT 0
        CHECK (paid_amount >= 0),

      payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'partial', 'paid')),

      status TEXT NOT NULL DEFAULT 'completed'
        CHECK (status IN ('completed', 'cancelled')),

      transaction_key TEXT NOT NULL UNIQUE,
      notes TEXT,
      cancelled_at TEXT,
      cancellation_reason TEXT,

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (customer_id)
        REFERENCES customers(id) ON DELETE SET NULL,

      CHECK (paid_amount <= total_amount)
    );

    CREATE TABLE sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      sale_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,

      quantity REAL NOT NULL CHECK (quantity > 0),

      selling_price INTEGER NOT NULL
        CHECK (selling_price >= 0),

      cost_price INTEGER NOT NULL
        CHECK (cost_price >= 0),

      line_total INTEGER NOT NULL
        CHECK (line_total >= 0),

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (sale_id)
        REFERENCES sales(id) ON DELETE RESTRICT,

      FOREIGN KEY (product_id)
        REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE sale_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      sale_id INTEGER NOT NULL,

      amount INTEGER NOT NULL CHECK (amount > 0),

      payment_method TEXT NOT NULL DEFAULT 'cash'
        CHECK (
          payment_method IN (
            'cash',
            'upi',
            'card',
            'bank_transfer',
            'other'
          )
        ),

      payment_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (sale_id)
        REFERENCES sales(id) ON DELETE RESTRICT
    );

    CREATE INDEX idx_sales_customer
      ON sales(customer_id);

    CREATE INDEX idx_sales_date
      ON sales(sale_date DESC);

    CREATE INDEX idx_sales_status
      ON sales(status, payment_status);

    CREATE INDEX idx_sale_items_sale
      ON sale_items(sale_id);

    CREATE INDEX idx_sale_items_product
      ON sale_items(product_id);

    CREATE INDEX idx_sale_payments_sale
      ON sale_payments(sale_id);
  `);
}
