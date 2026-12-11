
import type { SQLiteDatabase } from 'expo-sqlite';

export async function up(db: SQLiteDatabase) {
  await db.execAsync(`
    -- Product categories
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Units of measurement
    CREATE TABLE units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      abbreviation TEXT NOT NULL COLLATE NOCASE UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Suppliers
    CREATE TABLE suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Customers
    CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Products
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT COLLATE NOCASE UNIQUE,
      barcode TEXT COLLATE NOCASE UNIQUE,

      category_id INTEGER,
      unit_id INTEGER NOT NULL,
      default_supplier_id INTEGER,

      purchase_price INTEGER NOT NULL DEFAULT 0
        CHECK (purchase_price >= 0),

      selling_price INTEGER NOT NULL DEFAULT 0
        CHECK (selling_price >= 0),

      current_stock REAL NOT NULL DEFAULT 0
        CHECK (current_stock >= 0),

      reorder_level REAL NOT NULL DEFAULT 0
        CHECK (reorder_level >= 0),

      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1)),

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (category_id)
        REFERENCES categories(id) ON DELETE SET NULL,

      FOREIGN KEY (unit_id)
        REFERENCES units(id) ON DELETE RESTRICT,

      FOREIGN KEY (default_supplier_id)
        REFERENCES suppliers(id) ON DELETE SET NULL
    );

    -- Inventory movement ledger
    CREATE TABLE stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      product_id INTEGER NOT NULL,

      movement_type TEXT NOT NULL CHECK (
        movement_type IN (
          'opening_stock',
          'purchase',
          'sale',
          'sale_return',
          'purchase_return',
          'adjustment_in',
          'adjustment_out'
        )
      ),

      quantity REAL NOT NULL CHECK (quantity > 0),

      quantity_delta REAL NOT NULL CHECK (quantity_delta != 0),

      stock_before REAL NOT NULL CHECK (stock_before >= 0),

      stock_after REAL NOT NULL CHECK (stock_after >= 0),

      reference_type TEXT,
      reference_id INTEGER,

      note TEXT,

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (product_id)
        REFERENCES products(id) ON DELETE RESTRICT,

      CHECK (
        ABS(stock_after - (stock_before + quantity_delta)) < 0.000001
      ),

      CHECK (
        (movement_type IN (
          'opening_stock',
          'purchase',
          'sale_return',
          'adjustment_in'
        ) AND quantity_delta > 0)
        OR
        (movement_type IN (
          'sale',
          'purchase_return',
          'adjustment_out'
        ) AND quantity_delta < 0)
      )
    );

    -- Indexes
    CREATE INDEX idx_products_name
      ON products(name COLLATE NOCASE);

    CREATE INDEX idx_products_category
      ON products(category_id);

    CREATE INDEX idx_products_unit
      ON products(unit_id);

    CREATE INDEX idx_products_supplier
      ON products(default_supplier_id);

    CREATE INDEX idx_products_stock
      ON products(current_stock);

    CREATE INDEX idx_stock_movements_product
      ON stock_movements(product_id, created_at DESC);

    CREATE INDEX idx_stock_movements_type
      ON stock_movements(movement_type);

    CREATE INDEX idx_stock_movements_reference
      ON stock_movements(reference_type, reference_id);
  `);
}
